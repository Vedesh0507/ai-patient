const LabReport = require('../models/LabReport');
const DoctorAccess = require('../models/DoctorAccess');
const User = require('../models/User');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/reports/patient/:patientId
// @desc    Get all reports for a patient (patient views own, or doctor with access)
// @access  Private
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getPatientReports = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Patients can only view their own reports
    if (req.user.role === 'patient' && req.user._id.toString() !== patientId) {
      return res.status(403).json({ message: 'You can only view your own reports.' });
    }

    // Doctors need approved access
    if (req.user.role === 'doctor') {
      const access = await DoctorAccess.findOne({
        patientId,
        doctorId: req.user._id,
        status: 'approved',
      });
      if (!access) {
        return res.status(403).json({ message: 'You do not have access to this patient\'s reports.' });
      }
    }

    const reports = await LabReport.find({ patientId })
      .populate('labTechId', 'name organisation')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ reports });
  } catch (error) {
    console.error('getPatientReports error:', error);
    return res.status(500).json({ message: 'Server error fetching reports.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/reports/:reportId
// @desc    Get a single report with full AI analysis
// @access  Private
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getReportById = async (req, res) => {
  try {
    const report = await LabReport.findById(req.params.reportId)
      .populate('patientId', 'name email healthId phone')
      .populate('labTechId', 'name organisation email')
      .populate('sharedWithDoctor.doctorId', 'name specialization')
      .lean();

    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Patients can only view their own
    if (
      req.user.role === 'patient' &&
      report.patientId._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'You can only view your own reports.' });
    }

    // Doctors need approved access
    if (req.user.role === 'doctor') {
      const access = await DoctorAccess.findOne({
        patientId: report.patientId._id,
        doctorId: req.user._id,
        status: 'approved',
      });
      if (!access) {
        return res.status(403).json({ message: 'You do not have access to this report.' });
      }
    }

    return res.json({ report });
  } catch (error) {
    console.error('getReportById error:', error);
    return res.status(500).json({ message: 'Server error fetching report.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/reports/share/doctor
// @desc    Share a report with a doctor (patient consent)
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const shareWithDoctor = async (req, res) => {
  try {
    const { reportId, doctorId } = req.body;

    if (!reportId || !doctorId) {
      return res.status(400).json({ message: 'reportId and doctorId are required.' });
    }

    const report = await LabReport.findOne({
      _id: reportId,
      patientId: req.user._id,
    });

    if (!report) {
      return res.status(404).json({ message: 'Report not found or not yours.' });
    }

    // Check doctor exists and is a doctor
    const doctor = await User.findOne({ _id: doctorId, role: 'doctor' }).select('name');
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found.' });
    }

    // Check if already shared
    const already = report.sharedWithDoctor.some(
      (s) => s.doctorId.toString() === doctorId
    );
    if (already) {
      return res.status(400).json({ message: 'Report already shared with this doctor.' });
    }

    report.sharedWithDoctor.push({ doctorId, sharedAt: new Date() });
    await report.save();

    return res.json({ message: `Report shared with Dr. ${doctor.name} successfully.` });
  } catch (error) {
    console.error('shareWithDoctor error:', error);
    return res.status(500).json({ message: 'Server error sharing report.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/reports/share/insurance
// @desc    Share a report with insurance (patient consent)
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const shareWithInsurance = async (req, res) => {
  try {
    const { reportId } = req.body;

    if (!reportId) {
      return res.status(400).json({ message: 'reportId is required.' });
    }

    const report = await LabReport.findOne({
      _id: reportId,
      patientId: req.user._id,
    });

    if (!report) {
      return res.status(404).json({ message: 'Report not found or not yours.' });
    }

    if (report.sharedWithInsurance) {
      return res.status(400).json({ message: 'Report is already shared with insurance.' });
    }

    report.sharedWithInsurance = true;
    await report.save();

    return res.json({ message: 'Report shared with insurance provider successfully.' });
  } catch (error) {
    console.error('shareWithInsurance error:', error);
    return res.status(500).json({ message: 'Server error sharing report.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/reports/doctors/approved
// @desc    List doctors with approved access (for share dropdown)
// @access  Private (patient only)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getApprovedDoctors = async (req, res) => {
  try {
    const accesses = await DoctorAccess.find({
      patientId: req.user._id,
      status: 'approved',
    })
      .populate('doctorId', 'name specialization organisation')
      .lean();

    const doctors = accesses.map((a) => a.doctorId).filter(Boolean);
    return res.json({ doctors });
  } catch (error) {
    console.error('getApprovedDoctors error:', error);
    return res.status(500).json({ message: 'Server error fetching doctors.' });
  }
};

module.exports = {
  getPatientReports,
  getReportById,
  shareWithDoctor,
  shareWithInsurance,
  getApprovedDoctors,
};
