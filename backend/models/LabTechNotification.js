const mongoose = require('mongoose');

const labTechNotificationSchema = new mongoose.Schema(
  {
    labTechId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabReport',
      index: true,
    },
    type: {
      type: String,
      enum: ['report-uploaded', 'ai-completed', 'critical-flagged', 'patient-confirmed'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

labTechNotificationSchema.index({ labTechId: 1, createdAt: -1 });

module.exports = mongoose.model('LabTechNotification', labTechNotificationSchema);
