const User = require('../models/User');
const LabReport = require('../models/LabReport');
const DoctorAccess = require('../models/DoctorAccess');
const AccessRequest = require('../models/AccessRequest');
const { sendOTPSMS } = require('../utils/smsService');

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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/patient/health-card
// @desc    Get patient health card data for QR code generation
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getHealthCardData = async (req, res) => {
  try {
    const patient = await User.findById(req.user._id).select(
      'name healthId bloodGroup dateOfBirth emergencyContact allergies chronicConditions healthCardLastUpdated phone'
    );

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    return res.json({
      healthCard: {
        name: patient.name,
        healthId: patient.healthId,
        bloodGroup: patient.bloodGroup || '',
        dateOfBirth: patient.dateOfBirth || null,
        emergencyContact: patient.emergencyContact || null,
        allergies: patient.allergies || [],
        chronicConditions: patient.chronicConditions || [],
        lastUpdated: patient.healthCardLastUpdated || patient.updatedAt,
        phone: patient.phone || '',
      },
    });
  } catch (error) {
    console.error('getHealthCardData error:', error);
    return res.status(500).json({ message: 'Server error fetching health card data.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   PUT /api/patient/health-card
// @desc    Update patient health card data
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const updateHealthCardData = async (req, res) => {
  try {
    const { bloodGroup, dateOfBirth, emergencyContact, allergies, chronicConditions } = req.body;

    const patient = await User.findById(req.user._id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    // Update fields
    if (bloodGroup !== undefined) patient.bloodGroup = bloodGroup;
    if (dateOfBirth !== undefined) patient.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    if (emergencyContact !== undefined) patient.emergencyContact = emergencyContact;
    if (allergies !== undefined) patient.allergies = allergies;
    if (chronicConditions !== undefined) patient.chronicConditions = chronicConditions;

    patient.healthCardLastUpdated = new Date();
    await patient.save({ validateBeforeSave: true });

    return res.json({
      message: 'Health card updated successfully.',
      healthCard: {
        name: patient.name,
        healthId: patient.healthId,
        bloodGroup: patient.bloodGroup || '',
        dateOfBirth: patient.dateOfBirth || null,
        emergencyContact: patient.emergencyContact || null,
        allergies: patient.allergies || [],
        chronicConditions: patient.chronicConditions || [],
        lastUpdated: patient.healthCardLastUpdated,
      },
    });
  } catch (error) {
    console.error('updateHealthCardData error:', error);
    return res.status(500).json({ message: 'Server error updating health card.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/patient/sms-preferences
// @desc    Get patient SMS notification preferences
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getSmsPreferences = async (req, res) => {
  try {
    const patient = await User.findById(req.user._id).select('phone smsPreferences');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    return res.json({
      phone: patient.phone || '',
      smsPreferences: patient.smsPreferences || {
        smsEnabled: true,
        phoneVerified: false,
        criticalAlerts: true,
        reportUpload: true,
        followUpReminders: true,
        insuranceUpdates: true,
      },
    });
  } catch (error) {
    console.error('getSmsPreferences error:', error);
    return res.status(500).json({ message: 'Server error fetching SMS preferences.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   PUT /api/patient/sms-preferences
// @desc    Update patient SMS notification preferences
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const updateSmsPreferences = async (req, res) => {
  try {
    const { smsEnabled, criticalAlerts, reportUpload, followUpReminders, insuranceUpdates } = req.body;

    const patient = await User.findById(req.user._id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    // Initialize smsPreferences if not exists
    if (!patient.smsPreferences) {
      patient.smsPreferences = {};
    }

    // Update preferences
    if (smsEnabled !== undefined) patient.smsPreferences.smsEnabled = smsEnabled;
    if (criticalAlerts !== undefined) patient.smsPreferences.criticalAlerts = criticalAlerts;
    if (reportUpload !== undefined) patient.smsPreferences.reportUpload = reportUpload;
    if (followUpReminders !== undefined) patient.smsPreferences.followUpReminders = followUpReminders;
    if (insuranceUpdates !== undefined) patient.smsPreferences.insuranceUpdates = insuranceUpdates;

    await patient.save({ validateBeforeSave: true });

    return res.json({
      message: 'SMS preferences updated successfully.',
      smsPreferences: patient.smsPreferences,
    });
  } catch (error) {
    console.error('updateSmsPreferences error:', error);
    return res.status(500).json({ message: 'Server error updating SMS preferences.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/patient/verify-phone
// @desc    Send OTP to verify phone number
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const sendPhoneVerificationOTP = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({ message: 'Please provide a valid 10-digit Indian mobile number.' });
    }

    const patient = await User.findById(req.user._id);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in user record (use existing otp fields)
    patient.otp = otp;
    patient.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    patient.phone = phone; // Update phone number
    await patient.save({ validateBeforeSave: false });

    // Send OTP via SMS
    const smsResult = await sendOTPSMS(phone, otp);

    if (smsResult.success) {
      return res.json({ message: 'OTP sent to your phone number.' });
    } else {
      return res.status(500).json({ message: 'Failed to send OTP. Please try again.' });
    }
  } catch (error) {
    console.error('sendPhoneVerificationOTP error:', error);
    return res.status(500).json({ message: 'Server error sending OTP.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/patient/verify-phone-otp
// @desc    Verify phone OTP
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const verifyPhoneOTP = async (req, res) => {
  try {
    const { otp } = req.body;

    if (!otp) {
      return res.status(400).json({ message: 'OTP is required.' });
    }

    const patient = await User.findById(req.user._id).select('+otp +otpExpiry');
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    if (!patient.otp) {
      return res.status(400).json({ message: 'No OTP found. Please request a new one.' });
    }

    if (!patient.otpExpiry || new Date() > patient.otpExpiry) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    if (patient.otp !== otp.toString().trim()) {
      return res.status(400).json({ message: 'Invalid OTP. Please try again.' });
    }

    // Mark phone as verified
    if (!patient.smsPreferences) {
      patient.smsPreferences = {};
    }
    patient.smsPreferences.phoneVerified = true;
    patient.otp = undefined;
    patient.otpExpiry = undefined;
    await patient.save({ validateBeforeSave: false });

    return res.json({ message: 'Phone number verified successfully!' });
  } catch (error) {
    console.error('verifyPhoneOTP error:', error);
    return res.status(500).json({ message: 'Server error verifying OTP.' });
  }
};

module.exports = {
  getDashboardStats,
  getLabReports,
  getDoctorAccess,
  revokeAccess,
  approveAccessRequest,
  rejectAccessRequest,
  getHealthCardData,
  updateHealthCardData,
  getSmsPreferences,
  updateSmsPreferences,
  sendPhoneVerificationOTP,
  verifyPhoneOTP,
};
