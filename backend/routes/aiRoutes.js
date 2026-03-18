const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  analyzeReport,
  getAnalysisHistory,
  getLatestAnalysis,
  getPendingReports,
  checkDrugInteraction,
} = require('../controllers/aiController');

// All routes require authentication
router.use(protect);

// Analyze a specific lab report using Claude AI
router.post('/analyze-report', analyzeReport);

// Get all past AI analyses for a patient
router.get('/history/:patientId', getAnalysisHistory);

// Get most recent analysis
router.get('/latest/:patientId', getLatestAnalysis);

// Get reports that haven't been analyzed yet
router.get('/reports/pending/:patientId', getPendingReports);

// Check medicine interactions using Claude
router.post('/drug-interaction', authorize('doctor'), checkDrugInteraction);

module.exports = router;
