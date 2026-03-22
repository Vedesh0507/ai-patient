const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ─── Health ID Generator ──────────────────────────────────────────────────────
// Format: SCET-2026-XXXXX  (5 random alphanumeric characters)
function generateHealthId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SCET-2026-${suffix}`;
}

// ─── Schema ───────────────────────────────────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must not exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // Never return password in queries by default
    },
    phone: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'],
    },
    role: {
      type: String,
      enum: {
        values: ['patient', 'doctor', 'labtech', 'insurance'],
        message: 'Role must be one of: patient, doctor, labtech, insurance',
      },
      required: [true, 'Role is required'],
    },
    // Only populated for patients
    healthId: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values (non-patients won't have this)
    },
    // OTP fields for email verification
    otp: {
      type: String,
      select: false,
    },
    otpExpiry: {
      type: Date,
      select: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    // Doctor-specific fields
    specialization: {
      type: String,
      trim: true,
    },
    licenseNumber: {
      type: String,
      trim: true,
    },
    // Lab tech / insurance provider organisation
    organisation: {
      type: String,
      trim: true,
    },
    // ─── Patient Health Card Fields (for Rural Healthcare Mode) ────────────────
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''],
      default: '',
    },
    dateOfBirth: {
      type: Date,
    },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relation: { type: String, trim: true },
    },
    allergies: [{
      type: String,
      trim: true,
    }],
    chronicConditions: [{
      type: String,
      trim: true,
    }],
    healthCardLastUpdated: {
      type: Date,
    },
    // ─── SMS Notification Preferences ──────────────────────────────────────────
    smsPreferences: {
      smsEnabled: { type: Boolean, default: true },
      phoneVerified: { type: Boolean, default: false },
      criticalAlerts: { type: Boolean, default: true },
      reportUpload: { type: Boolean, default: true },
      followUpReminders: { type: Boolean, default: true },
      insuranceUpdates: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true, // Adds createdAt + updatedAt automatically
  }
);

// ─── Pre-save Hooks ───────────────────────────────────────────────────────────
// Auto-generate healthId for patients before first save
userSchema.pre('save', async function (next) {
  // Assign healthId only to patients and only once
  if (this.role === 'patient' && !this.healthId) {
    let unique = false;
    let attempts = 0;
    while (!unique && attempts < 10) {
      const candidate = generateHealthId();
      const existing = await mongoose.models.User.findOne({ healthId: candidate });
      if (!existing) {
        this.healthId = candidate;
        unique = true;
      }
      attempts++;
    }
    if (!unique) {
      return next(new Error('Failed to generate a unique Health ID. Please try again.'));
    }
  }

  // Hash password only when it has been modified
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ─── Instance Methods ─────────────────────────────────────────────────────────
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// ─── Model ────────────────────────────────────────────────────────────────────
const User = mongoose.model('User', userSchema);
module.exports = User;
