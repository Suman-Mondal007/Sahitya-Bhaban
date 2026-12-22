import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Bell,
  BookOpenCheck,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Button, GlassCard, Navbar } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { teacherProfile } from '../config/teacherProfile';

const UPCOMING_MODULES = [
  {
    title: 'Live & Scheduled Classes',
    description: 'View weekly batch timings, upcoming topics, and classroom schedule.',
    icon: BookOpenCheck,
    tone: 'bg-blue-50 text-blue-600 ring-blue-100',
  },
  {
    title: 'Study Notes & Worksheets',
    description: 'Download chapter-wise summaries, solved examples, and practice sheets.',
    icon: FileText,
    tone: 'bg-sky-50 text-sky-600 ring-sky-100',
  },
  {
    title: 'Homework & Assignments',
    description: 'Track weekly homework tasks and teacher feedback in one calm place.',
    icon: ClipboardList,
    tone: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
  },
  {
    title: 'Notices & Announcements',
    description: 'Receive test dates, holiday reminders, and parent-teacher updates.',
    icon: Bell,
    tone: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  },
];

function formatDate(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function StudentPortal() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully.');
    navigate('/');
  };

  if (!user) return null;

  const profileRows = [
    { label: 'Full Name', value: user.name, icon: User },
    { label: 'Class', value: `Class ${user.class}`, icon: GraduationCap },
    { label: 'Date of Birth', value: formatDate(user.dob), icon: Calendar },
    { label: 'Gender', value: user.gender, icon: User },
    { label: 'School Name', value: user.schoolName, icon: Building2 },
    { label: "Father's Name", value: user.fatherName, icon: Users },
    { label: "Mother's Name", value: user.motherName || 'Not provided', icon: Users },
    { label: 'Mobile Number', value: user.mobile, icon: Phone },
    { label: 'Alternate Mobile', value: user.altMobile || 'Not provided', icon: Phone },
    { label: 'Email Address', value: user.email, icon: Mail },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        logoTo="/student"
        rightActions={
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-white/75 px-3 py-1.5 border border-white/80 lg:flex">
              <Avatar name={user.name} size="sm" className="h-7 w-7 text-[11px]" />
              <span className="text-xs font-bold text-slate-700">{user.name}</span>
            </div>
            <Button variant="outline" size="sm" icon={LogOut} onClick={handleLogout}>
              Logout
            </Button>
          </div>
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {/* Welcome Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <GlassCard strong rounded="3xl" padding="p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <Avatar name={user.name} size="xl" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="approved" icon={CheckCircle2}>
                      Approved
                    </Badge>
                    <Badge variant="primary">Class {user.class}</Badge>
                  </div>
                  <h1 className="mt-2 font-serif text-2xl font-bold text-slate-800 sm:text-3xl">
                    Welcome, {user.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    You are enrolled at Sahitya Bhavan under {teacherProfile.name}.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-start sm:items-end gap-2">
                <p className="text-xs text-slate-500">
                  Approved on {formatDate(user.approvedAt || user.updatedAt)}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  icon={LogOut}
                  onClick={handleLogout}
                  className="sm:hidden"
                >
                  Logout
                </Button>
              </div>
            </div>
          </GlassCard>
        </motion.div>

        {/* Student Profile Card (View Only) */}
        <section aria-labelledby="profile-heading">
          <GlassCard strong rounded="3xl" padding="p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="profile-heading" className="text-lg font-bold text-slate-800 sm:text-xl">
                  Student Profile
                </h2>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Your verified admission details (view only).
                </p>
              </div>
              <Badge variant="neutral">Read Only</Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {profileRows.map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.label}
                    className="rounded-2xl border border-white/75 bg-white/65 p-3.5 shadow-sm"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {row.label}
                    </p>
                    <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800 break-words">
                      <Icon className="h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />
                      <span className="min-w-0 break-all">{row.value}</span>
                    </p>
                  </div>
                );
              })}

              <div className="rounded-2xl border border-white/75 bg-white/65 p-3.5 shadow-sm sm:col-span-2 lg:col-span-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Residential Address
                </p>
                <p className="mt-1.5 flex items-start gap-2 text-sm font-semibold text-slate-800">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />
                  <span>{user.address}</span>
                </p>
              </div>
            </div>
          </GlassCard>
        </section>

        {/* Future Modules (Coming Soon) */}
        <section aria-labelledby="modules-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="modules-heading" className="text-lg font-bold text-slate-800 sm:text-xl">
                Learning Workspace
              </h2>
              <p className="text-xs text-slate-500 sm:text-sm">
                Upcoming tools crafted for your daily study routine.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {UPCOMING_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <GlassCard key={mod.title} hover className="flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${mod.tone}`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <Badge variant="sky" icon={Sparkles}>
                      Coming soon
                    </Badge>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-800">{mod.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{mod.description}</p>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
