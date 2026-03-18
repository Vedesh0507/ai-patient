const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required'],
      index: true,
    },
    insuranceProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Insurance provider ID is required'],
      index: true,
    },
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabReport',
      default: null,
    },
    claimType: {
      type: String,
      required: [true, 'Claim type is required'],
      enum: [
        'Hospitalization',
        'Outpatient',
        'Diagnostic',
        'Medication',
        'Surgery',
        'Emergency',
        'Preventive Care',
        'Other',
      ],
      default: 'Diagnostic',
    },
    amount: {
      type: Number,
      required: [true, 'Claim amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    currency: {
      type: String,
      default: 'INR',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'under_review'],
      default: 'pending',
      index: true,
    },
    // AI fraud verification score (0 = clean, 100 = highly suspicious)
    aiVerificationScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    aiVerificationStatus: {
      type: String,
      enum: ['not_verified', 'clean', 'suspicious', 'fraud'],
      default: 'not_verified',
    },
    fraudFlags: {
      type: [String],
      default: [],
    },
    // Insurance provider notes
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes cannot exceed 2000 characters'],
    },
    // Provider who approved/rejected
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    // Who submitted: patient or insurance provider
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Claim', claimSchema);
