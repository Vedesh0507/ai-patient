const User = require('../models/User');
const LabReport = require('../models/LabReport');
const MedicalRecord = require('../models/MedicalRecord');
const DoctorAccess = require('../models/DoctorAccess');
const AccessRequest = require('../models/AccessRequest');
const Prescription = require('../models/Prescription');
const DoctorNotification = require('../models/DoctorNotification');
const { checkDrugInteractionWithClaude } = require('./aiController');

const buildRiskLevel = (score) => {
  if (score == null) return 'unknown';
  if (score <= 40) return 'low';
  if (score <= 70) return 'moderate';
  return 'high';
};

const hasApprovedAccess = async (doctorId, patientId) => {
  const access = await DoctorAccess.findOne({ doctorId, patientId, status: 'approved' }).lean();
  return Boolean(access);
};

const createOrUpdateNotification = async (payload) => {
  await DoctorNotification.findOneAndUpdate(
    { doctorId: payload.doctorId, eventKey: payload.eventKey },
    {
      $set: {
        patientId: payload.patientId || null,
        type: payload.type,
        title: payload.title,
        message: payload.message,
        metadata: payload.metadata || {},
      },
      $setOnInsert: { isRead: false },
    },
    { upsert: true, new: true }
  );
};

const syncDoctorNotifications = async (doctorId) => {
  const [respondedRequests, revokedAccess, approvedPatients] = await Promise.all([
    AccessRequest.find({
      doctorId,
      status: { $in: ['approved', 'rejected'] },
      respondedAt: { $exists: true },
    })
      .populate('patientId', 'name')
      .lean(),
    DoctorAccess.find({ doctorId, status: 'revoked' }).populate('patientId', 'name').lean(),
    DoctorAccess.find({ doctorId, status: 'approved' }).select('patientId').lean(),
  ]);

  for (const req of respondedRequests) {
    await createOrUpdateNotification({
      doctorId,
      patientId: req.patientId?._id,
      eventKey: `access-response-${req._id}-${req.status}`,
      type: req.status === 'approved' ? 'access-approved' : 'access-revoked',
      title: req.status === 'approved' ? 'Access Approved' : 'Access Rejected',
      message:
        req.status === 'approved'
          ? `${req.patientId?.name || 'Patient'} approved your access request.`
          : `${req.patientId?.name || 'Patient'} rejected your access request.`,
      metadata: { requestId: req._id },
    });
  }

  for (const access of revokedAccess) {
    await createOrUpdateNotification({
      doctorId,
      patientId: access.patientId?._id,
      eventKey: `access-revoked-${access._id}`,
      type: 'access-revoked',
      title: 'Access Revoked',
      message: `${access.patientId?.name || 'A patient'} revoked your access.`,
      metadata: { accessId: access._id },
    });
  }

  const approvedPatientIds = approvedPatients.map((a) => a.patientId);
  if (approvedPatientIds.length > 0) {
    const [recentReports, criticalReports] = await Promise.all([
      LabReport.find({ patientId: { $in: approvedPatientIds } })
        .sort({ createdAt: -1 })
        .limit(60)
        .populate('patientId', 'name')
        .select('patientId reportType createdAt')
        .lean(),
      LabReport.find({
        patientId: { $in: approvedPatientIds },
        'aiAnalysis.healthRiskScore': { $gt: 70 },
      })
        .sort({ createdAt: -1 })
        .limit(60)
        .populate('patientId', 'name')
        .select('patientId reportType aiAnalysis.healthRiskScore createdAt')
        .lean(),
    ]);

    for (const report of recentReports) {
      await createOrUpdateNotification({
        doctorId,
        patientId: report.patientId?._id,
        eventKey: `new-report-${report._id}`,
        type: 'new-report',
        title: 'New Lab Report',
        message: `${report.patientId?.name || 'Patient'} uploaded ${report.reportType}.`,
        metadata: { reportId: report._id },
      });
    }

    for (const report of criticalReports) {
      await createOrUpdateNotification({
        doctorId,
        patientId: report.patientId?._id,
        eventKey: `critical-${report._id}`,
        type: 'critical-alert',
        title: 'Critical Alert',
        message: `${report.patientId?.name || 'Patient'} has high risk score ${report.aiAnalysis?.healthRiskScore}.`,
        metadata: {
          reportId: report._id,
          riskScore: report.aiAnalysis?.healthRiskScore,
        },
      });
    }
  }
};

