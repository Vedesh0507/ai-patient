const mongoose = require('mongoose');

// ─── Doctor Access Schema ─────────────────────────────────────────────────────
// Tracks which doctors have been granted access to a patient's medical records.
// A doctor requests access; the patient approves or rejects it.
const doctorAccessSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required'],
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Doctor ID is required'],
    },
    // Current access status
    status: {
      type: String,
      enum: ['pending', 'approved', 'revoked', 'rejected'],
      default: 'pending',
    },
    // Optional message from the doctor when requesting access
    requestMessage: {
      type: String,
      trim: true,
      maxlength: [500, 'Request message cannot exceed 500 characters'],
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    grantedAt: {
      type: Date,
    },
    revokedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

// Prevent duplicate pending/approved entries for the same patient-doctor pair
doctorAccessSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

module.exports = mongoose.model('DoctorAccess', doctorAccessSchema);
