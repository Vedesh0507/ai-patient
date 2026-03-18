const mongoose = require('mongoose');

const insuranceNotificationSchema = new mongoose.Schema(
  {
    insuranceProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null,
    },
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabReport',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'claim-submitted',
        'report-shared',
        'fraud-flagged',
        'claim-updated',
        'access-granted',
        'access-revoked',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false },
    // Dedup key to avoid duplicate notifications for the same event
    eventKey: { type: String, unique: true, sparse: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InsuranceNotification', insuranceNotificationSchema);
