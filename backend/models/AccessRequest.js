const mongoose = require('mongoose');

const accessRequestSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorName: { type: String, required: true, trim: true },
    hospital: { type: String, trim: true, default: 'Independent Practice' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    requestedAt: { type: Date, default: Date.now },
    respondedAt: { type: Date },
  },
  { timestamps: true }
);

accessRequestSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

module.exports = mongoose.model('AccessRequest', accessRequestSchema);
