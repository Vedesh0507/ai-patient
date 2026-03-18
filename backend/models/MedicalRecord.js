const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema(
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
    diagnosis: {
      type: String,
      required: [true, 'Diagnosis is required'],
      trim: true,
      maxlength: [1000, 'Diagnosis must not exceed 1000 characters'],
    },
    prescription: [
      {
        medicineName: { type: String, trim: true, required: true },
        dosage: { type: String, trim: true },
        frequency: { type: String, trim: true }, // e.g. "Twice daily"
        duration: { type: String, trim: true },  // e.g. "7 days"
        instructions: { type: String, trim: true },
      },
    ],
    date: {
      type: Date,
      required: [true, 'Record date is required'],
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes must not exceed 2000 characters'],
    },
    // Whether patient has consented to share this record with insurance
    sharedWithInsurance: {
      type: Boolean,
      default: false,
    },
    // Follow-up date if any
    followUpDate: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const MedicalRecord = mongoose.model('MedicalRecord', medicalRecordSchema);
module.exports = MedicalRecord;
