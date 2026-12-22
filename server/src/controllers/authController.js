import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Otp } from '../models/Otp.js';
import { Student } from '../models/Student.js';
import { Teacher } from '../models/Teacher.js';
import { sendOtpEmail } from '../services/emailService.js';
import { isValidStudentPhotoUrl, storageService } from '../services/storageService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AUTH_COOKIE_NAME, getCookieOptions, signAuthToken } from '../middleware/auth.js';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const VERIFIED_WINDOW_MS = 20 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export const sendOtp = asyncHandler(async (req, res) => {
  const { email, purpose } = req.body;

  if (purpose === 'signup' || purpose === 'change_email') {
    const existingStudent = await Student.findOne({ email });
    if (existingStudent) {
      throw new AppError('An account with this email already exists.', 409);
    }
  } else if (purpose === 'reset_password') {
    const student = await Student.findOne({ email });
    if (!student) {
      throw new AppError('No student account found with this email.', 404);
    }
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = await bcrypt.hash(otp, 10);

  await Otp.deleteMany({ email, purpose });

  await Otp.create({
    email,
    otpHash,
    purpose,
    attempts: 0,
    verified: false,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
  });

  await sendOtpEmail({ to: email, otp, purpose });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Verification code sent to your email.',
    data: {
      email,
      expiresInSeconds: OTP_EXPIRY_MS / 1000,
    },
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp, purpose } = req.body;

  const otpDoc = await Otp.findOne({ email, purpose }).sort({ createdAt: -1 });
  if (!otpDoc || otpDoc.expiresAt < new Date()) {
    throw new AppError('Verification code has expired or was not found. Please request a new one.', 400);
  }

  if (otpDoc.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError('Maximum verification attempts exceeded. Please request a new code.', 429);
  }

  const isMatch = await bcrypt.compare(otp, otpDoc.otpHash);
  if (!isMatch) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - otpDoc.attempts);
    throw new AppError(
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Maximum verification attempts exceeded. Please request a new code.',
      400
    );
  }

  otpDoc.verified = true;
  // Extend TTL briefly so user can finish typing password and submit registration
  otpDoc.expiresAt = new Date(Date.now() + VERIFIED_WINDOW_MS);
  await otpDoc.save();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Email verified successfully.',
    data: {
      email,
      verified: true,
    },
  });
});

export const uploadSignupPhoto = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a profile photo (JPG, PNG, or WEBP, max 2MB).', 400);
  }
  const saved = await storageService.upload(req.file, 'profile');
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Profile photo uploaded.',
    data: {
      url: saved.url,
      secureUrl: saved.secureUrl,
      publicId: saved.publicId,
      resourceType: saved.resourceType,
      bytes: saved.bytes,
      format: saved.format,
      width: saved.width,
      height: saved.height,
    },
  });
});

export const registerStudent = asyncHandler(async (req, res) => {
  const {
    name,
    class: studentClass,
    dob,
    gender,
    schoolName,
    fatherName,
    motherName,
    address,
    mobile,
    altMobile,
    email,
    password,
    photo,
  } = req.body;

  if (!photo?.url || !photo?.publicId) {
    throw new AppError('Profile photo is required for registration.', 400);
  }

  if (!isValidStudentPhotoUrl(photo.url)) {
    throw new AppError('Invalid profile photo URL. Please upload your photo again.', 400);
  }

  const existingStudent = await Student.findOne({ email });
  if (existingStudent) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const verifiedOtp = await Otp.findOne({
    email,
    purpose: 'signup',
    verified: true,
    expiresAt: { $gt: new Date() },
  });

  if (!verifiedOtp) {
    throw new AppError('Please verify your email address with OTP before submitting.', 400);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const student = await Student.create({
    name,
    class: studentClass,
    dob: new Date(dob),
    gender,
    schoolName,
    fatherName,
    motherName: motherName || '',
    address,
    mobile,
    altMobile: altMobile || '',
    email,
    emailVerified: true,
    passwordHash,
    status: 'pending',
    profilePhotoUrl: photo.url,
    photo: { url: photo.url, publicId: photo.publicId },
  });

  await Otp.deleteMany({ email, purpose: 'signup' });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Details sent successfully! Please wait for teacher approval.',
    data: { student },
  });
});

export const loginStudent = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const student = await Student.findOne({ email }).select('+passwordHash +tokenVersion');
  if (!student) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isValid = await bcrypt.compare(password, student.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (student.status === 'pending') {
    return res.status(403).json({
      success: false,
      message: 'Your registration is awaiting teacher approval.',
      data: { status: 'pending', name: student.name },
    });
  }

  if (student.status === 'rejected') {
    return res.status(403).json({
      success: false,
      message: 'Your registration request was rejected. Please contact the teacher.',
      data: { status: 'rejected', name: student.name },
    });
  }

  const token = signAuthToken({
    id: student._id.toString(),
    role: 'student',
    tokenVersion: student.tokenVersion || 0,
  });
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());

  const safeStudent = student.toJSON();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Welcome back to Sahitya Bhavan!',
    data: {
      role: 'student',
      user: safeStudent,
    },
  });
});

export const resetStudentPassword = asyncHandler(async (req, res) => {
  const { email, newPassword } = req.body;

  const student = await Student.findOne({ email }).select('+passwordHash +tokenVersion');
  if (!student) {
    throw new AppError('No student account found with this email.', 404);
  }

  const verifiedOtp = await Otp.findOne({
    email,
    purpose: 'reset_password',
    verified: true,
    expiresAt: { $gt: new Date() },
  });

  if (!verifiedOtp) {
    throw new AppError('Please verify the OTP sent to your email before resetting your password.', 400);
  }

  student.passwordHash = await bcrypt.hash(newPassword, 12);
  await student.save();
  await Otp.deleteMany({ email, purpose: 'reset_password' });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password reset successfully. You can now log in with your new password.',
    data: null,
  });
});

export const loginTeacher = asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  const teacher = await Teacher.findOne({ username }).select('+passwordHash');
  if (!teacher) {
    throw new AppError('Invalid username or password.', 401);
  }

  const isValid = await bcrypt.compare(password, teacher.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid username or password.', 401);
  }

  const token = signAuthToken({ id: teacher._id.toString(), role: 'teacher' });
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());

  const safeTeacher = teacher.toJSON();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Teacher signed in successfully.',
    data: {
      role: 'teacher',
      user: safeTeacher,
    },
  });
});

export const logout = asyncHandler(async (_req, res) => {
  const cookieOpts = getCookieOptions();
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: cookieOpts.httpOnly,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
    path: cookieOpts.path,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged out successfully.',
    data: null,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Session active.',
    data: {
      role: req.role,
      user: req.user,
    },
  });
});
