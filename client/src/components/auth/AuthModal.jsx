import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import { Button, Input, Modal, OtpInput } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { api, getErrorMessage } from '../../services/api';
import { teacherProfile } from '../../config/teacherProfile';

const studentLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const teacherLoginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Za-z]/, 'Include at least one letter.')
      .regex(/\d/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export default function AuthModal({ isOpen, onClose, initialView = 'choice' }) {
  const [view, setView] = useState(initialView);
  const [statusInfo, setStatusInfo] = useState({ name: '', message: '' });

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetStep, setResetStep] = useState('email'); // 'email' | 'otp' | 'password'
  const [resetBusy, setResetBusy] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const navigate = useNavigate();
  const { loginStudent, loginTeacher } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const studentForm = useForm({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const teacherForm = useForm({
    resolver: zodResolver(teacherLoginSchema),
    defaultValues: { username: '', password: '' },
  });

  const resetForm = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setStatusInfo({ name: '', message: '' });
      setResetStep('email');
      setResetEmail('');
      setResetOtp('');
      setResendTimer(0);
      studentForm.reset();
      teacherForm.reset();
      resetForm.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialView]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer]);

  const handleStudentSubmit = async (values) => {
    try {
      await loginStudent(values);
      toast.success('Welcome back to Sahitya Bhavan!');
      onClose?.();
      navigate('/student');
    } catch (error) {
      const resp = error?.response?.data;
      const status = resp?.data?.status;
      if (status === 'pending') {
        setStatusInfo({
          name: resp?.data?.name || 'Student',
          message: resp?.message,
        });
        setView('pending');
        return;
      }
      if (status === 'rejected') {
        setStatusInfo({
          name: resp?.data?.name || 'Student',
          message: resp?.message,
        });
        setView('rejected');
        return;
      }
      toast.error(getErrorMessage(error, 'Unable to log in.'));
    }
  };

  const handleTeacherSubmit = async (values) => {
    try {
      await loginTeacher(values);
      toast.success('Signed in to Teacher Portal');
      onClose?.();
      navigate('/teacher');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid teacher credentials.'));
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    const email = resetEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setResetBusy(true);
    try {
      await api.post('/auth/send-otp', { email, purpose: 'reset_password' });
      toast.success('Verification code sent to your email.');
      setResetStep('otp');
      setResendTimer(30);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send reset code.'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyResetOtp = async () => {
    if (resetOtp.length !== 6) {
      toast.error('Please enter the 6-digit verification code.');
      return;
    }
    setResetBusy(true);
    try {
      await api.post('/auth/verify-otp', {
        email: resetEmail.trim().toLowerCase(),
        otp: resetOtp,
        purpose: 'reset_password',
      });
      toast.success('Code verified. Set your new password.');
      setResetStep('password');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid verification code.'));
    } finally {
      setResetBusy(false);
    }
  };

  const handleFinishResetPassword = async (values) => {
    setResetBusy(true);
    try {
      await api.post('/auth/student/reset-password', {
        email: resetEmail.trim().toLowerCase(),
        ...values,
      });
      toast.success('Password reset! Please log in with your new password.');
      setView('student');
      studentForm.setValue('email', resetEmail.trim().toLowerCase());
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not reset password.'));
    } finally {
      setResetBusy(false);
    }
  };

  const titles = {
    choice: {
      title: 'Welcome to Sahitya Bhavan',
      subtitle: 'Choose how you would like to continue.',
    },
    student: {
      title: 'Student Login',
      subtitle: 'Access your approved student portal.',
    },
    teacher: {
      title: 'Teacher Login',
      subtitle: 'Sign in to review requests and manage students.',
    },
    forgot: {
      title: 'Reset Student Password',
      subtitle: 'Verify your registered email to choose a new password.',
    },
    pending: {
      title: 'Awaiting Teacher Approval',
      subtitle: 'Your application has been received.',
    },
    rejected: {
      title: 'Admission Request Status',
      subtitle: 'Please reach out to your teacher for assistance.',
    },
  };

  const currentMeta = titles[view] || titles.choice;

  const slideVariants = prefersReducedMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, x: 16 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -16 },
      };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
      size={view === 'choice' ? 'md' : 'sm'}
    >
      <AnimatePresence mode="wait">
        {view === 'choice' && (
          <motion.div
            key="choice"
            {...slideVariants}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.01 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => setView('student')}
              className="group flex flex-col items-start rounded-2xl border border-blue-100/90 bg-white/75 p-5 text-left shadow-sm transition-all hover:border-blue-400 hover:bg-white hover:shadow-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-sky-500 text-white shadow-md shadow-blue-500/25">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-slate-800 group-hover:text-blue-700">
                Student Login
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Sign in with your email, or register as a new Class 1–12 student.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                Continue as Student
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.01 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              onClick={() => setView('teacher')}
              className="group flex flex-col items-start rounded-2xl border border-indigo-100/90 bg-white/75 p-5 text-left shadow-sm transition-all hover:border-indigo-400 hover:bg-white hover:shadow-glass focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/25">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-slate-800 group-hover:text-indigo-700">
                Teacher Login
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Admit new students, review profiles, and manage class rosters.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                Continue as Teacher
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </motion.button>
          </motion.div>
        )}

        {view === 'student' && (
          <motion.div key="student" {...slideVariants} transition={{ duration: 0.2 }}>
            <button
              type="button"
              onClick={() => setView('choice')}
              className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to role choice
            </button>

            <form
              onSubmit={studentForm.handleSubmit(handleStudentSubmit)}
              className="space-y-4"
              noValidate
            >
              <Input
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="student@example.com"
                autoComplete="email"
                required
                error={studentForm.formState.errors.email?.message}
                {...studentForm.register('email')}
              />

              <Input
                label="Password"
                type="password"
                icon={Lock}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                error={studentForm.formState.errors.password?.message}
                {...studentForm.register('password')}
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setResetStep('email');
                    setView('forgot');
                  }}
                  className="min-h-[36px] text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={studentForm.formState.isSubmitting}
              >
                Sign In as Student
              </Button>
            </form>

            <div className="mt-5 border-t border-slate-200/80 pt-4 text-center">
              <p className="text-sm text-slate-600">
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    navigate('/signup');
                  }}
                  className="font-bold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  Sign up
                </button>
              </p>
            </div>
          </motion.div>
        )}

        {view === 'teacher' && (
          <motion.div key="teacher" {...slideVariants} transition={{ duration: 0.2 }}>
            <button
              type="button"
              onClick={() => setView('choice')}
              className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to role choice
            </button>

            <form
              onSubmit={teacherForm.handleSubmit(handleTeacherSubmit)}
              className="space-y-4"
              noValidate
            >
              <Input
                label="Username"
                type="text"
                icon={User}
                placeholder="teacher"
                autoComplete="username"
                required
                error={teacherForm.formState.errors.username?.message}
                {...teacherForm.register('username')}
              />

              <Input
                label="Password"
                type="password"
                icon={Lock}
                placeholder="Enter teacher password"
                autoComplete="current-password"
                required
                error={teacherForm.formState.errors.password?.message}
                {...teacherForm.register('password')}
              />

              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={teacherForm.formState.isSubmitting}
              >
                Sign In to Teacher Portal
              </Button>
            </form>
          </motion.div>
        )}

        {view === 'forgot' && (
          <motion.div key="forgot" {...slideVariants} transition={{ duration: 0.2 }}>
            <button
              type="button"
              onClick={() => setView('student')}
              className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Student Login
            </button>

            {resetStep === 'email' && (
              <form onSubmit={handleSendResetOtp} className="space-y-4">
                <Input
                  label="Registered Email"
                  type="email"
                  icon={Mail}
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="student@example.com"
                  required
                />
                <Button type="submit" fullWidth loading={resetBusy}>
                  Send Reset Code
                </Button>
              </form>
            )}

            {resetStep === 'otp' && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  Enter the 6-digit code sent to <strong className="text-slate-800">{resetEmail}</strong>.
                </p>
                <OtpInput value={resetOtp} onChange={setResetOtp} disabled={resetBusy} />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Expires in 5 minutes</span>
                  <button
                    type="button"
                    disabled={resendTimer > 0 || resetBusy}
                    onClick={handleSendResetOtp}
                    className="font-semibold text-blue-600 disabled:text-slate-400"
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend code'}
                  </button>
                </div>
                <Button
                  fullWidth
                  loading={resetBusy}
                  disabled={resetOtp.length !== 6}
                  onClick={handleVerifyResetOtp}
                >
                  Verify Code
                </Button>
              </div>
            )}

            {resetStep === 'password' && (
              <form
                onSubmit={resetForm.handleSubmit(handleFinishResetPassword)}
                className="space-y-4"
              >
                <Input
                  label="New Password"
                  type="password"
                  icon={KeyRound}
                  required
                  placeholder="Minimum 8 characters"
                  error={resetForm.formState.errors.newPassword?.message}
                  {...resetForm.register('newPassword')}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  icon={Lock}
                  required
                  placeholder="Re-enter password"
                  error={resetForm.formState.errors.confirmPassword?.message}
                  {...resetForm.register('confirmPassword')}
                />
                <Button type="submit" fullWidth loading={resetBusy}>
                  Reset Password
                </Button>
              </form>
            )}
          </motion.div>
        )}

        {view === 'pending' && (
          <motion.div
            key="pending"
            {...slideVariants}
            transition={{ duration: 0.2 }}
            className="text-center py-2 space-y-4"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <Clock className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">
                Hello, {statusInfo.name}!
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your registration details have been received and are currently{' '}
                <strong className="text-amber-700">awaiting teacher approval</strong>. You will be
                able to enter your Student Portal as soon as the teacher approves your request.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Button variant="primary" fullWidth onClick={onClose}>
                Back to Home
              </Button>
              <Button variant="ghost" fullWidth onClick={() => setView('student')}>
                Try Another Account
              </Button>
            </div>
          </motion.div>
        )}

        {view === 'rejected' && (
          <motion.div
            key="rejected"
            {...slideVariants}
            transition={{ duration: 0.2 }}
            className="text-center py-2 space-y-4"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <XCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Request Not Approved</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your admission request was marked as rejected. Please contact{' '}
                <strong className="text-slate-800">{teacherProfile.name}</strong> directly for
                clarification or re-application.
              </p>
            </div>
            <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-3.5 text-xs text-slate-700 space-y-1">
              <p className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {teacherProfile.contact.phone}
              </p>
              <p>{teacherProfile.contact.email}</p>
            </div>
            <div className="pt-1 flex flex-col gap-2">
              <Button variant="primary" fullWidth onClick={onClose}>
                Back to Home
              </Button>
              <Button variant="ghost" fullWidth onClick={() => setView('student')}>
                Try Another Account
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
