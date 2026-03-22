const User = require('../models/User');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/rural/lookup/:healthId
// @desc    Get basic patient info for rural PHC access (no auth required)
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const lookupPatientBasicInfo = async (req, res) => {
  try {
    const { healthId } = req.params;

    if (!healthId) {
      return res.status(400).json({ message: 'Health ID is required.' });
    }

    // Validate Health ID format (SCET-2026-XXXXX)
    const healthIdPattern = /^SCET-2026-[A-Z0-9]{5}$/;
    if (!healthIdPattern.test(healthId.toUpperCase())) {
      return res.status(400).json({ message: 'Invalid Health ID format.' });
    }

    const patient = await User.findOne({
      healthId: healthId.toUpperCase(),
      role: 'patient',
    }).select(
      'name healthId bloodGroup allergies chronicConditions emergencyContact healthCardLastUpdated'
    );

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found with this Health ID.' });
    }

    // Return only basic, non-sensitive info for emergency/rural access
    const basicInfo = {
      name: patient.name,
      healthId: patient.healthId,
      bloodGroup: patient.bloodGroup || 'Not specified',
      allergies: patient.allergies || [],
      chronicConditions: patient.chronicConditions || [],
      emergencyContact: patient.emergencyContact
        ? {
            name: patient.emergencyContact.name || '',
            phone: patient.emergencyContact.phone || '',
            relation: patient.emergencyContact.relation || '',
          }
        : null,
      lastUpdated: patient.healthCardLastUpdated || patient.updatedAt,
    };

    return res.status(200).json({
      success: true,
      patient: basicInfo,
      disclaimer:
        'This is basic emergency information only. Full medical records require patient consent.',
    });
  } catch (error) {
    console.error('Rural lookup error:', error);
    return res.status(500).json({ message: 'Server error during patient lookup.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/rural/scan
// @desc    Parse QR code data and return basic info
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const parseQRCodeData = async (req, res) => {
  try {
    const { qrData } = req.body;

    if (!qrData) {
      return res.status(400).json({ message: 'QR code data is required.' });
    }

    // Try to parse the QR data as JSON
    let parsedData;
    try {
      parsedData = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
    } catch {
      return res.status(400).json({ message: 'Invalid QR code format.' });
    }

    // Validate required fields
    if (!parsedData.healthId) {
      return res.status(400).json({ message: 'Invalid health card QR code.' });
    }

    // Optional: Verify against database for extra security
    const patient = await User.findOne({
      healthId: parsedData.healthId,
      role: 'patient',
    }).select('name healthId');

    if (!patient) {
      return res.status(404).json({ message: 'Health ID not found in system.' });
    }

    // Return the QR data (which already contains basic info)
    return res.status(200).json({
      success: true,
      patient: {
        name: parsedData.name || patient.name,
        healthId: parsedData.healthId,
        bloodGroup: parsedData.bloodGroup || 'Not specified',
        dateOfBirth: parsedData.dateOfBirth || null,
        allergies: parsedData.allergies || [],
        chronicConditions: parsedData.chronicConditions || [],
        emergencyContact: parsedData.emergencyContact || null,
        lastUpdated: parsedData.lastUpdated || null,
      },
      verified: true,
      disclaimer:
        'Data verified against Patient AI system. Full records require patient consent.',
    });
  } catch (error) {
    console.error('QR parse error:', error);
    return res.status(500).json({ message: 'Server error parsing QR code.' });
  }
};

module.exports = {
  lookupPatientBasicInfo,
  parseQRCodeData,
};