// GET /api/doctor/patient/:healthId
exports.searchPatientByHealthId = async (req, res) => {
  try {
    const { healthId } = req.params;
    const patient = await User.findOne({ healthId, role: 'patient' })
      .select('name email phone healthId createdAt')
      .lean();

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const approved = await hasApprovedAccess(req.user._id, patient._id);
    const pendingReq = await AccessRequest.findOne({
      patientId: patient._id,
      doctorId: req.user._id,
      status: 'pending',
    })
      .select('_id status requestedAt')
      .lean();

    if (!approved) {
      return res.json({
        hasConsent: false,
        accessStatus: pendingReq ? 'pending' : 'none',
        patient: {
          _id: patient._id,
          name: patient.name,
          healthId: patient.healthId,
        },
      });
    }

    const [labReports, medicalHistory, prescriptions] = await Promise.all([
      LabReport.find({ patientId: patient._id }).sort({ createdAt: -1 }).lean(),
      MedicalRecord.find({ patientId: patient._id })
        .sort({ date: -1 })
        .populate('doctorId', 'name specialization')
        .lean(),
      Prescription.find({ patientId: patient._id })
        .sort({ date: -1 })
        .populate('doctorId', 'name specialization')
        .lean(),
    ]);

    const latestRisk = labReports.find((r) => r.aiAnalysis?.healthRiskScore != null)?.aiAnalysis
      ?.healthRiskScore;

    return res.json({
      hasConsent: true,
      accessStatus: 'approved',
      patient: {
        ...patient,
        age: null,
        bloodGroup: null,
      },
      healthRiskScore: latestRisk ?? null,
      labReports,
      medicalHistory,
      prescriptions,
    });
  } catch (err) {
    console.error('searchPatientByHealthId error:', err);
    return res.status(500).json({ message: 'Failed to search patient.' });
  }
};

