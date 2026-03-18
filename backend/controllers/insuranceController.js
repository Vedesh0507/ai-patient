const Anthropic = require('@anthropic-ai/sdk');
const User = require('../models/User');
const LabReport = require('../models/LabReport');
const Claim = require('../models/Claim');
const InsuranceNotification = require('../models/InsuranceNotification');

// ── Claude client ─────────────────────────────────────────────────────────────
let anthropic;
function getClient() {
  if (!anthropic) {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key || key === 'your_anthropic_api_key_here') {
      throw new Error('ANTHROPIC_API_KEY is not configured in .env');
    }
    anthropic = new Anthropic({ apiKey: key });
  }
  return anthropic;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseClaudeJson(text) {
  const cleaned = text.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}

async function hasInsuranceConsent(patientId, insuranceProviderId) {
  // A patient grants consent by simply having the insurance provider in a
  // dedicated consent list. For now we check any approved DoctorAccess-style
  // record, but insurance uses its own InsuranceAccess pattern stored on the
  // patient User document (sharedWithInsurance array) OR we check if the
  // patient has submitted a claim to this provider (implicit consent).
  const claim = await Claim.findOne({ patientId, insuranceProviderId }).lean();
  return Boolean(claim);
}

async function createNotification(payload) {
  await InsuranceNotification.findOneAndUpdate(
    { insuranceProviderId: payload.insuranceProviderId, eventKey: payload.eventKey },
    {
      $set: {
        patientId: payload.patientId || null,
        claimId: payload.claimId || null,
        reportId: payload.reportId || null,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        metadata: payload.metadata || {},
      },
      $setOnInsert: { isRead: false },
    },
    { upsert: true, new: true }
  );
}

// ── Controller functions ──────────────────────────────────────────────────────

// GET /api/insurance/claims
const getClaims = async (req, res) => {
  try {
    const { status, from, to, minAmount, maxAmount, page = 1, limit = 50 } = req.query;
    const filter = { insuranceProviderId: req.user._id };

    if (status) filter.status = status;

    if (from || to) {
      filter.submittedAt = {};
      if (from) filter.submittedAt.$gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        filter.submittedAt.$lte = toDate;
      }
    }

    if (minAmount != null || maxAmount != null) {
      filter.amount = {};
      if (minAmount != null) filter.amount.$gte = Number(minAmount);
      if (maxAmount != null) filter.amount.$lte = Number(maxAmount);
    }

    const [claims, total] = await Promise.all([
      Claim.find(filter)
        .populate('patientId', 'name healthId phone email')
        .populate('reportId', 'reportType analysisStatus aiAnalysis createdAt')
        .populate('resolvedBy', 'name')
        .sort({ submittedAt: -1 })
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit))
        .lean(),
      Claim.countDocuments(filter),
    ]);

    // Stats for this provider
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [pendingCount, approvedToday, fraudAlerts, monthTotal] = await Promise.all([
      Claim.countDocuments({ insuranceProviderId: req.user._id, status: 'pending' }),
      Claim.countDocuments({
        insuranceProviderId: req.user._id,
        status: 'approved',
        resolvedAt: { $gte: today },
      }),
      Claim.countDocuments({
        insuranceProviderId: req.user._id,
        aiVerificationStatus: { $in: ['suspicious', 'fraud'] },
      }),
      Claim.countDocuments({
        insuranceProviderId: req.user._id,
        submittedAt: {
          $gte: new Date(today.getFullYear(), today.getMonth(), 1),
        },
      }),
    ]);

    res.json({
      claims,
      total,
      page: Number(page),
      stats: { pendingCount, approvedToday, fraudAlerts, monthTotal },
    });
  } catch (err) {
    console.error('getClaims error:', err);
    res.status(500).json({ message: 'Server error fetching claims.' });
  }
};

