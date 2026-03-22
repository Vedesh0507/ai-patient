const LabReport = require('../models/LabReport');
const User = require('../models/User');
const LabTechNotification = require('../models/LabTechNotification');
const { analyzeLabReportWithClaude } = require('./aiController');
const {
  sendCriticalAlert,
  sendReportUploadNotification,
  isSmsEnabledFor,
} = require('../utils/smsService');

const REPORT_TYPE_MAP = {
  'Blood Test': 'Blood Test',
  'Urine Test': 'Urine Test',
  'Lipid Panel': 'Lipid Panel',
  'Thyroid Test': 'Thyroid Test',
  'Liver Function': 'Liver Function',
  'Kidney Function': 'Kidney Function',
};

const FIELD_RULES = {
  Hemoglobin: { unit: 'g/dL', normalMin: 12, normalMax: 17.5 },
  'WBC Count': { unit: 'cells/mcL', normalMin: 4500, normalMax: 11000 },
  'RBC Count': { unit: 'million/mcL', normalMin: 4.5, normalMax: 5.5 },
  Platelets: { unit: '/mcL', normalMin: 150000, normalMax: 400000 },
  'Blood Sugar Fasting': { unit: 'mg/dL', normalMin: 70, normalMax: 100 },
  HbA1c: { unit: '%', normalMin: 3.5, normalMax: 5.7 },
  'Blood Pressure Systolic': { unit: 'mmHg', normalMin: 90, normalMax: 120 },
  'Blood Pressure Diastolic': { unit: 'mmHg', normalMin: 60, normalMax: 80 },
  Creatinine: { unit: 'mg/dL', normalMin: 0.6, normalMax: 1.2 },
  'Hemoglobin A1C': { unit: '%', normalMin: 3.5, normalMax: 5.7 },
};

const statusFromValue = (value, min, max) => {
  if (min == null || max == null || value == null) return 'normal';
  if (value < min) return min - value > (max - min) * 0.35 ? 'critical' : 'low';
  if (value > max) return value - max > (max - min) * 0.35 ? 'critical' : 'high';
  return 'normal';
};

const createNotification = async ({ labTechId, patientId, reportId, type, title, message, metadata }) => {
  await LabTechNotification.create({
    labTechId,
    patientId,
    reportId,
    type,
    title,
    message,
    metadata: metadata || {},
  });
};

const triggerPostUploadAutomation = async (report, patient, labTech) => {
  try {
    const resolvedPatient =
      patient && patient.phone != null
        ? patient
        : await User.findById(report.patientId).select('name healthId phone smsPreferences');

    const resolvedLabTech =
      labTech && labTech._id
        ? labTech
        : await User.findById(report.labTechId).select('_id name');

    if (!resolvedPatient || !resolvedLabTech) return;

    // Send report upload notification SMS
    if (isSmsEnabledFor(resolvedPatient, 'upload')) {
      const uploadSmsResult = await sendReportUploadNotification(resolvedPatient);
      if (uploadSmsResult.success) {
        console.log(`[SMS] Upload notification sent to ${resolvedPatient.name}`);
      }
    }

    const { report: analyzedReport } = await analyzeLabReportWithClaude(report._id);

    await createNotification({
      labTechId: resolvedLabTech._id,
      patientId: resolvedPatient._id,
      reportId: report._id,
      type: 'ai-completed',
      title: 'AI Analysis Completed',
      message: `AI analysis completed for ${resolvedPatient.name} (${resolvedPatient.healthId}).`,
      metadata: { riskScore: analyzedReport.aiAnalysis?.healthRiskScore || null },
    });

    const hasCriticalInput = report.values.some((v) => v.status === 'critical');
    const highRisk = (analyzedReport.aiAnalysis?.healthRiskScore || 0) > 70;

    if (hasCriticalInput || highRisk) {
      await createNotification({
        labTechId: resolvedLabTech._id,
        patientId: resolvedPatient._id,
        reportId: report._id,
        type: 'critical-flagged',
        title: 'Critical Alert',
        message: `Critical report flagged for ${resolvedPatient.name}. Risk score: ${analyzedReport.aiAnalysis?.healthRiskScore || 'N/A'}.`,
        metadata: { hasCriticalInput, riskScore: analyzedReport.aiAnalysis?.healthRiskScore || null },
      });

      // Send critical alert SMS if enabled
      if (isSmsEnabledFor(resolvedPatient, 'critical')) {
        // Gather abnormal values for SMS
        const abnormalValues = report.values
          .filter((v) => v.status === 'critical' || v.status === 'high' || v.status === 'low')
          .map((v) => ({
            parameter: v.parameter,
            value: v.value,
            unit: v.unit,
            status: v.status,
          }));

        const criticalSmsResult = await sendCriticalAlert(resolvedPatient, abnormalValues);

        if (criticalSmsResult.success) {
          await LabReport.findByIdAndUpdate(report._id, { smsAlertSent: true });
          console.log(`[SMS] Critical alert sent to ${resolvedPatient.name}`);
        }
      }
    }
  } catch (err) {
    console.error('triggerPostUploadAutomation error:', err);
    await LabReport.findByIdAndUpdate(report._id, { analysisStatus: 'failed' });
  }
};

