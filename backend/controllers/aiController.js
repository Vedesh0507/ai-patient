const Anthropic = require('@anthropic-ai/sdk');
const LabReport = require('../models/LabReport');

// ── Claude client (lazy — only created when the key is present) ──────────────
let anthropic;
function getClient() {
  if (!anthropic) {
    // Use CLAUDE_API_KEY to avoid VSCode API interception
    const key = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY;
    if (!key || key === 'your_anthropic_api_key_here' || key.startsWith('vscode-lm-')) {
      throw new Error('CLAUDE_API_KEY is not configured in .env');
    }
    anthropic = new Anthropic({ apiKey: key });
  }
  return anthropic;
}

// ── System prompt ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are a medical AI assistant specializing in lab report analysis.
Analyze the given lab report values and return **only** valid JSON (no markdown fences, no explanation outside JSON) with the following structure:

{
  "summary": "Brief human-readable summary of the patient's health status",
  "healthRiskScore": <number 0-100>,
  "riskLevel": "<low|moderate|high|critical>",
  "abnormalities": [
    {
      "parameter": "<name>",
      "value": <patient_value>,
      "unit": "<unit>",
      "normalRange": "<min>-<max>",
      "status": "<low|high|critical>",
      "explanation": "Simple explanation of what this means for the patient"
    }
  ],
  "predictions": {
    "diabetes": { "risk": "<Low Risk|Moderate Risk|High Risk>", "percentage": <0-100>, "detail": "..." },
    "anemia": { "risk": "<Low Risk|Moderate Risk|High Risk>", "percentage": <0-100>, "detail": "..." },
    "hypertension": { "risk": "<Low Risk|Moderate Risk|High Risk>", "percentage": <0-100>, "detail": "..." },
    "kidneyDisease": { "risk": "<Low Risk|Moderate Risk|High Risk>", "percentage": <0-100>, "detail": "..." },
    "thyroid": { "risk": "<Low Risk|Moderate Risk|High Risk>", "percentage": <0-100>, "detail": "..." }
  },
  "dietPlan": {
    "eatMore": ["food item 1", "food item 2"],
    "avoid": ["food item 1", "food item 2"],
    "meals": {
      "breakfast": "...",
      "lunch": "...",
      "dinner": "...",
      "snacks": "..."
    },
    "deficientNutrients": ["Iron", "Vitamin B12"]
  },
  "waterIntakeLiters": <number>,
  "waterIntakeGlasses": <number>,
  "lifestyleTips": {
    "sleep": "...",
    "exercise": "...",
    "stress": "...",
    "followUpDays": <number>
  },
  "urgentAlerts": ["alert 1", "alert 2"]
}

