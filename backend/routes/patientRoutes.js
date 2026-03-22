const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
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
} = require('../controllers/patientController');

// All routes in this file require authentication AND the 'patient' role
router.use(protect);
router.use(authorize('patient'));

// ─── Dashboard ────────────────────────────────────────────────────────────────
// GET /api/patient/dashboard — summary stats, health risk score, recent reports
router.get('/dashboard', getDashboardStats);

// ─── Lab Reports ──────────────────────────────────────────────────────────────
// GET /api/patient/reports — all lab reports for the patient
router.get('/reports', getLabReports);

// ─── Doctor Access Control ────────────────────────────────────────────────────
// GET    /api/patient/doctor-access                — list approved/pending/history
// DELETE /api/patient/doctor-access/:accessId      — revoke approved access
// PUT    /api/patient/doctor-access/:accessId/approve — approve a pending request
// PUT    /api/patient/doctor-access/:accessId/reject  — reject a pending request
router.get('/doctor-access', getDoctorAccess);
router.delete('/doctor-access/:accessId', revokeAccess);
router.put('/doctor-access/:accessId/approve', approveAccessRequest);
router.put('/doctor-access/:accessId/reject', rejectAccessRequest);

// ─── Health Card (Rural Healthcare Mode) ──────────────────────────────────────
// GET  /api/patient/health-card — get health card data for QR generation
// PUT  /api/patient/health-card — update health card information
router.get('/health-card', getHealthCardData);
router.put('/health-card', updateHealthCardData);

// ─── SMS Notification Preferences ─────────────────────────────────────────────
// GET  /api/patient/sms-preferences — get SMS notification settings
// PUT  /api/patient/sms-preferences — update SMS notification settings
router.get('/sms-preferences', getSmsPreferences);
router.put('/sms-preferences', updateSmsPreferences);

// ─── Phone Verification ───────────────────────────────────────────────────────
// POST /api/patient/verify-phone     — send OTP to phone
// POST /api/patient/verify-phone-otp — verify OTP
router.post('/verify-phone', sendPhoneVerificationOTP);
router.post('/verify-phone-otp', verifyPhoneOTP);

module.exports = router;
