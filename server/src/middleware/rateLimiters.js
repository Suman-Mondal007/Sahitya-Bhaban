import rateLimit from 'express-rate-limit';

function rateLimitHandler(_req, res, _next, options) {
  res.status(options.statusCode).json({
    success: false,
    message: options.message?.message || 'Too many requests. Please try again later.',
    data: null,
  });
}

// Strict rate limit for sending OTPs: max 3 per 10 minutes per IP+email
export const otpSendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${req.ip}:${email}`;
  },
  message: {
    message: 'Too many OTP requests. Please wait 10 minutes before requesting another code.',
  },
  handler: rateLimitHandler,
});

// Rate limit for OTP verification attempts
export const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${req.ip}:${email}`;
  },
  message: {
    message: 'Too many verification attempts. Please try again later.',
  },
  handler: rateLimitHandler,
});

// Strict rate limit for login endpoints
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
  handler: rateLimitHandler,
});

// General API limiter
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many requests from this IP. Please slow down.',
  },
  handler: rateLimitHandler,
});

// Doubt submission limiter: 10 per hour per student/IP
export const doubtSubmitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.user?._id?.toString() || req.ip}`,
  message: {
    message: 'You have reached the hourly limit of 10 doubt submissions. Please try again shortly.',
  },
  handler: rateLimitHandler,
});

// Upload limiter: 30 per hour per student/IP
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.user?._id?.toString() || req.ip}`,
  message: {
    message: 'Too many file uploads. Please wait before uploading again.',
  },
  handler: rateLimitHandler,
});

// Public signup photo limiter: 5 per 10 minutes per IP
export const signupPhotoLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many photo uploads from this IP. Please wait 10 minutes and try again.',
  },
  handler: rateLimitHandler,
});

// Fee proof submission limiter: 5 per hour per student
export const feeProofLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.user?._id?.toString() || req.ip}`,
  message: {
    message: 'Too many payment proof submissions. Please wait an hour and try again.',
  },
  handler: rateLimitHandler,
});

// Student feedback limiter: 3 per day per student
export const feedbackSubmitLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.user?._id?.toString() || req.ip}`,
  message: {
    message: 'You can submit up to 3 feedbacks per day. Please try again tomorrow.',
  },
  handler: rateLimitHandler,
});

// Public testimonials limiter: 60 per minute per IP
export const publicTestimonialsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many requests. Please try again shortly.',
  },
  handler: rateLimitHandler,
});