Rules:
- Use simple language a patient can understand.
- Risk percentages must be 0-100.
- Water intake should factor in patient health conditions.
- followUpDays: 7 for critical, 14 for high, 30 for moderate, 90 for low.
- Return ONLY the JSON object, no additional text.`;

const DRUG_INTERACTION_PROMPT = `You are a clinical pharmacology assistant.
Check drug interactions for these medicines and return ONLY valid JSON:
{
  "interactions": [
    {
      "medicineA": "",
      "medicineB": "",
      "severity": "mild|moderate|severe",
      "effect": "",
      "alternative": ""
    }
  ],
  "warnings": [""],
  "recommendations": [""],
  "safeToUse": true
}
Rules:
- Use simple language.
- If no dangerous interactions, return empty interactions array and safeToUse true.
- If any severe interaction exists, safeToUse must be false.
- Return only JSON.`;

const parseClaudeJson = (rawText) => {
  const jsonStr = rawText.replace(/```json?\s*/gi, '').replace(/```/g, '').trim();
  return JSON.parse(jsonStr);
};

const mapAnalysisToReport = (report, analysis) => {
  report.aiAnalysis = {
    summary: analysis.summary || '',
    abnormalities: (analysis.abnormalities || []).map(
      (a) =>
        `${a.parameter}: ${a.value} ${a.unit || ''} (Normal: ${a.normalRange || '?'}). ${a.explanation || ''}`
    ),
    healthRiskScore: Math.min(100, Math.max(0, Number(analysis.healthRiskScore) || 0)),
    riskLevel: analysis.riskLevel || 'low',
    predictions: {
      diabetes: analysis.predictions?.diabetes?.risk || 'Unknown',
      anemia: analysis.predictions?.anemia?.risk || 'Unknown',
      hypertension: analysis.predictions?.hypertension?.risk || 'Unknown',
      kidneyDisease: analysis.predictions?.kidneyDisease?.risk || 'Unknown',
      thyroid: analysis.predictions?.thyroid?.risk || 'Unknown',
    },
    dietRecommendations: [
      ...(analysis.dietPlan?.eatMore || []).map((f) => `Eat more: ${f}`),
      ...(analysis.dietPlan?.avoid || []).map((f) => `Avoid: ${f}`),
    ],
    hydrationAdvice: analysis.waterIntakeLiters
      ? `Drink ${analysis.waterIntakeLiters}L (${analysis.waterIntakeGlasses || Math.round(analysis.waterIntakeLiters / 0.25)} glasses) of water daily.`
      : '',
    lifestyleSuggestions: [
      analysis.lifestyleTips?.sleep,
      analysis.lifestyleTips?.exercise,
      analysis.lifestyleTips?.stress,
    ].filter(Boolean),
    urgentAlerts: analysis.urgentAlerts || [],
    analyzedAt: new Date(),
    model: 'claude-sonnet-4-20250514',
  };
};

const analyzeLabReportWithClaude = async (reportId) => {
  const report = await LabReport.findById(reportId).populate('patientId', 'name healthId');
  if (!report) {
    throw new Error('Lab report not found.');
  }
  if (!report.values || report.values.length === 0) {
    throw new Error('Report has no lab values to analyze.');
  }

  report.analysisStatus = 'processing';
  await report.save();

  const labValuesText = report.values
    .map(
      (v) =>
        `${v.parameter}: ${v.value} ${v.unit || ''} (Normal Range: ${
          v.normalMin != null && v.normalMax != null ? `${v.normalMin}-${v.normalMax}` : 'N/A'
        }, Status: ${v.status || 'unknown'})`
    )
    .join('\n');

  const userPrompt = `Patient: ${report.patientId?.name || 'Unknown'}
Health ID: ${report.patientId?.healthId || 'N/A'}
Report Type: ${report.reportType}
Date: ${new Date(report.createdAt).toLocaleDateString('en-IN')}

Lab Values:
${labValuesText}

Analyze these lab values and return the structured JSON.`;

  const client = getClient();
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userPrompt }],
  });

  const rawText = message.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');

  const analysis = parseClaudeJson(rawText);
  mapAnalysisToReport(report, analysis);
  report.analysisStatus = 'completed';
  await report.save();

  return { report, analysis };
};

const checkDrugInteractionWithClaude = async (medicineList) => {
  if (!Array.isArray(medicineList) || medicineList.length < 2) {
    return {
      interactions: [],
      warnings: [],
      recommendations: ['Add at least two medicines to check interactions.'],
      safeToUse: true,
    };
  }

  const client = getClient();
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1800,
    system: DRUG_INTERACTION_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Check drug interactions for these medicines: ${medicineList.join(', ')}`,
      },
    ],
  });

  const rawText = message.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');

  let parsed;
  try {
    parsed = parseClaudeJson(rawText);
  } catch {
    throw new Error('Claude returned invalid JSON for drug interaction check.');
  }

  const interactions = Array.isArray(parsed.interactions) ? parsed.interactions : [];
  const hasSevere = interactions.some(
    (i) => String(i.severity || '').toLowerCase() === 'severe'
  );

  return {
    interactions,
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    safeToUse: typeof parsed.safeToUse === 'boolean' ? parsed.safeToUse && !hasSevere : !hasSevere,
  };
};

