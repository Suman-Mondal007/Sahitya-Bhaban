import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  GlassCard,
  Input,
  Modal,
  Navbar,
  OtpInput,
  Select,
  SuccessTick,
  Textarea,
} from '../components/ui';
import { api, getErrorMessage } from '../services/api';
import { uploadWithProgress } from '../services/uploadService';
import ProfilePhotoPicker from '../components/common/ProfilePhotoPicker';

const indianMobileRegex = /^[6-9]\d{9}$/;

const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    class: z
      .string()
      .min(1, 'Please select your class.')
      .refine((v) => Number(v) >= 1 && Number(v) <= 12, 'Select Class 1 to 12.'),
    dob: z
      .string()
      .min(1, 'Date of birth is required.')
      .refine((val) => {
        const d = new Date(val);
        return !Number.isNaN(d.getTime()) && d < new Date() && d.getFullYear() >= 1995;
      }, 'Please enter a valid date of birth.'),
    gender: z.enum(['Male', 'Female', 'Other'], {
      errorMap: () => ({ message: 'Please select gender.' }),
    }),
    schoolName: z.string().trim().min(2, 'School name is required.').max(150),
    fatherName: z.string().trim().min(2, "Father's name is required.").max(100),
    motherName: z.string().trim().max(100).optional().default(''),
    address: z.string().trim().min(5, 'Complete address is required.').max(400),
    mobile: z
      .string()
      .trim()
      .regex(indianMobileRegex, 'Enter a valid 10-digit Indian mobile number.'),
    altMobile: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine(
        (val) => val === '' || indianMobileRegex.test(val),
        'Enter a valid 10-digit Indian mobile number.'
      ),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include at least one letter.')
      .regex(/\d/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

const STEPS = [
  { id: 1, title: 'Personal', short: 'Personal', fields: ['name', 'class', 'dob', 'gender', 'schoolName'] },
  {
    id: 2,
    title: 'Family & Contact',
    short: 'Family',
    fields: ['fatherName', 'motherName', 'address', 'mobile', 'altMobile'],
  },
  { id: 3, title: 'Account & OTP', short: 'Account', fields: ['email', 'password', 'confirmPassword'] },
];

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: String(idx + 1),
  label: `Class ${idx + 1}`,
}));

const GENDER_OPTIONS = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' },
];

