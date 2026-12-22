import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Student } from '../models/Student.js';
import { Teacher } from '../models/Teacher.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const AUTH_COOKIE_NAME = 'sb_token';

export function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function signAuthToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export const protectAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Session expired or invalid. Please log in again.', 401);
  }

  if (!decoded?.id || !decoded?.role) {
    throw new AppError('Invalid authentication token.', 401);
  }

  if (decoded.role === 'teacher') {
    const teacher = await Teacher.findById(decoded.id);
    if (!teacher) {
      throw new AppError('Teacher account not found.', 401);
    }
    req.user = teacher;
    req.role = 'teacher';
    return next();
  }

  if (decoded.role === 'student') {
    const student = await Student.findById(decoded.id).select('+tokenVersion');
    if (!student) {
      throw new AppError('Student account not found.', 401);
    }
    if (
      typeof decoded.tokenVersion === 'number' &&
      decoded.tokenVersion !== (student.tokenVersion || 0)
    ) {
      throw new AppError('Session invalidated due to password change. Please log in again.', 401);
    }
    req.user = student;
    req.role = 'student';
    return next();
  }

  throw new AppError('Invalid account role.', 401);
});

export function protectTeacher(req, _res, next) {
  if (req.role !== 'teacher') {
    return next(new AppError('Access denied. Teacher authorization required.', 403));
  }
  return next();
}

export function protectStudent(req, _res, next) {
  if (req.role !== 'student') {
    return next(new AppError('Access denied. Student authorization required.', 403));
  }
  if (req.user?.status !== 'approved') {
    return next(new AppError('Your account is not approved yet.', 403));
  }
  return next();
}