// POST /api/doctor/request-access
exports.requestPatientAccess = async (req, res) => {
  try {
    const { patientId, hospital, requestMessage } = req.body;

    if (!patientId) {
      return res.status(400).json({ message: 'patientId is required.' });
    }

    const patient = await User.findOne({ _id: patientId, role: 'patient' }).select('name');
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    const currentAccess = await DoctorAccess.findOne({ patientId, doctorId: req.user._id });
    if (currentAccess?.status === 'approved') {
      return res.status(400).json({ message: 'You already have access to this patient.' });
    }

    const request = await AccessRequest.findOneAndUpdate(
      { patientId, doctorId: req.user._id },
      {
        $set: {
          doctorName: req.user.name,
          hospital: hospital || req.user.organisation || 'Independent Practice',
          status: 'pending',
          requestedAt: new Date(),
          respondedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await DoctorAccess.findOneAndUpdate(
      { patientId, doctorId: req.user._id },
      {
        $set: {
          status: 'pending',
          requestMessage: requestMessage || 'Doctor requested access to medical records.',
          requestedAt: new Date(),
          grantedAt: null,
          revokedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.json({
      message: `Access request sent to ${patient.name}. Waiting for patient approval.`,
      request,
    });
  } catch (err) {
    console.error('requestPatientAccess error:', err);
    return res.status(500).json({ message: 'Failed to send access request.' });
  }
};

// GET /api/doctor/patients
exports.getDoctorPatients = async (req, res) => {
  try {
    const accesses = await DoctorAccess.find({ doctorId: req.user._id, status: 'approved' })
      .populate('patientId', 'name email healthId phone')
      .sort({ grantedAt: -1 })
      .lean();

    const patientIds = accesses.map((a) => a.patientId?._id).filter(Boolean);
    const reports = await LabReport.find({ patientId: { $in: patientIds } })
      .sort({ createdAt: -1 })
      .select('patientId reportType createdAt aiAnalysis.healthRiskScore aiAnalysis.riskLevel')
      .lean();

    const latestByPatient = new Map();
    for (const r of reports) {
      const key = String(r.patientId);
      if (!latestByPatient.has(key)) latestByPatient.set(key, r);
    }

    const patients = accesses
      .map((a) => {
        const p = a.patientId;
        if (!p) return null;
        const latest = latestByPatient.get(String(p._id));
        return {
          _id: p._id,
          name: p.name,
          email: p.email,
          healthId: p.healthId,
          phone: p.phone,
          grantedAt: a.grantedAt,
          latestRiskScore: latest?.aiAnalysis?.healthRiskScore ?? null,
          latestRiskLevel: latest?.aiAnalysis?.riskLevel ?? buildRiskLevel(latest?.aiAnalysis?.healthRiskScore),
          lastReportAt: latest?.createdAt || null,
          lastReportType: latest?.reportType || null,
        };
      })
      .filter(Boolean);

    return res.json({ patients });
  } catch (err) {
    console.error('getDoctorPatients error:', err);
    return res.status(500).json({ message: 'Failed to fetch patients.' });
  }
};

// GET /api/doctor/access-requests
exports.getDoctorAccessRequests = async (req, res) => {
  try {
    const requests = await AccessRequest.find({ doctorId: req.user._id })
      .populate('patientId', 'name healthId')
      .sort({ requestedAt: -1 })
      .lean();

    return res.json({ requests });
  } catch (err) {
    console.error('getDoctorAccessRequests error:', err);
    return res.status(500).json({ message: 'Failed to fetch access requests.' });
  }
};

// POST /api/doctor/prescription
exports.addPrescription = async (req, res) => {
  try {
    const {
      patientId,
      medicines,
      notes,
      diagnosis,
      allowModerateOverride,
    } = req.body;

    if (!patientId) {
      return res.status(400).json({ message: 'patientId is required.' });
    }

    if (!Array.isArray(medicines) || medicines.length === 0) {
      return res.status(400).json({ message: 'At least one medicine is required.' });
    }

    const approved = await hasApprovedAccess(req.user._id, patientId);
    if (!approved) {
      return res.status(403).json({ message: 'No approved access for this patient.' });
    }

    const current = await Prescription.find({ patientId, isActive: true }).select('medicines').lean();
    const currentMedicineNames = current
      .flatMap((p) => p.medicines || [])
      .map((m) => m.medicineName)
      .filter(Boolean);

    const newMedicineNames = medicines.map((m) => m.medicineName).filter(Boolean);
    const interactionPayload = Array.from(new Set([...currentMedicineNames, ...newMedicineNames]));
    const interactionResult = await checkDrugInteractionWithClaude(interactionPayload);

    const severeFound = interactionResult.interactions.some(
      (i) => String(i.severity || '').toLowerCase() === 'severe'
    );
    const moderateFound = interactionResult.interactions.some(
      (i) => String(i.severity || '').toLowerCase() === 'moderate'
    );

    if (severeFound) {
      return res.status(400).json({
        message: 'Severe drug interaction detected. Prescription blocked.',
        interactionResult,
      });
    }

    if (moderateFound && !allowModerateOverride) {
      return res.status(409).json({
        message: 'Moderate drug interaction detected. Confirm override to continue.',
        interactionResult,
        requiresOverride: true,
      });
    }

    const prescription = await Prescription.create({
      patientId,
      doctorId: req.user._id,
      medicines,
      notes,
      isActive: true,
    });

    await MedicalRecord.create({
      patientId,
      doctorId: req.user._id,
      diagnosis: diagnosis || 'Clinical prescription update',
      prescription: medicines.map((m) => ({
        medicineName: m.medicineName,
        dosage: m.dosage,
        frequency: m.frequency,
        duration: `${m.durationDays || 7} days`,
        instructions: m.instructions,
      })),
      notes: notes || '',
      date: new Date(),
    });

    await createOrUpdateNotification({
      doctorId: req.user._id,
      patientId,
      eventKey: `prescription-${prescription._id}`,
      type: 'new-prescription',
      title: 'Prescription Added',
      message: 'A new prescription has been created successfully.',
      metadata: { prescriptionId: prescription._id },
    });

    return res.status(201).json({
      message: 'Prescription saved successfully.',
      prescription,
      interactionResult,
    });
  } catch (err) {
    console.error('addPrescription error:', err);
    const status = err.message?.includes('ANTHROPIC_API_KEY') ? 503 : 500;
    return res.status(status).json({ message: err.message || 'Failed to save prescription.' });
  }
};

// GET /api/doctor/notifications
exports.getDoctorNotifications = async (req, res) => {
  try {
    await syncDoctorNotifications(req.user._id);

    const notifications = await DoctorNotification.find({ doctorId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(120)
      .lean();

    return res.json({ notifications });
  } catch (err) {
    console.error('getDoctorNotifications error:', err);
    return res.status(500).json({ message: 'Failed to fetch notifications.' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const notification = await DoctorNotification.findOneAndUpdate(
      { _id: notificationId, doctorId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.json({ message: 'Notification marked as read.', notification });
  } catch (err) {
    console.error('markNotificationRead error:', err);
    return res.status(500).json({ message: 'Failed to mark notification as read.' });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    await DoctorNotification.updateMany(
      { doctorId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('markAllNotificationsRead error:', err);
    return res.status(500).json({ message: 'Failed to mark all notifications as read.' });
  }
};

// Optional helper route for dashboard pending cards
exports.respondToAccessRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { action } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'action must be approve or reject.' });
    }

    const request = await AccessRequest.findOne({ _id: requestId, doctorId: req.user._id });
    if (!request) {
      return res.status(404).json({ message: 'Access request not found.' });
    }

    request.status = action === 'approve' ? 'approved' : 'rejected';
    request.respondedAt = new Date();
    await request.save();

    await DoctorAccess.findOneAndUpdate(
      { patientId: request.patientId, doctorId: req.user._id },
      {
        $set: {
          status: action === 'approve' ? 'approved' : 'rejected',
          grantedAt: action === 'approve' ? new Date() : null,
        },
      }
    );

    return res.json({ message: `Request ${action}d successfully.`, request });
  } catch (err) {
    console.error('respondToAccessRequest error:', err);
    return res.status(500).json({ message: 'Failed to update access request.' });
  }
};
