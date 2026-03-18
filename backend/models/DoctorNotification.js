const mongoose = require('mongoose');

const doctorNotificationSchema = new mongoose.Schema(
  {
    doctorId: {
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
    type: {
      type: String,
      enum: ['access-approved', 'access-revoked', 'new-report', 'critical-alert', 'new-prescription'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    eventKey: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

doctorNotificationSchema.index({ doctorId: 1, eventKey: 1 }, { unique: true });

doctorNotificationSchema.index({ doctorId: 1, createdAt: -1 });

module.exports = mongoose.model('DoctorNotification', doctorNotificationSchema);
