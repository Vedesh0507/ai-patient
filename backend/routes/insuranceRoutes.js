const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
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
} = require('../controllers/insuranceController');

const insuranceOnly = [protect, authorize('insurance')];

// Claims
router.get('/claims', ...insuranceOnly, getClaims);
router.get('/claims/:id', ...insuranceOnly, getClaimById);
router.post('/claims', ...insuranceOnly, createClaim);
router.post('/claims/:id/approve', ...insuranceOnly, approveClaim);
router.post('/claims/:id/reject', ...insuranceOnly, rejectClaim);
router.post('/claims/:id/review', ...insuranceOnly, markUnderReview);

// Report verification (fraud detection)
router.post('/verify-report', ...insuranceOnly, verifyReport);

// Fraud alerts
router.get('/fraud-alerts', ...insuranceOnly, getFraudAlerts);
router.post('/fraud-alerts/:claimId/reviewed', ...insuranceOnly, markFraudReviewed);

// Consented patients
router.get('/patients', ...insuranceOnly, getConsentedPatients);
router.get('/patients/:healthId/reports', ...insuranceOnly, getPatientReports);

// Notifications
router.get('/notifications', ...insuranceOnly, getNotifications);
router.post('/notifications/:id/read', ...insuranceOnly, markNotificationRead);

module.exports = router;
