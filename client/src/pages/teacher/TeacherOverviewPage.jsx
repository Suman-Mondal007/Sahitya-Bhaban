import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ClipboardCheck,
  Clock,
  FilePlus2,
  HelpCircle,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  GlassCard,
  SkeletonCard,
  StatCard,
} from '../../components/ui';
import { teacherApi } from '../../services/teacherApi';
import { teacherProfile } from '../../config/teacherProfile';

function getKolkataClock() {
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(now)
  );
  let greeting = 'Good evening';
  if (hour >= 4 && hour < 12) greeting = 'Good morning';
  else if (hour >= 12 && hour < 17) greeting = 'Good afternoon';

  const datePart = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(now);

  return { greeting, formatted: `${datePart} · ${timePart}` };
}

function formatDate(val) {
  if (!val) return '';
  return new Date(val).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function TeacherOverviewPage() {
  const [clock, setClock] = useState(() => getKolkataClock());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setClock(getKolkataClock()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await teacherApi.getDashboard();
      setData(res.data?.data || null);
    } catch {
      setError('Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = data?.stats || {
    totalStudents: 0,
    pendingAdmissions: 0,
    todayAttendancePct: null,
    pendingDoubts: 0,
    totalFeesDue: 0,
    upcomingExams: 0,
  };

  const quickActions = [
    { label: 'Take Attendance', to: '/teacher/attendance', icon: ClipboardCheck, tone: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
    { label: 'Post Notice', to: '/teacher/notices', icon: Bell, tone: 'bg-amber-50 text-amber-600 ring-amber-100' },
    { label: 'Add Note', to: '/teacher/notes', icon: FilePlus2, tone: 'bg-sky-50 text-sky-600 ring-sky-100' },
    { label: 'Create Exam', to: '/teacher/exams', icon: BookOpenCheck, tone: 'bg-indigo-50 text-indigo-600 ring-indigo-100' },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting + Live Clock */}
      <GlassCard strong rounded="3xl" padding="p-5 sm:p-7" className="student-glass-hover">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar name={teacherProfile.name} src={teacherProfile.photoUrl} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="indigo">Teacher Portal</Badge>
                <Badge variant="primary">{teacherProfile.classesCovered}</Badge>
              </div>
              <h1 className="mt-1.5 font-serif text-2xl font-bold text-slate-800 sm:text-3xl truncate">
                {clock.greeting}, {teacherProfile.name.split(' ')[0]}
              </h1>
              <p className="text-sm text-slate-600">
                Here is your daily snapshot across Sahitya Bhavan.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2.5 self-start md:self-center rounded-2xl border border-blue-100 bg-blue-50/75 px-4 py-3">
            <Clock className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                Live Time (IST)
              </p>
              <p className="text-xs sm:text-sm font-semibold tabular-nums text-slate-800">
                {clock.formatted}
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      {error && (
        <GlassCard className="flex items-center justify-between gap-3 border-rose-200 bg-rose-50/70">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <Button size="sm" variant="outline" onClick={loadDashboard}>
            Retry
          </Button>
        </GlassCard>
      )}

      {/* 6 Stat Cards */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <Link to="/teacher/students">
            <StatCard
              label="Total Students"
              value={stats.totalStudents}
              subtitle="Approved learners"
              icon={Users}
              tone="blue"
            />
          </Link>
          <Link to="/teacher/admissions">
            <StatCard
              label="Pending Admissions"
              value={stats.pendingAdmissions}
              subtitle="Awaiting review"
              icon={UserCheck}
              tone="amber"
            />
          </Link>
          <Link to="/teacher/attendance">
            <StatCard
              label="Today's Attendance"
              value={stats.todayAttendancePct === null ? '—' : `${stats.todayAttendancePct}%`}
              subtitle={
                stats.todayAttendanceCount > 0
                  ? `${stats.todayAttendanceCount} marked today`
                  : 'Not marked yet'
              }
              icon={ClipboardCheck}
              tone="emerald"
            />
          </Link>
          <Link to="/teacher/doubts">
            <StatCard
              label="Pending Doubts"
              value={stats.pendingDoubts}
              subtitle="Needs reply"
              icon={HelpCircle}
              tone="rose"
            />
          </Link>
          <Link to="/teacher/fees">
            <StatCard
              label="Fees Due"
              value={`₹${(stats.totalFeesDue || 0).toLocaleString('en-IN')}`}
              subtitle="Total pending balance"
              icon={Wallet}
              tone="blue"
            />
          </Link>
          <Link to="/teacher/exams">
            <StatCard
              label="Upcoming Exams"
              value={stats.upcomingExams}
              subtitle="Published tests"
              icon={BookOpenCheck}
              tone="indigo"
            />
          </Link>
        </div>
      )}

      {/* Quick Actions */}
      <GlassCard strong rounded="3xl" padding="p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-800 mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.label}
                to={act.to}
                className="student-tile-hover group flex min-h-[76px] items-center gap-3 rounded-2xl border border-white/80 bg-white/70 p-3.5 shadow-sm"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${act.tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-blue-700 truncate">
                  {act.label}
                </span>
              </Link>
            );
          })}
        </div>
      </GlassCard>

      {/* Class Strength Chart + Today's Schedule */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800 sm:text-lg">
                Class-Wise Strength
              </h2>
              <p className="text-xs text-slate-500">Approved students across Class 1 to 12.</p>
            </div>
            <Link to="/teacher/students">
              <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                View all
              </Button>
            </Link>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.classStrength || []}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(191,219,254,0.8)',
                    background: 'rgba(255,255,255,0.95)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Students" fill="#3B82F6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6" className="lg:col-span-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800 sm:text-lg">
                Today&apos;s Schedule
              </h2>
              <p className="text-xs text-slate-500">{data?.todayDay || 'Today'}</p>
            </div>
            <Link to="/teacher/schedule">
              <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                Manage
              </Button>
            </Link>
          </div>

          {!data?.todaysSchedule?.length ? (
            <div className="flex-1 flex items-center">
              <EmptyState
                icon={CalendarDays}
                title="No classes scheduled today"
                description="Add weekly slots in Class Schedule to see today's batches here."
                className="w-full py-6 shadow-none border-dashed border-blue-200/80 bg-blue-50/35"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.todaysSchedule.map((slot, idx) => (
                <div
                  key={`${slot.class}-${slot.startTime}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">
                      {slot.subject} &middot; Class {slot.class}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {slot.startTime} – {slot.endTime} &middot; {slot.roomOrMode}
                    </p>
                  </div>
                  <Badge variant="sky" className="shrink-0">
                    C{slot.class}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Recent Doubts + Recent Admissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800 sm:text-lg">Recent Doubts</h2>
            <Link to="/teacher/doubts">
              <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                Inbox
              </Button>
            </Link>
          </div>
          {!data?.recentDoubts?.length ? (
            <EmptyState
              icon={HelpCircle}
              title="No doubts yet"
              description="Student doubts will appear here as soon as they are submitted."
              className="py-6 shadow-none border-dashed border-blue-200/80 bg-blue-50/35"
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentDoubts.map((d) => (
                <Link
                  key={d._id}
                  to="/teacher/doubts"
                  className="student-tile-hover flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {d.student?.name || 'Student'} &middot; Class {d.class} &middot; {d.subject}
                    </p>
                  </div>
                  <Badge
                    variant={d.status === 'solved' ? 'approved' : 'pending'}
                    className="capitalize shrink-0"
                  >
                    {d.status}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard strong rounded="3xl" padding="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800 sm:text-lg">Recent Admissions</h2>
            <Link to="/teacher/admissions">
              <Button variant="ghost" size="sm" icon={ArrowRight} iconPosition="right">
                Review
              </Button>
            </Link>
          </div>
          {!data?.recentAdmissions?.length ? (
            <EmptyState
              icon={UserCheck}
              title="No pending admissions"
              description="You are all caught up on student approval requests."
              className="py-6 shadow-none border-dashed border-blue-200/80 bg-blue-50/35"
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentAdmissions.map((s) => (
                <Link
                  key={s._id}
                  to="/teacher/admissions"
                  className="student-tile-hover flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={s.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">{s.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        Class {s.class} &middot; {s.mobile} &middot; {formatDate(s.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Badge variant="pending" shrink-0="true">
                    Pending
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