// ── POST /api/ai/analyze-report ──────────────────────────────────────────────
exports.analyzeReport = async (req, res) => {
  try {
    const { reportId } = req.body;
    if (!reportId) {
      return res.status(400).json({ message: 'reportId is required.' });
    }

    const report = await LabReport.findById(reportId).populate('patientId', 'name healthId');
    if (!report) {
      return res.status(404).json({ message: 'Lab report not found.' });
    }

    // Authorization: only the owning patient or a doctor with access
    if (report.patientId._id.toString() !== req.user._id.toString() && req.user.role !== 'doctor') {
      return res.status(403).json({ message: 'Unauthorized to analyze this report.' });
    }

    let analysis;
    try {
      const output = await analyzeLabReportWithClaude(reportId);
      analysis = output.analysis;
    } catch (parseErr) {
      if (parseErr.message?.includes('invalid JSON')) {
        report.analysisStatus = 'failed';
        await report.save();
        return res.status(502).json({ message: 'Claude returned invalid JSON.' });
      }
      throw parseErr;
    }

    // Return the full analysis to the frontend (including raw Claude data for rich UI)
    return res.json({
      message: 'Analysis completed successfully.',
      analysis: {
        ...analysis,
        _stored: report.aiAnalysis,
        reportId: report._id,
        reportType: report.reportType,
        analyzedAt: report.aiAnalysis.analyzedAt,
      },
    });
  } catch (err) {
    console.error('AI analysis error:', err);

    // Try to mark report as failed if we can
    if (req.body?.reportId) {
      try {
        await LabReport.findByIdAndUpdate(req.body.reportId, { analysisStatus: 'failed' });
      } catch { /* ignore */ }
    }

    const status = err.message?.includes('CLAUDE_API_KEY') || err.message?.includes('ANTHROPIC_API_KEY') ? 503 : 500;
    return res.status(status).json({ message: err.message || 'AI analysis failed.' });
  }
};

// ── GET /api/ai/history/:patientId ───────────────────────────────────────────
exports.getAnalysisHistory = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Only the patient themselves can view history
    if (req.user._id.toString() !== patientId && req.user.role !== 'doctor') {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    const reports = await LabReport.find({
      patientId,
      analysisStatus: 'completed',
      'aiAnalysis.healthRiskScore': { $exists: true },
    })
      .sort({ createdAt: -1 })
      .select('reportType createdAt aiAnalysis analysisStatus values')
      .lean();

    return res.json({ reports });
  } catch (err) {
    console.error('History error:', err);
    return res.status(500).json({ message: 'Failed to fetch analysis history.' });
  }
};

// ── GET /api/ai/latest/:patientId ───────────────────────────────────────────
exports.getLatestAnalysis = async (req, res) => {
  try {
    const { patientId } = req.params;

    if (req.user._id.toString() !== patientId && req.user.role !== 'doctor') {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    const report = await LabReport.findOne({
      patientId,
      analysisStatus: 'completed',
      'aiAnalysis.healthRiskScore': { $exists: true },
    })
      .sort({ 'aiAnalysis.analyzedAt': -1 })
      .populate('patientId', 'name healthId')
      .populate('labTechId', 'name')
      .lean();

    if (!report) {
      return res.json({ report: null, message: 'No analysis found.' });
    }

    return res.json({ report });
  } catch (err) {
    console.error('Latest analysis error:', err);
    return res.status(500).json({ message: 'Failed to fetch latest analysis.' });
  }
};

// ── GET /api/ai/reports/pending/:patientId ───────────────────────────────────
exports.getPendingReports = async (req, res) => {
  try {
    const { patientId } = req.params;

    if (req.user._id.toString() !== patientId) {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    const reports = await LabReport.find({
      patientId,
      analysisStatus: { $in: ['pending', 'failed'] },
    })
      .sort({ createdAt: -1 })
      .select('reportType createdAt analysisStatus values')
      .lean();

    return res.json({ reports });
  } catch (err) {
    console.error('Pending reports error:', err);
    return res.status(500).json({ message: 'Failed to fetch pending reports.' });
  }
};

// ── POST /api/ai/drug-interaction ────────────────────────────────────────────
exports.checkDrugInteraction = async (req, res) => {
  try {
    const medicines = req.body?.medicines;
    if (!Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ message: 'medicines array is required.' });
    }

    const cleaned = medicines
      .map((m) => String(m || '').trim())
      .filter(Boolean)
      .slice(0, 10);

    if (cleaned.length === 0) {
      return res.status(400).json({ message: 'At least one valid medicine is required.' });
    }

    const result = await checkDrugInteractionWithClaude(cleaned);
    return res.json(result);
  } catch (err) {
    console.error('Drug interaction error:', err);
    const status = err.message?.includes('CLAUDE_API_KEY') || err.message?.includes('ANTHROPIC_API_KEY') ? 503 : 500;
    return res.status(status).json({ message: err.message || 'Drug interaction check failed.' });
  }
};

module.exports.checkDrugInteractionWithClaude = checkDrugInteractionWithClaude;
module.exports.analyzeLabReportWithClaude = analyzeLabReportWithClaude;