// GET /api/insurance/claims/:id
const getClaimById = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('patientId', 'name healthId phone email')
      .populate({
        path: 'reportId',
        populate: { path: 'labTechId', select: 'name organisation' },
      })
      .populate('resolvedBy', 'name')
      .lean();

    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (String(claim.insuranceProviderId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    res.json({ claim });
  } catch (err) {
    console.error('getClaimById error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/claims  — insurance provider creates a claim on behalf of patient
const createClaim = async (req, res) => {
  try {
    const { patientHealthId, claimType, amount, reportId, notes } = req.body;

    if (!patientHealthId || !claimType || amount == null) {
      return res.status(400).json({ message: 'patientHealthId, claimType and amount are required.' });
    }

    const patient = await User.findOne({ healthId: patientHealthId.trim().toUpperCase(), role: 'patient' }).lean();
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });

    const claim = await Claim.create({
      patientId: patient._id,
      insuranceProviderId: req.user._id,
      reportId: reportId || null,
      claimType,
      amount: Number(amount),
      notes: notes || '',
      submittedBy: req.user._id,
    });

    await createNotification({
      insuranceProviderId: req.user._id,
      patientId: patient._id,
      claimId: claim._id,
      type: 'claim-submitted',
      eventKey: `claim-created-${claim._id}`,
      title: 'New Claim Created',
      message: `Claim for ₹${amount} (${claimType}) submitted for patient ${patient.name}.`,
    });

    res.status(201).json({ message: 'Claim created successfully.', claim });
  } catch (err) {
    console.error('createClaim error:', err);
    res.status(500).json({ message: 'Server error creating claim.' });
  }
};

// POST /api/insurance/claims/:id/approve
const approveClaim = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (String(claim.insuranceProviderId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    claim.status = 'approved';
    claim.resolvedAt = new Date();
    claim.resolvedBy = req.user._id;
    if (req.body.notes) claim.notes = req.body.notes;
    await claim.save();

    await createNotification({
      insuranceProviderId: req.user._id,
      patientId: claim.patientId,
      claimId: claim._id,
      type: 'claim-updated',
      eventKey: `claim-approved-${claim._id}`,
      title: 'Claim Approved',
      message: `Claim #${claim._id.toString().slice(-6)} has been approved.`,
    });

    res.json({ message: 'Claim approved.', claim });
  } catch (err) {
    console.error('approveClaim error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/claims/:id/reject
const rejectClaim = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (String(claim.insuranceProviderId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    claim.status = 'rejected';
    claim.resolvedAt = new Date();
    claim.resolvedBy = req.user._id;
    if (req.body.notes) claim.notes = req.body.notes;
    await claim.save();

    await createNotification({
      insuranceProviderId: req.user._id,
      patientId: claim.patientId,
      claimId: claim._id,
      type: 'claim-updated',
      eventKey: `claim-rejected-${claim._id}`,
      title: 'Claim Rejected',
      message: `Claim #${claim._id.toString().slice(-6)} has been rejected.`,
    });

    res.json({ message: 'Claim rejected.', claim });
  } catch (err) {
    console.error('rejectClaim error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/claims/:id/review  — mark as under review
const markUnderReview = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (String(claim.insuranceProviderId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    claim.status = 'under_review';
    if (req.body.notes) claim.notes = req.body.notes;
    await claim.save();

    res.json({ message: 'Claim marked as under review.', claim });
  } catch (err) {
    console.error('markUnderReview error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/verify-report  — Claude AI fraud analysis
const verifyReport = async (req, res) => {
  try {
    const { patientHealthId, reportId } = req.body;

    if (!patientHealthId) {
      return res.status(400).json({ message: 'patientHealthId is required.' });
    }

    const patient = await User.findOne({
      healthId: patientHealthId.trim().toUpperCase(),
      role: 'patient',
    }).lean();
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });

    // Consent check — patient must have at least one claim with this provider
    const consentExists = await hasInsuranceConsent(patient._id, req.user._id);
    if (!consentExists) {
      return res.status(403).json({
        message: 'Patient has not given consent. No existing claim links this patient to your organisation.',
      });
    }

    // Find the report
    let report;
    if (reportId) {
      report = await LabReport.findById(reportId).populate('patientId', 'name healthId').lean();
      if (!report || String(report.patientId._id) !== String(patient._id)) {
        return res.status(404).json({ message: 'Report not found for this patient.' });
      }
    } else {
      // Use latest report
      report = await LabReport.findOne({ patientId: patient._id })
        .sort({ createdAt: -1 })
        .populate('patientId', 'name healthId')
        .lean();
      if (!report) return res.status(404).json({ message: 'No lab reports found for this patient.' });
    }

    const valuesText = (report.values || [])
      .map((v) => `${v.parameter}: ${v.value} ${v.unit || ''} (normal: ${v.normalMin ?? '?'}-${v.normalMax ?? '?'}, status: ${v.status})`)
      .join('\n');

    const prompt = `Analyze this lab report for insurance fraud detection.

Patient: ${patient.name}
Report Type: ${report.reportType}
Report Date: ${new Date(report.createdAt).toLocaleDateString()}
Upload Time: ${new Date(report.createdAt).toISOString()}
AI Analysis Status: ${report.analysisStatus}
Existing AI Risk Score: ${report.aiAnalysis?.healthRiskScore ?? 'not analyzed'}
Existing AI Risk Level: ${report.aiAnalysis?.riskLevel ?? 'unknown'}

Lab Values:
${valuesText || 'No values recorded'}

AI Summary (if available): ${report.aiAnalysis?.summary || 'Not available'}

Check for:
1. Unrealistic value combinations (e.g., very high hemoglobin with critically low RBC)
2. Values that don't match the claimed condition
3. Statistical anomalies or patterns inconsistent with real patient data
4. Value inconsistencies across related parameters
5. Upload time anomalies (multiple uploads in short succession, unusual hours)
6. Values that are suspiciously "perfect" or appear manipulated

Return ONLY valid JSON (no markdown fences, no explanation outside JSON):
{
  "authenticityScore": <number 0-100, higher = more genuine>,
  "isSuspicious": <boolean>,
  "flags": [<array of specific concern strings>],
  "recommendation": "<approve|reject|investigate>",
  "reasoning": "<detailed string explanation>",
  "valueInconsistencies": [<array of specific value-level concerns>],
  "overallRisk": "<low|moderate|high|critical>"
}`;

    const client = getClient();
    const completion = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = completion.content?.[0]?.text || '{}';
    let result;
    try {
      result = parseClaudeJson(raw);
    } catch {
      result = {
        authenticityScore: 50,
        isSuspicious: false,
        flags: ['AI response parsing failed'],
        recommendation: 'investigate',
        reasoning: raw.slice(0, 500),
        valueInconsistencies: [],
        overallRisk: 'moderate',
      };
    }

    // Persist fraud score on matching claims
    const fraudStatus =
      result.isSuspicious
        ? result.authenticityScore < 30
          ? 'fraud'
          : 'suspicious'
        : 'clean';

    await Claim.updateMany(
      { patientId: patient._id, insuranceProviderId: req.user._id, reportId: report._id },
      {
        $set: {
          aiVerificationScore: 100 - (result.authenticityScore ?? 50),
          aiVerificationStatus: fraudStatus,
          fraudFlags: result.flags || [],
        },
      }
    );

    // Create a fraud notification if suspicious
    if (result.isSuspicious) {
      await createNotification({
        insuranceProviderId: req.user._id,
        patientId: patient._id,
        reportId: report._id,
        type: 'fraud-flagged',
        eventKey: `fraud-flagged-${report._id}-${req.user._id}`,
        title: 'Suspicious Report Detected',
        message: `AI flagged report (${report.reportType}) for ${patient.name} as suspicious. Score: ${100 - result.authenticityScore}/100.`,
        metadata: { flags: result.flags, recommendation: result.recommendation },
      });
    }

    res.json({
      patient: { name: patient.name, healthId: patient.healthId },
      report: {
        _id: report._id,
        reportType: report.reportType,
        createdAt: report.createdAt,
        values: report.values,
        aiAnalysis: report.aiAnalysis,
      },
      verification: result,
    });
  } catch (err) {
    console.error('verifyReport error:', err);
    if (err.message?.includes('ANTHROPIC_API_KEY')) {
      return res.status(503).json({ message: 'AI service not configured.' });
    }
    res.status(500).json({ message: 'Server error during verification.' });
  }
};

// GET /api/insurance/fraud-alerts
const getFraudAlerts = async (req, res) => {
  try {
    const alerts = await Claim.find({
      insuranceProviderId: req.user._id,
      aiVerificationStatus: { $in: ['suspicious', 'fraud'] },
    })
      .populate('patientId', 'name healthId')
      .populate('reportId', 'reportType createdAt')
      .sort({ updatedAt: -1 })
      .lean();

    // Monthly chart data — last 6 months
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
      const count = await Claim.countDocuments({
        insuranceProviderId: req.user._id,
        aiVerificationStatus: { $in: ['suspicious', 'fraud'] },
        updatedAt: { $gte: start, $lte: end },
      });
      monthlyData.push({
        month: start.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
        count,
      });
    }

    const confirmedFraud = alerts.filter((a) => a.aiVerificationStatus === 'fraud').length;
    const suspicious = alerts.filter((a) => a.aiVerificationStatus === 'suspicious').length;

    res.json({
      alerts,
      monthlyData,
      stats: {
        total: alerts.length,
        confirmedFraud,
        suspicious,
        falsePositives: 0,
      },
    });
  } catch (err) {
    console.error('getFraudAlerts error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/fraud-alerts/:claimId/reviewed  — mark fraud alert as reviewed
const markFraudReviewed = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.claimId);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    if (String(claim.insuranceProviderId) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Move from suspicious to either fraud or clear based on body
    const { outcome } = req.body; // 'fraud' | 'clear'
    if (outcome === 'fraud') {
      claim.aiVerificationStatus = 'fraud';
    } else if (outcome === 'clear') {
      claim.aiVerificationStatus = 'clean';
    }
    await claim.save();

    res.json({ message: 'Fraud alert reviewed.', claim });
  } catch (err) {
    console.error('markFraudReviewed error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/insurance/patients  — consented patients only
const getConsentedPatients = async (req, res) => {
  try {
    const { search } = req.query;

    // Find all unique patients who have claims with this provider
    const patientIds = await Claim.distinct('patientId', {
      insuranceProviderId: req.user._id,
    });

    let query = { _id: { $in: patientIds } };
    if (search) {
      const s = search.trim();
      query.$or = [
        { name: { $regex: s, $options: 'i' } },
        { healthId: { $regex: s, $options: 'i' } },
      ];
    }

    const patients = await User.find(query)
      .select('name healthId email phone createdAt')
      .lean();

    // Attach report count for each patient
    const enriched = await Promise.all(
      patients.map(async (p) => {
        const reportCount = await LabReport.countDocuments({ patientId: p._id });
        const claimCount = await Claim.countDocuments({
          patientId: p._id,
          insuranceProviderId: req.user._id,
        });
        return { ...p, reportCount, claimCount };
      })
    );

    res.json({ patients: enriched, total: enriched.length });
  } catch (err) {
    console.error('getConsentedPatients error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/insurance/patients/:healthId/reports  — shared reports for a consented patient
const getPatientReports = async (req, res) => {
  try {
    const patient = await User.findOne({
      healthId: req.params.healthId.trim().toUpperCase(),
      role: 'patient',
    }).lean();
    if (!patient) return res.status(404).json({ message: 'Patient not found.' });

    const consentExists = await hasInsuranceConsent(patient._id, req.user._id);
    if (!consentExists) {
      return res.status(403).json({ message: 'Patient has not given consent to this provider.' });
    }

    const reports = await LabReport.find({ patientId: patient._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ patient: { name: patient.name, healthId: patient.healthId }, reports });
  } catch (err) {
    console.error('getPatientReports error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// GET /api/insurance/notifications
const getNotifications = async (req, res) => {
  try {
    const notifications = await InsuranceNotification.find({
      insuranceProviderId: req.user._id,
    })
      .populate('patientId', 'name healthId')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ notifications });
  } catch (err) {
    console.error('getNotifications error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/insurance/notifications/:id/read
const markNotificationRead = async (req, res) => {
  try {
    await InsuranceNotification.findOneAndUpdate(
      { _id: req.params.id, insuranceProviderId: req.user._id },
      { isRead: true }
    );
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    console.error('markNotificationRead error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

module.exports = {
  getClaims,
  getClaimById,
  createClaim,
  approveClaim,
  rejectClaim,
  markUnderReview,
  verifyReport,
  getFraudAlerts,
  markFraudReviewed,
  getConsentedPatients,
  getPatientReports,
  getNotifications,
  markNotificationRead,
};
