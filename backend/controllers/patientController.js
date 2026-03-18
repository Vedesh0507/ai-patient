const User = require('../models/User');
const LabReport = require('../models/LabReport');
const DoctorAccess = require('../models/DoctorAccess');
const AccessRequest = require('../models/AccessRequest');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/patient/dashboard
// @desc    Get dashboard summary stats, recent reports, AI recommendations
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getDashboardStats = async (req, res) => {
  try {
    const patientId = req.user._id;

    const [recentReports, totalReports, activeDoctorAccesses, pendingAlerts] =
      await Promise.all([
        LabReport.find({ patientId })
          .sort({ createdAt: -1 })
          .limit(3)
          .select('reportType createdAt aiAnalysis.riskLevel aiAnalysis.healthRiskScore')
          .lean(),
        LabReport.countDocuments({ patientId }),
        DoctorAccess.countDocuments({ patientId, status: 'approved' }),
        DoctorAccess.countDocuments({ patientId, status: 'pending' }),
      ]);

    // Use the most recent AI-analyzed report for the health risk score
    const analyzedReport = await LabReport.findOne({
      patientId,
      'aiAnalysis.healthRiskScore': { $exists: true, $ne: null },
    })
      .sort({ createdAt: -1 })
      .select('aiAnalysis')
      .lean();

    const healthRiskScore = analyzedReport?.aiAnalysis?.healthRiskScore ?? null;

    // Pull recent AI recommendations from the latest analyzed report
    let recentRecommendations = [];
    if (analyzedReport?.aiAnalysis) {
      const { dietRecommendations = [], lifestyleSuggestions = [] } =
        analyzedReport.aiAnalysis;
      recentRecommendations = [
        ...dietRecommendations.slice(0, 3),
        ...lifestyleSuggestions.slice(0, 2),
      ];
    }

    return res.json({
      stats: {
        totalReports,
        lastReportDate: recentReports[0]?.createdAt || null,
        activeDoctorAccesses,
        pendingAlerts,
      },
      healthRiskScore,
      recentReports,
      recentRecommendations,
    });
  } catch (error) {
    console.error('getDashboardStats error:', error);
    return res.status(500).json({ message: 'Server error fetching dashboard data.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/patient/reports
// @desc    Get all lab reports for the authenticated patient
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getLabReports = async (req, res) => {
  try {
    const reports = await LabReport.find({ patientId: req.user._id })
      .populate('labTechId', 'name organisation')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ reports });
  } catch (error) {
    console.error('getLabReports error:', error);
    return res.status(500).json({ message: 'Server error fetching lab reports.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/patient/doctor-access
// @desc    Get active doctor accesses, pending requests, and access history
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getDoctorAccess = async (req, res) => {
  try {
    const patientId = req.user._id;

    const [approvedAccess, pendingRequests, accessHistory] = await Promise.all([
      DoctorAccess.find({ patientId, status: 'approved' })
        .populate('doctorId', 'name specialization organisation email')
        .sort({ grantedAt: -1 })
        .lean(),
      DoctorAccess.find({ patientId, status: 'pending' })
        .populate('doctorId', 'name specialization organisation email')
        .sort({ requestedAt: -1 })
        .lean(),
      DoctorAccess.find({ patientId, status: { $in: ['revoked', 'rejected'] } })
        .populate('doctorId', 'name specialization organisation email')
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean(),
    ]);

    return res.json({ approvedAccess, pendingRequests, accessHistory });
  } catch (error) {
    console.error('getDoctorAccess error:', error);
    return res.status(500).json({ message: 'Server error fetching doctor access data.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   DELETE /api/patient/doctor-access/:accessId
// @desc    Revoke an approved doctor's access to patient records
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const revokeAccess = async (req, res) => {
  try {
    const access = await DoctorAccess.findOne({
      _id: req.params.accessId,
      patientId: req.user._id,
      status: 'approved',
    });

    if (!access) {
      return res
        .status(404)
        .json({ message: 'Access record not found or already revoked.' });
    }

    access.status = 'revoked';
    access.revokedAt = new Date();
    await access.save();

    return res.json({ message: 'Doctor access revoked successfully.' });
  } catch (error) {
    console.error('revokeAccess error:', error);
    return res.status(500).json({ message: 'Server error revoking access.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   PUT /api/patient/doctor-access/:accessId/approve
// @desc    Approve a pending doctor access request
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const approveAccessRequest = async (req, res) => {
  try {
    const access = await DoctorAccess.findOne({
      _id: req.params.accessId,
      patientId: req.user._id,
      status: 'pending',
    });

    if (!access) {
      return res.status(404).json({ message: 'Pending access request not found.' });
    }

    access.status = 'approved';
    access.grantedAt = new Date();
    await access.save();

    await AccessRequest.findOneAndUpdate(
      { patientId: req.user._id, doctorId: access.doctorId },
      { $set: { status: 'approved', respondedAt: new Date() } }
    );

    return res.json({ message: 'Doctor access approved successfully.' });
  } catch (error) {
    console.error('approveAccessRequest error:', error);
    return res.status(500).json({ message: 'Server error approving access.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   PUT /api/patient/doctor-access/:accessId/reject
// @desc    Reject a pending doctor access request
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const rejectAccessRequest = async (req, res) => {
  try {
    const access = await DoctorAccess.findOne({
      _id: req.params.accessId,
      patientId: req.user._id,
      status: 'pending',
    });

    if (!access) {
      return res.status(404).json({ message: 'Pending access request not found.' });
    }

    access.status = 'rejected';
    await access.save();

    await AccessRequest.findOneAndUpdate(
      { patientId: req.user._id, doctorId: access.doctorId },
      { $set: { status: 'rejected', respondedAt: new Date() } }
    );

    return res.json({ message: 'Access request rejected.' });
  } catch (error) {
    console.error('rejectAccessRequest error:', error);
    return res.status(500).json({ message: 'Server error rejecting request.' });
  }
};

module.exports = {
  getDashboardStats,
  getLabReports,
  getDoctorAccess,
  revokeAccess,
  approveAccessRequest,
  rejectAccessRequest,
};
