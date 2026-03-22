const express = require('express');
const router = express.Router();
const { lookupPatientBasicInfo, parseQRCodeData } = require('../controllers/ruralController');

// ─── Public Routes (No authentication required) ─────────────────────────────
// These routes are designed for rural PHC access with minimal data requirements

// GET /api/rural/lookup/:healthId - Lookup patient by Health ID
router.get('/lookup/:healthId', lookupPatientBasicInfo);

// POST /api/rural/scan - Parse and verify QR code data
router.post('/scan', parseQRCodeData);

module.exports = router;
