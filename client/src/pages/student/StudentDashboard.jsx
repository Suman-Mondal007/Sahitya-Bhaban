import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  HelpCircle,
  ListTodo,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Avatar, Badge, Button, EmptyState, GlassCard, StatCard } from '../../components/ui';
import MentorCard from '../../components/student/MentorCard';
import { useAuth } from '../../context/AuthContext';
import { teacherProfile } from '../../config/teacherProfile';
import { api } from '../../services/api';
import { getFadeUpItem, getStaggerContainer, TAP_SPRING } from '../../utils/studentMotion';

const KOLKATA_TZ = 'Asia/Kolkata';
const EASE_OUT = [0.22, 1, 0.36, 1];

const hourFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  hour12: false,
  timeZone: KOLKATA_TZ,
});

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: KOLKATA_TZ,
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
  timeZone: KOLKATA_TZ,
});

const displayDateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: KOLKATA_TZ,
});

function getKolkataClock() {
  const now = new Date();
  const hour = Number(hourFormatter.format(now));

  let greeting = 'Good evening';
  if (hour >= 4 && hour < 12) greeting = 'Good morning';
  else if (hour >= 12 && hour < 17) greeting = 'Good afternoon';

  return {
    greeting,
    formatted: `${dateFormatter.format(now)} · ${timeFormatter.format(now)}`,
  };
}

function formatDate(dateVal) {
  if (!dateVal) return '—';
  const parsed = new Date(dateVal);
  if (Number.isNaN(parsed.getTime())) return '—';
  return displayDateFormatter.format(parsed);
}

const QUICK_ACTIONS = [
  {
    label: 'Ask a Doubt',
    to: '/student/doubts',
    icon: HelpCircle,
    tone: 'bg-blue-50 text-blue-600 ring-blue-100 group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600',
  },
  {
    label: 'Notes',
    to: '/student/notes',
    icon: FileText,
    tone: 'bg-sky-50 text-sky-600 ring-sky-100 group-hover:bg-sky-600 group-hover:text-white group-hover:ring-sky-600',
  },
  {
    label: 'Mock Test',
    to: '/student/tests',
    icon: BookOpenCheck,
    tone: 'bg-indigo-50 text-indigo-600 ring-indigo-100 group-hover:bg-indigo-600 group-hover:text-white group-hover:ring-indigo-600',
  },
  {
    label: 'Pay Fees',
    to: '/student/fees',
    icon: Wallet,
    tone: 'bg-emerald-50 text-emerald-600 ring-emerald-100 group-hover:bg-emerald-600 group-hover:text-white group-hover:ring-emerald-600',
  },
];

const TODO_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'done', label: 'Done' },
];

