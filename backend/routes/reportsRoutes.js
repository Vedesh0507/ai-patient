const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getPatientReports,
  getReportById,
  shareWithDoctor,
  shareWithInsurance,
  getApprovedDoctors,
} = require('../controllers/reportsController');
const {
  searchPatientByHealthIdForLab,
  uploadReport,
  getReportsByLabTech,
  editReportWithinWindow,
  getLabTechNotifications,
  markLabTechNotificationRead,
  confirmReportReceipt,
} = require('../controllers/reportController');

// All routes require authentication
router.use(protect);

// ─── Read Routes ──────────────────────────────────────────────────────────────
// GET /api/reports/patient/:patientId — all reports for a patient
router.get('/patient/:patientId', getPatientReports);

// GET /api/reports/search-patient/:healthId — find patient by health ID (labtech)
router.get('/search-patient/:healthId', authorize('labtech'), searchPatientByHealthIdForLab);

// POST /api/reports/upload — upload report and trigger AI analysis (labtech)
router.post('/upload', authorize('labtech'), uploadReport);

// GET /api/reports/labtech/:labtechId/notifications — labtech notifications
router.get('/labtech/:labtechId/notifications', authorize('labtech'), getLabTechNotifications);

// GET /api/reports/labtech/:labtechId — reports uploaded by labtech
router.get('/labtech/:labtechId', authorize('labtech'), getReportsByLabTech);

// GET /api/reports/doctors/approved — list doctors the patient has approved
router.get('/doctors/approved', authorize('patient'), getApprovedDoctors);

// GET /api/reports/:reportId — single report with full detail
router.get('/:reportId', getReportById);

// PUT /api/reports/:reportId — edit uploaded report within 1 hour (labtech)
router.put('/:reportId', authorize('labtech'), editReportWithinWindow);

// ─── Share Routes (patient only) ─────────────────────────────────────────────
// POST /api/reports/share/doctor    — share report with a doctor
// POST /api/reports/share/insurance — share report with insurance
router.post('/share/doctor', authorize('patient'), shareWithDoctor);
router.post('/share/insurance', authorize('patient'), shareWithInsurance);

// POST /api/reports/confirm-receipt/:reportId — patient confirms receipt
router.post('/confirm-receipt/:reportId', authorize('patient'), confirmReportReceipt);

// POST /api/reports/labtech/notifications/:notificationId/read — mark labtech notification read
router.post('/labtech/notifications/:notificationId/read', authorize('labtech'), markLabTechNotificationRead);

module.exports = router;