// GET /api/reports/search-patient/:healthId
exports.searchPatientByHealthIdForLab = async (req, res) => {
  try {
    const { healthId } = req.params;
    const patient = await User.findOne({ healthId, role: 'patient' })
      .select('_id name email phone healthId')
      .lean();

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    return res.json({ patient });
  } catch (err) {
    console.error('searchPatientByHealthIdForLab error:', err);
    return res.status(500).json({ message: 'Failed to search patient.' });
  }
};

// POST /api/reports/upload
exports.uploadReport = async (req, res) => {
  try {
    const {
      patientHealthId,
      reportType,
      collectionDate,
      labName,
      values,
      pdfFileName,
      pdfUrl,
    } = req.body;

    if (!patientHealthId || !reportType || !Array.isArray(values) || values.length === 0) {
      return res.status(400).json({ message: 'patientHealthId, reportType and values are required.' });
    }

    const patient = await User.findOne({ healthId: patientHealthId, role: 'patient' });
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found for this Health ID.' });
    }

    const mappedReportType = REPORT_TYPE_MAP[reportType] || reportType;

    const normalizedValues = values.map((item) => {
      const rule = FIELD_RULES[item.parameter] || {};
      const normalMin = item.normalMin ?? rule.normalMin ?? null;
      const normalMax = item.normalMax ?? rule.normalMax ?? null;
      const value = Number(item.value);
      return {
        parameter: item.parameter,
        value,
        unit: item.unit || rule.unit || '',
        normalMin,
        normalMax,
        status: statusFromValue(value, normalMin, normalMax),
      };
    });

    const labNameFinal = labName || req.user.organisation || req.user.name;

    const report = await LabReport.create({
      patientId: patient._id,
      labTechId: req.user._id,
      reportType: mappedReportType,
      collectionDate: collectionDate ? new Date(collectionDate) : new Date(),
      labName: labNameFinal,
      values: normalizedValues,
      pdfUrl: pdfUrl || (pdfFileName ? `uploaded://${pdfFileName}` : ''),
      analysisStatus: 'pending',
    });

    await createNotification({
      labTechId: req.user._id,
      patientId: patient._id,
      reportId: report._id,
      type: 'report-uploaded',
      title: 'Report Uploaded',
      message: `Report uploaded for ${patient.name} (${patient.healthId}). AI analysis started...`,
      metadata: { reportType: report.reportType },
    });

    // Fire-and-forget AI automation to keep upload API fast.
    setImmediate(() => {
      triggerPostUploadAutomation(report, patient, req.user);
    });

    return res.status(201).json({
      message: 'Report uploaded! AI analysis started...',
      report,
    });
  } catch (err) {
    console.error('uploadReport error:', err);
    return res.status(500).json({ message: 'Failed to upload report.' });
  }
};

