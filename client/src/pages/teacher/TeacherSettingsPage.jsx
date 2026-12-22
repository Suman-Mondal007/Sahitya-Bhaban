import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { AlertTriangle, Calendar, KeyRound, Mail, MapPin, Phone } from 'lucide-react';
import { Avatar, Badge, Button, GlassCard, Input } from '../../components/ui';
import { ThemePreferencesSection } from '../../components/ui/PortalControls';
import { useAuth } from '../../context/AuthContext';
import { teacherProfile } from '../../config/teacherProfile';
import { teacherApi } from '../../services/teacherApi';
import { getErrorMessage } from '../../services/api';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters.'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'New passwords do not match.',
  });

export default function TeacherSettingsPage() {
  const { user, setUser } = useAuth();
  const [academicYear, setAcademicYear] = useState(() => {
    try {
      return localStorage.getItem('sb_academic_year') || '2026–27';
    } catch {
      return '2026–27';
    }
  });

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const handlePasswordChange = async (values) => {
    try {
      const res = await teacherApi.changePassword(values);
      toast.success(res.data?.message || 'Password updated!');
      if (res.data?.data?.user) setUser(res.data.data.user);
      passwordForm.reset();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change password.'));
    }
  };

  const handleSaveAcademicYear = () => {
    try {
      localStorage.setItem('sb_academic_year', academicYear.trim() || '2026–27');
      toast.success('Academic year preference saved.');
    } catch {
      toast.error('Could not save preference.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-slate-800 sm:text-3xl">
          Teacher Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your password, appearance, contact details, and academic year.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile & Contact Info */}
        <GlassCard strong rounded="3xl" padding="p-6" className="lg:col-span-5 space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={teacherProfile.name} src={teacherProfile.photoUrl} size="lg" />
            <div className="min-w-0">
              <Badge variant="indigo">Lead Educator</Badge>
              <h2 className="mt-1.5 truncate font-serif text-xl font-bold text-slate-800">
                {teacherProfile.name}
              </h2>
              <p className="text-xs text-slate-500">{teacherProfile.qualifications}</p>
            </div>
          </div>

          <div className="space-y-2.5 text-sm text-slate-600 border-t border-slate-200/70 pt-4">
            <p className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-blue-500 shrink-0" />
              <span>{teacherProfile.contact.phone}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-blue-500 shrink-0" />
              <span>{teacherProfile.contact.email}</span>
            </p>
            <p className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 text-blue-500 shrink-0" />
              <span>{teacherProfile.contact.address}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-blue-500 shrink-0" />
              <span>{teacherProfile.contact.officeHours || teacherProfile.contact.timings}</span>
            </p>
          </div>
          <p className="text-[11px] text-slate-400">
            Update teacher contact details in <code>/client/src/config/teacherProfile.js</code>.
          </p>
        </GlassCard>

        {/* Password Change */}
        <GlassCard strong rounded="3xl" padding="p-6" className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Change Password</h2>
            <p className="text-xs text-slate-500">Keep your Teacher Portal account secure.</p>
          </div>

          {user?.isDefaultPassword && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>You are currently using the default seeded password. Please change it.</span>
            </div>
          )}

          <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              icon={KeyRound}
              required
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="New Password"
                type="password"
                icon={KeyRound}
                placeholder="Min 8 characters"
                required
                error={passwordForm.formState.errors.newPassword?.message}
                {...passwordForm.register('newPassword')}
              />
              <Input
                label="Confirm New Password"
                type="password"
                icon={KeyRound}
                required
                error={passwordForm.formState.errors.confirmPassword?.message}
                {...passwordForm.register('confirmPassword')}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={passwordForm.formState.isSubmitting}>
                Update Password
              </Button>
            </div>
          </form>
        </GlassCard>

        {/* Theme & Font Size */}
        <GlassCard strong rounded="3xl" padding="p-6" className="lg:col-span-7">
          <h2 className="text-lg font-bold text-slate-800 mb-3">Display Preferences</h2>
          <ThemePreferencesSection />
        </GlassCard>

        {/* Academic Year */}
        <GlassCard strong rounded="3xl" padding="p-6" className="lg:col-span-5 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Academic Year</h2>
            <p className="text-xs text-slate-500">Current session label used across reports.</p>
          </div>
          <Input
            label="Active Academic Year"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            placeholder="e.g., 2026–27"
          />
          <Button variant="outline" onClick={handleSaveAcademicYear} fullWidth>
            Save Academic Year
          </Button>
        </GlassCard>
      </div>
    </div>
  );
}