function evaluatePasswordStrength(password = '') {
  if (!password) return { score: 0, label: '', color: 'bg-slate-200', textColor: 'text-slate-400' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;

  const levels = [
    { label: 'Very Weak', color: 'bg-rose-500', textColor: 'text-rose-600' },
    { label: 'Weak', color: 'bg-amber-500', textColor: 'text-amber-600' },
    { label: 'Fair', color: 'bg-sky-500', textColor: 'text-sky-600' },
    { label: 'Good', color: 'bg-blue-600', textColor: 'text-blue-600' },
    { label: 'Strong', color: 'bg-emerald-500', textColor: 'text-emerald-600' },
  ];
  return { score, ...levels[score] };
}

export default function StudentSignupPage() {
  const [step, setStep] = useState(1);
  const [otpSent, setOtpSent] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpError, setOtpError] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [successOpen, setSuccessOpen] = useState(false);

  // Required profile photo state
  const [signupPhoto, setSignupPhoto] = useState(null); // { url, publicId }
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [photoError, setPhotoError] = useState('');

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      class: '',
      dob: '',
      gender: '',
      schoolName: '',
      fatherName: '',
      motherName: '',
      address: '',
      mobile: '',
      altMobile: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const watchedEmail = watch('email');
  const watchedPassword = watch('password');
  const normalizedEmail = (watchedEmail || '').trim().toLowerCase();
  const isEmailVerified = Boolean(verifiedEmail && verifiedEmail === normalizedEmail);

  const strength = useMemo(() => evaluatePasswordStrength(watchedPassword), [watchedPassword]);

  // Reset OTP verification if user changes email
  useEffect(() => {
    if (verifiedEmail && normalizedEmail !== verifiedEmail) {
      setVerifiedEmail('');
      setOtpSent(false);
      setOtpValue('');
      setOtpError('');
    }
  }, [normalizedEmail, verifiedEmail]);

  // Resend & expiry countdowns
  useEffect(() => {
    if (resendSeconds <= 0 && expirySeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((s) => (s > 0 ? s - 1 : 0));
      setExpirySeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds, expirySeconds]);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleNextStep = async () => {
    if (step === 1 && !signupPhoto?.url) {
      setPhotoError('Profile photo is required.');
      toast.error('Please upload your profile photo to continue.');
      return;
    }
    const currentStepConfig = STEPS.find((s) => s.id === step);
    const valid = await trigger(currentStepConfig.fields);
    if (valid) {
      setStep((prev) => Math.min(3, prev + 1));
    }
  };

  const handleUploadSignupPhoto = async (file) => {
    setPhotoUploading(true);
    setPhotoProgress(0);
    setPhotoError('');
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await uploadWithProgress('/auth/signup-photo', fd, {
        onProgress: setPhotoProgress,
      });
      const data = res.data?.data;
      setSignupPhoto({ url: data.url, publicId: data.publicId });
      toast.success('Profile photo uploaded!');
    } catch (error) {
      setPhotoError(getErrorMessage(error, 'Photo upload failed.'));
      toast.error(getErrorMessage(error, 'Photo upload failed.'));
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSendOtp = async () => {
    const emailValid = await trigger('email');
    if (!emailValid) return;

    setSendingOtp(true);
    setOtpError('');
    try {
      await api.post('/auth/send-otp', { email: normalizedEmail, purpose: 'signup' });
      setOtpSent(true);
      setOtpValue('');
      setResendSeconds(30);
      setExpirySeconds(300);
      toast.success('6-digit OTP sent to your email!');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send verification email.'));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpValue.length !== 6) {
      setOtpError('Please enter all 6 digits.');
      return;
    }

    setVerifyingOtp(true);
    setOtpError('');
    try {
      await api.post('/auth/verify-otp', {
        email: normalizedEmail,
        otp: otpValue,
        purpose: 'signup',
      });
      setVerifiedEmail(normalizedEmail);
      setOtpSent(false);
      toast.success('Email verified successfully!');
    } catch (error) {
      const msg = getErrorMessage(error, 'Invalid or expired OTP.');
      setOtpError(msg);
      toast.error(msg);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const onSubmit = async (values) => {
    if (!signupPhoto?.url || !signupPhoto?.publicId) {
      setPhotoError('Profile photo is required.');
      setStep(1);
      toast.error('Please upload your profile photo.');
      return;
    }
    if (!isEmailVerified) {
      toast.error('Please verify your email address with OTP before submitting.');
      return;
    }

    try {
      await api.post('/auth/student/register', {
        ...values,
        class: Number(values.class),
        email: normalizedEmail,
        photo: signupPhoto,
      });
      setSuccessOpen(true);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to submit registration.'));
    }
  };

  const maxDob = new Date().toISOString().split('T')[0];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        rightActions={
          <Link to="/">
            <Button variant="ghost" icon={ArrowLeft} size="sm">
              Back to Home
            </Button>
          </Link>
        }
      />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 text-center">
          <Badge variant="primary" icon={GraduationCap} className="mb-3">
            Student Admission Form
          </Badge>
          <h1 className="font-serif text-2xl font-bold text-slate-800 sm:text-4xl">
            Join Sahitya Bhavan
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Complete the 3 quick steps below. Your details will be reviewed by the teacher.
          </p>
        </div>

        {/* Multi-step Progress Indicator */}
        <div className="mb-6" aria-label="Registration steps">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {STEPS.map((item) => {
              const isCompleted = step > item.id;
              const isCurrent = step === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition-all ${
                    isCurrent
                      ? 'border-blue-400 bg-white/85 shadow-sm'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-white/60 bg-white/45 opacity-75'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isCompleted
                        ? 'bg-emerald-500 text-white'
                        : isCurrent
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : item.id}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Step {item.id}
                    </p>
                    <p className="truncate text-xs font-bold text-slate-800 sm:text-sm">
                      <span className="sm:hidden">{item.short}</span>
                      <span className="hidden sm:inline">{item.title}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <GlassCard strong rounded="3xl" padding="p-5 sm:p-8">
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  {/* Required Profile Photo */}
                  <div className="flex flex-col items-center rounded-2xl border border-blue-100 bg-blue-50/50 py-4 px-3">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-blue-700">
                      Profile Photo <span className="text-rose-500">*</span>
                    </p>
                    <ProfilePhotoPicker
                      name={watch('name') || 'Student'}
                      photoUrl={signupPhoto?.url || ''}
                      onUploadFile={handleUploadSignupPhoto}
                      uploading={photoUploading}
                      progress={photoProgress}
                      error={photoError}
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500 text-center">
                      Tap the camera badge to take a photo or choose from gallery (max 2MB).
                    </p>
                  </div>

                  <Input
                    label="Student Full Name"
                    icon={User}
                    placeholder="e.g., Aarav Sharma"
                    required
                    error={errors.name?.message}
                    {...register('name')}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="Class"
                      icon={GraduationCap}
                      placeholder="Select Class (1–12)"
                      options={CLASS_OPTIONS}
                      required
                      error={errors.class?.message}
                      {...register('class')}
                    />
                    <Select
                      label="Gender"
                      placeholder="Select gender"
                      options={GENDER_OPTIONS}
                      required
                      error={errors.gender?.message}
                      {...register('gender')}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Date of Birth"
                      type="date"
                      icon={Calendar}
                      max={maxDob}
                      required
                      error={errors.dob?.message}
                      {...register('dob')}
                    />
                    <Input
                      label="School Name"
                      icon={Building2}
                      placeholder="e.g., Delhi Public School"
                      required
                      error={errors.schoolName?.message}
                      {...register('schoolName')}
                    />
                  </div>

                  <div className="pt-3 flex justify-end">
                    <Button
                      type="button"
                      size="lg"
                      disabled={photoUploading}
                      onClick={handleNextStep}
                      icon={ArrowRight}
                      iconPosition="right"
                      className="w-full sm:w-auto"
                    >
                      Continue to Family &amp; Contact
                    </Button>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Father's Name"
                      icon={Users}
                      placeholder="e.g., Rajesh Sharma"
                      required
                      error={errors.fatherName?.message}
                      {...register('fatherName')}
                    />
                    <Input
                      label="Mother's Name"
                      icon={Users}
                      placeholder="Optional"
                      error={errors.motherName?.message}
                      {...register('motherName')}
                    />
                  </div>

                  <Textarea
                    label="Residential Address"
                    placeholder="House/Flat no., Street, Locality, City, PIN"
                    required
                    rows={3}
                    error={errors.address?.message}
                    {...register('address')}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Mobile Number"
                      type="tel"
                      inputMode="numeric"
                      icon={Phone}
                      placeholder="10-digit mobile (e.g., 9876543210)"
                      maxLength={10}
                      required
                      error={errors.mobile?.message}
                      {...register('mobile')}
                    />
                    <Input
                      label="Guardian Alternate Mobile"
                      type="tel"
                      inputMode="numeric"
                      icon={Phone}
                      placeholder="Optional 10-digit number"
                      maxLength={10}
                      error={errors.altMobile?.message}
                      {...register('altMobile')}
                    />
                  </div>

                  <div className="pt-3 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <Button
                      type="button"
                      variant="secondary"
                      icon={ArrowLeft}
                      onClick={() => setStep(1)}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      onClick={handleNextStep}
                      icon={ArrowRight}
                      iconPosition="right"
                    >
                      Continue to Account
                    </Button>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, x: -16 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  {/* Email + Verify Button */}
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
                      <Input
                        label="Email Address"
                        type="email"
                        icon={Mail}
                        placeholder="student@example.com"
                        required
                        disabled={isEmailVerified}
                        error={errors.email?.message}
                        {...register('email')}
                      />
                      {isEmailVerified ? (
                        <div className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Verified
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          loading={sendingOtp}
                          disabled={resendSeconds > 0}
                          onClick={handleSendOtp}
                          className="shrink-0"
                        >
                          {otpSent
                            ? resendSeconds > 0
                              ? `Resend (${resendSeconds}s)`
                              : 'Resend OTP'
                            : 'Verify Email'}
                        </Button>
                      )}
                    </div>

                    {isEmailVerified && (
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Verified for {verifiedEmail}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifiedEmail('');
                            setOtpSent(false);
                            setOtpValue('');
                          }}
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Change email
                        </button>
                      </div>
                    )}

                    {/* OTP Box */}
                    {otpSent && !isEmailVerified && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl border border-blue-200/80 bg-blue-50/60 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-blue-800 sm:text-sm">
                            Enter 6-digit OTP sent to {normalizedEmail}
                          </p>
                          <span className="text-xs font-semibold text-slate-500">
                            {expirySeconds > 0 ? `Expires ${formatTimer(expirySeconds)}` : 'Expired'}
                          </span>
                        </div>
                        <OtpInput
                          value={otpValue}
                          onChange={(val) => {
                            setOtpValue(val);
                            if (otpError) setOtpError('');
                          }}
                          disabled={verifyingOtp}
                          error={otpError}
                        />
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            loading={verifyingOtp}
                            disabled={otpValue.length !== 6}
                            onClick={handleVerifyOtp}
                            icon={ShieldCheck}
                          >
                            Confirm OTP
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Password + Strength Meter */}
                  <div className="space-y-3">
                    <Input
                      label="Create Password"
                      type="password"
                      icon={Lock}
                      placeholder="At least 8 characters (letters + numbers)"
                      required
                      error={errors.password?.message}
                      {...register('password')}
                    />

                    {watchedPassword && (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((level) => (
                            <div
                              key={level}
                              className={`h-1.5 rounded-full transition-colors ${
                                strength.score >= level ? strength.color : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <p className={`text-xs font-semibold ${strength.textColor}`}>
                          Password strength: {strength.label}
                        </p>
                      </div>
                    )}

                    <Input
                      label="Confirm Password"
                      type="password"
                      icon={Lock}
                      placeholder="Re-enter your password"
                      required
                      error={errors.confirmPassword?.message}
                      {...register('confirmPassword')}
                    />
                  </div>

                  {!isEmailVerified && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                      Please click <strong>Verify Email</strong> and confirm your 6-digit OTP to
                      enable final submission.
                    </p>
                  )}

                  <div className="pt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <Button
                      type="button"
                      variant="secondary"
                      icon={ArrowLeft}
                      onClick={() => setStep(2)}
                    >
                      Previous
                    </Button>
                    <Button
                      type="submit"
                      size="lg"
                      loading={isSubmitting}
                      disabled={!isEmailVerified || photoUploading}
                    >
                      Submit Application
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </GlassCard>

        <p className="mt-5 text-center text-sm text-slate-600">
          Already approved?{' '}
          <Link to="/" className="font-bold text-blue-600 hover:underline">
            Return home to sign in
          </Link>
        </p>
      </main>

      {/* Animated Success Popup */}
      <Modal
        isOpen={successOpen}
        onClose={() => navigate('/')}
        showClose={false}
        closeOnBackdrop={false}
        size="sm"
      >
        <div className="py-3 text-center space-y-5">
          <SuccessTick />
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-bold text-slate-800">
              Application Submitted!
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Details sent successfully! Please wait for teacher approval.
            </p>
          </div>
          <Button fullWidth size="lg" onClick={() => navigate('/')}>
            Back to Home
          </Button>
        </div>
      </Modal>
    </div>
  );
}