// GET /api/reports/labtech/:labtechId
exports.getReportsByLabTech = async (req, res) => {
  try {
    const { labtechId } = req.params;

    if (req.user.role !== 'labtech' || req.user._id.toString() !== labtechId) {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    const { from, to, reportType, riskLevel } = req.query;

    const query = { labTechId: labtechId };
    if (reportType) query.reportType = reportType;
    if (riskLevel) query['aiAnalysis.riskLevel'] = riskLevel;
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(from);
      if (to) {
        const d = new Date(to);
        d.setHours(23, 59, 59, 999);
        query.createdAt.$lte = d;
      }
    }

    const reports = await LabReport.find(query)
      .populate('patientId', 'name healthId')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ reports });
  } catch (err) {
    console.error('getReportsByLabTech error:', err);
    return res.status(500).json({ message: 'Failed to fetch uploads.' });
  }
};

// PUT /api/reports/:reportId
exports.editReportWithinWindow = async (req, res) => {
  try {
    const { reportId } = req.params;
    const report = await LabReport.findById(reportId);

    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (req.user.role !== 'labtech' || report.labTechId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized to edit this report.' });
    }

    const ageMs = Date.now() - new Date(report.createdAt).getTime();
    if (ageMs > 60 * 60 * 1000) {
      return res.status(400).json({ message: 'Editing allowed only within 1 hour of upload.' });
    }

    const { reportType, collectionDate, values, pdfUrl } = req.body;

    if (reportType) report.reportType = REPORT_TYPE_MAP[reportType] || reportType;
    if (collectionDate) report.collectionDate = new Date(collectionDate);
    if (pdfUrl != null) report.pdfUrl = pdfUrl;

    if (Array.isArray(values) && values.length > 0) {
      report.values = values.map((item) => {
        const rule = FIELD_RULES[item.parameter] || {};
        const normalMin = item.normalMin ?? rule.normalMin ?? null;
        const normalMax = item.normalMax ?? rule.normalMax ?? null;
        const value = Number(item.value);
        return {
          parameter: item.parameter,
          value,
          unit: item.unit || rule.unit || '',
          normalMin,
          normalMax,
          status: statusFromValue(value, normalMin, normalMax),
        };
      });
    }

    report.analysisStatus = 'pending';
    report.aiAnalysis = undefined;
    await report.save();

    setImmediate(() => {
      triggerPostUploadAutomation(report, null, req.user);
    });

    return res.json({ message: 'Report updated. AI analysis restarted.', report });
  } catch (err) {
    console.error('editReportWithinWindow error:', err);
    return res.status(500).json({ message: 'Failed to edit report.' });
  }
};

// GET /api/reports/labtech/:labtechId/notifications
exports.getLabTechNotifications = async (req, res) => {
  try {
    const { labtechId } = req.params;
    if (req.user.role !== 'labtech' || req.user._id.toString() !== labtechId) {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    const notifications = await LabTechNotification.find({ labTechId: labtechId })
      .sort({ createdAt: -1 })
      .limit(120)
      .lean();

    return res.json({ notifications });
  } catch (err) {
    console.error('getLabTechNotifications error:', err);
    return res.status(500).json({ message: 'Failed to fetch notifications.' });
  }
};

// POST /api/reports/labtech/notifications/:notificationId/read
exports.markLabTechNotificationRead = async (req, res) => {
  try {
    const notification = await LabTechNotification.findOneAndUpdate(
      { _id: req.params.notificationId, labTechId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.json({ message: 'Notification marked as read.', notification });
  } catch (err) {
    console.error('markLabTechNotificationRead error:', err);
    return res.status(500).json({ message: 'Failed to mark notification.' });
  }
};

// POST /api/reports/confirm-receipt/:reportId
exports.confirmReportReceipt = async (req, res) => {
  try {
    const report = await LabReport.findById(req.params.reportId).populate('patientId', 'name healthId');
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (req.user.role !== 'patient' || report.patientId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized.' });
    }

    await createNotification({
      labTechId: report.labTechId,
      patientId: report.patientId._id,
      reportId: report._id,
      type: 'patient-confirmed',
      title: 'Patient Confirmed Receipt',
      message: `${report.patientId.name} confirmed report receipt for ${report.reportType}.`,
      metadata: {},
    });

    return res.json({ message: 'Report receipt confirmed.' });
  } catch (err) {
    console.error('confirmReportReceipt error:', err);
    return res.status(500).json({ message: 'Failed to confirm receipt.' });
  }
};