function loadTodos(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [clock, setClock] = useState(() => getKolkataClock());
  const [latestNotices, setLatestNotices] = useState([]);
  const [stats, setStats] = useState(null);
  const [loadingNotices, setLoadingNotices] = useState(true);
  const [noticesError, setNoticesError] = useState(false);

  // Personal Study To-Do List state
  const todoStorageKey = `sb_student_todos_${user?._id || user?.id || user?.email || 'guest'}`;
  const [todos, setTodos] = useState(() => loadTodos(todoStorageKey));
  const [todoInput, setTodoInput] = useState('');
  const [todoFilter, setTodoFilter] = useState('all');

  useEffect(() => {
    setTodos(loadTodos(todoStorageKey));
  }, [todoStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(todoStorageKey, JSON.stringify(todos));
    } catch {
      // ignore storage quota errors
    }
  }, [todos, todoStorageKey]);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(getKolkataClock());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboard = useCallback(async (signal) => {
    setLoadingNotices(true);
    setNoticesError(false);
    try {
      const res = await api.get('/student/dashboard', { signal });
      if (signal?.aborted) return;
      const payload = res.data?.data || {};
      setLatestNotices(Array.isArray(payload.latestNotices) ? payload.latestNotices : []);
      setStats(payload.stats || null);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      if (!signal?.aborted) {
        setNoticesError(true);
      }
    } finally {
      if (!signal?.aborted) {
        setLoadingNotices(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboard(controller.signal);
    return () => controller.abort();
  }, [fetchDashboard]);

  const staggerContainer = useMemo(
    () => getStaggerContainer(prefersReducedMotion, 0.04),
    [prefersReducedMotion]
  );
  const fadeUpItem = useMemo(
    () => getFadeUpItem(prefersReducedMotion, 12),
    [prefersReducedMotion]
  );

  const handleAddTodo = (e) => {
    e.preventDefault();
    const text = todoInput.trim();
    if (!text) return;
    const newItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      done: false,
      createdAt: new Date().toISOString(),
    };
    setTodos((prev) => [newItem, ...prev]);
    setTodoInput('');
  };

  const handleToggleTodo = (id) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const handleDeleteTodo = (id) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearCompleted = () => {
    setTodos((prev) => prev.filter((t) => !t.done));
  };

  if (!user) return null;

  const avatarSrc = user.photo?.url || user.profilePhotoUrl || undefined;
  const firstName = (user.name || 'Student').trim().split(/\s+/)[0];
  const unreadCount = latestNotices.filter((n) => !n.isRead).length;

  const completedCount = todos.filter((t) => t.done).length;
  const progressPct = todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;
  const filteredTodos = todos.filter((t) => {
    if (todoFilter === 'active') return !t.done;
    if (todoFilter === 'done') return t.done;
    return true;
  });

  const upcomingTest =
    stats?.upcomingTest && typeof stats.upcomingTest === 'object'
      ? stats.upcomingTest
      : null;

  const upcomingTestValue = upcomingTest
    ? upcomingTest.title || 'Mock Test'
    : stats?.upcomingTest ?? '—';

  const upcomingTestSubtitle = upcomingTest
    ? [
        upcomingTest.subject,
        upcomingTest.durationMinutes ? `${upcomingTest.durationMinutes} min` : null,
        upcomingTest.questionCount ? `${upcomingTest.questionCount} Qs` : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Scheduled mock test'
    : stats?.testSubtitle || 'Mock tests coming soon';

  const statCards = [
    {
      label: 'Attendance',
      value:
        typeof stats?.attendance === 'object' && stats.attendance !== null
          ? stats.attendance.percentage != null
            ? `${stats.attendance.percentage}%`
            : '—'
          : stats?.attendance ?? '—',
      subtitle: stats?.attendanceSubtitle || 'Tracking coming soon',
      icon: GraduationCap,
      tone: 'emerald',
    },
    {
      label: 'Pending Homework',
      value:
        typeof stats?.pendingHomework === 'object' && stats.pendingHomework !== null
          ? stats.pendingHomework.count ?? '—'
          : stats?.pendingHomework ?? '—',
      subtitle: stats?.homeworkSubtitle || 'Assignments coming soon',
      icon: ClipboardList,
      tone: 'amber',
    },
    {
      label: 'Upcoming Test',
      value: upcomingTestValue,
      subtitle: upcomingTestSubtitle,
      icon: BookOpenCheck,
      tone: 'indigo',
    },
    {
      label: 'Fees Due',
      value:
        stats?.feeConfigured === false && !(stats?.totalFeesDue > 0)
          ? 'Not set'
          : typeof stats?.totalFeesDue === 'number'
          ? stats.totalFeesDue > 0
            ? `₹${stats.totalFeesDue.toLocaleString('en-IN')}`
            : 'All clear'
          : stats?.feesDue ?? '—',
      subtitle:
        stats?.feeConfigured === false && !(stats?.totalFeesDue > 0)
          ? 'Fee not set by teacher yet'
          : typeof stats?.totalFeesDue === 'number'
          ? stats.previousDue > 0
            ? `Prev ₹${stats.previousDue} + This mo ₹${stats.currentMonthFee || 0}`
            : stats.totalFeesDue > 0
            ? 'Pending monthly fees'
            : 'No dues pending'
          : stats?.feesSubtitle || 'View monthly fees',
      icon: Wallet,
      tone: typeof stats?.totalFeesDue === 'number' && stats.totalFeesDue > 0 ? 'amber' : 'emerald',
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="space-y-6 scroll-smooth"
      >
        {/* Gentle "Add your photo" banner for existing students without a photo */}
        {!avatarSrc && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/85 px-4 py-3 text-sm text-blue-900 shadow-sm transition-colors hover:bg-blue-50 sm:flex-row sm:items-center">
            <p className="font-medium">
              <strong>Complete your profile:</strong> Add your profile photo so your teacher can
              recognize you and include it on your ID Card.
            </p>
            <Link to="/student/profile" className="shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="transition-transform duration-200 hover:-translate-y-0.5"
              >
                Add your photo
              </Button>
            </Link>
          </div>
        )}

        {/* Hero Welcome Card with Live IST Clock */}
        <GlassCard
          strong
          rounded="3xl"
          padding="p-5 sm:p-7"
          className="student-glass-hover transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/5"
        >
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex min-w-0 items-start gap-4 sm:items-center">
              <Link
                to="/student/profile"
                aria-label="Open my profile"
                className="student-avatar-glow shrink-0 rounded-full transition-transform duration-300 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Avatar name={user.name} src={avatarSrc} size="lg" />
              </Link>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="approved" icon={CheckCircle2}>
                    Approved
                  </Badge>
                  <Badge variant="primary">Class {user.class}</Badge>
                </div>
                <h1 className="mt-2 break-words font-serif text-2xl font-bold text-slate-800 sm:text-3xl">
                  {clock.greeting}, {firstName}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Enrolled at Sahitya Bhavan under {teacherProfile.name}.
                </p>
              </div>
            </div>

            <div className="student-tile-hover inline-flex shrink-0 items-center gap-2.5 self-start rounded-2xl border border-blue-100/90 bg-blue-50/75 px-4 py-3 text-slate-700 transition-colors duration-200 hover:border-blue-200 hover:bg-blue-50 md:self-center">
              <Clock className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  Live Time (IST)
                </p>
                <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800 sm:text-sm">
                  {clock.formatted}
                </p>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Stat Cards */}
        <motion.section
          aria-label="Quick overview stats"
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
        >
          {statCards.map((card) => (
            <motion.div
              key={card.label}
              variants={fadeUpItem}
              whileHover={prefersReducedMotion ? undefined : { y: -3 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            >
              <StatCard
                label={card.label}
                value={card.value}
                subtitle={card.subtitle}
                icon={card.icon}
                tone={card.tone}
                className="transition-shadow duration-300 hover:shadow-lg hover:shadow-blue-900/5"
              />
            </motion.div>
          ))}
        </motion.section>

        {/* Quick Actions + Latest Notices */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Quick Actions */}
          <section aria-labelledby="quick-actions-heading" className="lg:col-span-5">
            <GlassCard
              strong
              rounded="3xl"
              padding="p-5 sm:p-6"
              className="student-glass-hover flex h-full flex-col transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/5"
            >
              <h2
                id="quick-actions-heading"
                className="text-base font-bold text-slate-800 sm:text-lg"
              >
                Quick Actions
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">Jump straight to your study tools.</p>

              <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="mt-4 grid flex-1 grid-cols-2 gap-3"
              >
                {QUICK_ACTIONS.map((action) => {
                  const Icon = action.icon;
                  return (
                    <motion.div
                      key={action.label}
                      variants={fadeUpItem}
                      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      transition={TAP_SPRING}
                    >
                      <Link
                        to={action.to}
                        className="student-tile-hover group flex h-full min-h-[92px] flex-col justify-between rounded-2xl border border-white/80 bg-white/75 p-4 shadow-sm transition-all duration-200 hover:border-blue-200/90 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 transition-all duration-300 group-hover:-rotate-3 group-hover:scale-110 ${action.tone}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="mt-3 flex items-center justify-between text-sm font-bold text-slate-800 transition-colors group-hover:text-blue-700">
                          <span className="truncate">{action.label}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </motion.div>
            </GlassCard>
          </section>

          {/* Latest Notices */}
          <section aria-labelledby="latest-notices-heading" className="lg:col-span-7">
            <GlassCard
              strong
              rounded="3xl"
              padding="p-5 sm:p-6"
              className="student-glass-hover flex h-full flex-col transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/5"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2
                        id="latest-notices-heading"
                        className="text-base font-bold text-slate-800 sm:text-lg"
                      >
                        Latest Notices
                      </h2>
                      {unreadCount > 0 && (
                        <Badge
                          variant="primary"
                          aria-live="polite"
                          className="px-2 py-0.5 text-[11px]"
                        >
                          {unreadCount} new
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Announcements from Sahitya Bhavan.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {noticesError && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={RefreshCw}
                      onClick={() => fetchDashboard()}
                    >
                      Retry
                    </Button>
                  )}
                  <Link to="/student/notices">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={ArrowRight}
                      iconPosition="right"
                      className="group transition-colors"
                    >
                      View all
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-center">
                {loadingNotices ? (
                  <div className="space-y-2.5" aria-busy="true">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="h-16 animate-pulse rounded-2xl border border-white/80 bg-white/60"
                      />
                    ))}
                  </div>
                ) : latestNotices.length === 0 ? (
                  <EmptyState
                    icon={Bell}
                    title={noticesError ? 'Could not load notices' : 'No notices yet'}
                    description={
                      noticesError
                        ? 'Check your connection and try refreshing. Important announcements will appear here.'
                        : 'Important announcements, exam dates, and holiday reminders from your teacher will appear here.'
                    }
                    className="w-full border-dashed border-blue-200/80 bg-blue-50/40 py-8 shadow-none"
                  />
                ) : (
                  <motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="space-y-2.5"
                  >
                    {latestNotices.map((notice) => (
                      <motion.div
                        key={notice._id}
                        variants={fadeUpItem}
                        whileHover={prefersReducedMotion ? undefined : { x: 2 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      >
                        <Link
                          to="/student/notices"
                          className="student-tile-hover group flex items-start gap-3 rounded-2xl border border-white/80 bg-white/75 p-3.5 shadow-sm transition-all duration-200 hover:border-blue-200/90 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <span className="mt-1.5 shrink-0">
                            {!notice.isRead ? (
                              <span
                                className="block h-2.5 w-2.5 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]"
                                aria-label="Unread notice"
                              />
                            ) : (
                              <span
                                className="block h-2.5 w-2.5 rounded-full bg-slate-200"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-slate-800 transition-colors group-hover:text-blue-700">
                                {notice.title}
                              </p>
                              {notice.isImportant && (
                                <Badge
                                  variant="rejected"
                                  icon={Pin}
                                  className="px-2 py-0.5 text-[10px]"
                                >
                                  Important
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {notice.category} &middot; {formatDate(notice.createdAt)}
                            </p>
                          </div>
                          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-blue-600" />
                        </Link>
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </div>
            </GlassCard>
          </section>
        </div>

        {/* Personal Improvement To-Do List */}
        <section aria-labelledby="study-todo-heading">
          <GlassCard
            strong
            rounded="3xl"
            padding="p-5 sm:p-6"
            className="student-glass-hover transition-shadow duration-300 hover:shadow-xl hover:shadow-blue-900/5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                  <ListTodo className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="study-todo-heading"
                    className="text-base font-bold text-slate-800 sm:text-lg"
                  >
                    Personal Study Goals
                  </h2>
                  <p className="text-xs text-slate-500">
                    Track your daily revision and self-improvement tasks (saved locally on this device).
                  </p>
                </div>
              </div>

              {todos.length > 0 && (
                <div className="flex items-center gap-2 self-start sm:self-center">
                  <Badge variant={progressPct === 100 ? 'approved' : 'primary'}>
                    {completedCount}/{todos.length} done ({progressPct}%)
                  </Badge>
                  {completedCount > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleClearCompleted}
                      className="text-xs text-slate-500 hover:text-rose-600"
                    >
                      Clear done
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Progress Bar */}
            {todos.length > 0 && (
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-blue-100/80">
                <motion.div
                  initial={false}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className={`h-full rounded-full ${
                    progressPct === 100
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-blue-500 to-sky-400'
                  }`}
                />
              </div>
            )}

            {/* Add Task Form */}
            <form onSubmit={handleAddTodo} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={todoInput}
                onChange={(e) => setTodoInput(e.target.value)}
                maxLength={120}
                placeholder="e.g., Revise Algebra Ch. 4, Practice 10 English grammar questions..."
                aria-label="Add a personal study goal"
                className="min-h-[44px] flex-1 rounded-2xl border border-slate-200/90 bg-white/85 px-4 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm transition-all focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <Button
                type="submit"
                icon={Plus}
                disabled={!todoInput.trim()}
                className="shrink-0 transition-transform duration-200 hover:-translate-y-0.5"
              >
                Add Goal
              </Button>
            </form>

            {/* Filter Pills */}
            {todos.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter study goals">
                {TODO_FILTERS.map((f) => {
                  const active = todoFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTodoFilter(f.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-white/70 text-slate-600 ring-1 ring-slate-200/70 hover:bg-blue-50 hover:text-blue-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Task List */}
            <div className="mt-4">
              {filteredTodos.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-blue-200/80 bg-blue-50/35 px-4 py-6 text-center text-xs text-slate-500 sm:text-sm">
                  {todos.length === 0
                    ? 'No study goals yet. Add your first task above to start tracking your daily progress!'
                    : todoFilter === 'active'
                    ? 'Great work! All your goals are completed.'
                    : 'No completed goals yet. Check off a task to see it here.'}
                </div>
              ) : (
                <ul className="space-y-2">
                  <AnimatePresence initial={false}>
                    {filteredTodos.map((item) => (
                      <motion.li
                        key={item.id}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -12 }}
                        transition={{ duration: 0.2 }}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/75 px-3.5 py-3 shadow-sm transition-all duration-200 hover:border-blue-200/90 hover:bg-white"
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={() => handleToggleTodo(item.id)}
                            className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span
                            className={`break-words text-sm font-medium transition-colors ${
                              item.done ? 'line-through text-slate-400' : 'text-slate-800'
                            }`}
                          >
                            {item.text}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleDeleteTodo(item.id)}
                          aria-label={`Delete goal: ${item.text}`}
                          title="Delete goal"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </GlassCard>
        </section>

        {/* Your Mentor Card */}
        <section aria-label="Your Mentor" className="transition-transform duration-300">
          <MentorCard />
        </section>
      </motion.div>
    </MotionConfig>
  );
}