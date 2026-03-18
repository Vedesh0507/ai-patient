const mongoose = require('mongoose');

// ─── Sub-schema: Individual Lab Value ─────────────────────────────────────────
const labValueSchema = new mongoose.Schema(
  {
    parameter: { type: String, required: true, trim: true }, // e.g. "Hemoglobin"
    value: { type: Number, required: true },
    unit: { type: String, trim: true },                       // e.g. "g/dL"
    normalMin: { type: Number },
    normalMax: { type: Number },
    status: {
      type: String,
      enum: ['normal', 'low', 'high', 'critical'],
      default: 'normal',
    },
  },
  { _id: false }
);

// ─── Sub-schema: AI Analysis Result ──────────────────────────────────────────
const aiAnalysisSchema = new mongoose.Schema(
  {
    summary: { type: String },           // Brief human-readable summary
    abnormalities: [{ type: String }],    // List of detected abnormalities
    healthRiskScore: { type: Number, min: 0, max: 100 }, // 0-100 risk score
    riskLevel: {
      type: String,
      enum: ['low', 'moderate', 'high', 'critical'],
    },
    predictions: {
      diabetes: { type: String },       // e.g. "Low Risk", "Moderate Risk"
      anemia: { type: String },
      hypertension: { type: String },
      kidneyDisease: { type: String },
      thyroid: { type: String },
    },
    dietRecommendations: [{ type: String }],
    hydrationAdvice: { type: String },
    lifestyleSuggestions: [{ type: String }],
    urgentAlerts: [{ type: String }],   // Items requiring immediate attention
    analyzedAt: { type: Date, default: Date.now },
    model: { type: String, default: 'claude' },
  },
  { _id: false }
);

// ─── Main Lab Report Schema ───────────────────────────────────────────────────
const labReportSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required'],
      index: true,
    },
    labTechId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Lab Technician ID is required'],
    },
    reportType: {
      type: String,
      required: [true, 'Report type is required'],
      trim: true,
      enum: [
        'Blood Test',
        'Urine Test',
        'Lipid Panel',
        'Thyroid Test',
        'Liver Function',
        'Kidney Function',
        'Complete Blood Count (CBC)',
        'Blood Sugar Test',
        'Lipid Profile',
        'Liver Function Test (LFT)',
        'Kidney Function Test (KFT)',
        'Thyroid Function Test',
        'Urine Analysis',
        'HbA1c',
        'Blood Pressure Record',
        'Other',
      ],
    },
    // Structured individual parameter values
    values: [labValueSchema],
    collectionDate: {
      type: Date,
      default: Date.now,
    },
    labName: {
      type: String,
      trim: true,
    },
    // Optional uploaded PDF URL (e.g. from cloud storage)
    pdfUrl: {
      type: String,
      trim: true,
    },
    // AI-generated analysis
    aiAnalysis: aiAnalysisSchema,
    // Whether analysis has been completed
    analysisStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    // Consent tracking
    sharedWithDoctor: [
      {
        doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        sharedAt: { type: Date, default: Date.now },
      },
    ],
    sharedWithInsurance: {
      type: Boolean,
      default: false,
    },
    // Insurance fraud check result
    fraudCheck: {
      status: {
        type: String,
        enum: ['not_checked', 'authentic', 'suspicious', 'flagged'],
        default: 'not_checked',
      },
      confidence: { type: Number },
      reason: { type: String },
      checkedAt: { type: Date },
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    // SMS alert sent for abnormal values
    smsAlertSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const LabReport = mongoose.model('LabReport', labReportSchema);
module.exports = LabReport;
