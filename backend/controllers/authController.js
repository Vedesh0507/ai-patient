const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const { sendOTPSMS } = require('../utils/smsService');

// ─── Helper: Generate JWT ─────────────────────────────────────────────────────
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// ─── Helper: Generate 6-digit OTP ────────────────────────────────────────────
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// ─── Helper: Send OTP Email ───────────────────────────────────────────────────
const sendOTPEmail = async (email, name, otp) => {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, // TLS
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  const mailOptions = {
    from: `"Patient AI Health System" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Your OTP for Email Verification — Patient AI',
    html: `
      <div style="font-family: Arial, sans-serif; background-color: #0f172a; color: #ffffff; padding: 32px; border-radius: 12px; max-width: 480px; margin: auto;">
        <h2 style="color: #06b6d4; margin-bottom: 4px;">Patient AI Medical Identity System</h2>
        <p style="color: #94a3b8; margin-top: 0;">Secure Healthcare Platform</p>
        <hr style="border-color: #1e293b; margin: 24px 0;" />
        <p>Hello <strong>${name}</strong>,</p>
        <p>Your One-Time Password (OTP) for email verification is:</p>
        <div style="background: #1e293b; border: 2px solid #06b6d4; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0;">
          <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #06b6d4;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px;">This OTP is valid for <strong style="color: #fff;">10 minutes</strong>. Do not share it with anyone.</p>
        <hr style="border-color: #1e293b; margin: 24px 0;" />
        <p style="color: #475569; font-size: 12px;">If you did not request this, please ignore this email.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

// ─── Helper: Format user for response ────────────────────────────────────────
const formatUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  healthId: user.healthId || null,
  specialization: user.specialization || null,
  licenseNumber: user.licenseNumber || null,
  organisation: user.organisation || null,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/auth/register
// @desc    Register a new user (any role)
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const register = async (req, res) => {
  // Validate incoming request
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
  }

  const { name, email, password, phone, role, specialization, licenseNumber, organisation } = req.body;

  try {
    // Check for existing user
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Build user object
    const userData = { name, email, password, phone, role };
    if (role === 'doctor') {
      userData.specialization = specialization;
      userData.licenseNumber = licenseNumber;
    }
    if (role === 'labtech' || role === 'insurance') {
      userData.organisation = organisation;
    }

    // Generate and attach OTP (valid for 10 minutes)
    const otpCode = generateOTP();
    userData.otp = otpCode;
    userData.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    const user = await User.create(userData);

    // Send OTP email (non-blocking — don't fail registration if email fails)
    try {
      await sendOTPEmail(user.email, user.name, otpCode);
    } catch (emailError) {
      console.error('OTP email send failed:', emailError.message);
      // Continue — user registered but OTP email failed
    }

    // Also send OTP via SMS as backup if phone is provided
    if (phone) {
      sendOTPSMS(phone, otpCode).catch((err) => {
        console.error('OTP SMS send failed:', err);
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(201).json({
      message: 'Registration successful. Please verify your email with the OTP sent.',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Register error:', error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyValue)[0];
      return res.status(409).json({ message: `${field} already in use.` });
    }
    return res.status(500).json({ message: 'Server error during registration.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/auth/verify-otp
// @desc    Verify email with OTP
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ message: 'Email and OTP are required.' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+otp +otpExpiry');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Email is already verified.' });
    }

    if (!user.otp) {
      return res.status(400).json({ message: 'No OTP found. Please request a new one.' });
    }

    if (!user.otpExpiry || new Date() > user.otpExpiry) {
      return res.status(400).json({ message: 'OTP has expired. Please request a new one.' });
    }

    if (user.otp !== otp.toString().trim()) {
      return res.status(400).json({ message: 'Invalid OTP. Please try again.' });
    }

    // Mark as verified and clear OTP
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      message: 'Email verified successfully! Welcome to Patient AI.',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    return res.status(500).json({ message: 'Server error during OTP verification.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/auth/resend-otp
// @desc    Resend a fresh OTP to the user's email
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const resendOTP = async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: 'Email is required.' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.isVerified) {
      return res.status(400).json({ message: 'Email is already verified.' });
    }

    const otpCode = generateOTP();
    user.otp = otpCode;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    await sendOTPEmail(user.email, user.name, otpCode);

    // Also send OTP via SMS as backup if phone is available
    if (user.phone) {
      sendOTPSMS(user.phone, otpCode).catch(() => {});
    }

    return res.status(200).json({ message: 'A new OTP has been sent to your email.' });
  } catch (error) {
    console.error('Resend OTP error:', error);
    return res.status(500).json({ message: 'Server error. Could not resend OTP.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   POST /api/auth/login
// @desc    Login user and return JWT
// @access  Public
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
  }

  const { email, password } = req.body;

  try {
    // Retrieve user with password field (normally hidden)
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isVerified) {
      // Re-send OTP and tell frontend to show verify screen
      const otpCode = generateOTP();
      user.otp = otpCode;
      user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
      await user.save({ validateBeforeSave: false });
      try {
        await sendOTPEmail(user.email, user.name, otpCode);
      } catch (_) {}

      // Also send OTP via SMS as backup if phone is available
      if (user.phone) {
        sendOTPSMS(user.phone, otpCode).catch(() => {});
      }

      return res.status(403).json({
        message: 'Email not verified. A new OTP has been sent to your email.',
        requiresVerification: true,
        email: user.email,
      });
    }

    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during login.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   GET /api/auth/profile
// @desc    Get the logged-in user's profile
// @access  Private (requires JWT)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const getProfile = async (req, res) => {
  try {
    // req.user is set by the protect middleware
    const user = await User.findById(req.user._id).select('-password -otp');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.status(200).json({ user: formatUser(user) });
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({ message: 'Server error fetching profile.' });
  }
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// @route   PUT /api/auth/profile
// @desc    Update logged-in user's profile
// @access  Private
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const updateProfile = async (req, res) => {
  const { name, phone, specialization, licenseNumber, organisation } = req.body;

  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (specialization && user.role === 'doctor') user.specialization = specialization;
    if (licenseNumber && user.role === 'doctor') user.licenseNumber = licenseNumber;
    if (organisation && (user.role === 'labtech' || user.role === 'insurance')) {
      user.organisation = organisation;
    }

    await user.save({ validateBeforeSave: true });

    return res.status(200).json({
      message: 'Profile updated successfully.',
      user: formatUser(user),
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Server error updating profile.' });
  }
};

module.exports = { register, login, verifyOTP, resendOTP, getProfile, updateProfile };
