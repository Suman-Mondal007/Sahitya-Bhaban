import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  Bell,
  BookOpenCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Settings,
  Trophy,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { Avatar, Badge, Button, ConfirmDialog, Logo, Modal } from '../ui';
import PortalControls, { ThemePreferencesSection } from '../ui/PortalControls';
import NotificationBell from './NotificationBell';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../utils/cn';
import { EASE_OUT, TAP_SPRING } from '../../utils/studentMotion';

export const STUDENT_NAV_ITEMS = [
  { to: '/student', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/student/profile', label: 'My Profile', shortLabel: 'Profile', icon: User },
  { to: '/student/classes', label: 'Class Schedule', shortLabel: 'Classes', icon: CalendarDays },
  { to: '/student/doubts', label: 'Doubts', shortLabel: 'Doubts', icon: HelpCircle },
  { to: '/student/notes', label: 'Notes', shortLabel: 'Notes', icon: FileText },
  { to: '/student/homework', label: 'Homework', shortLabel: 'Homework', icon: ClipboardList },
  { to: '/student/tests', label: 'Mock Tests', shortLabel: 'Tests', icon: BookOpenCheck },
  { to: '/student/results', label: 'Results', shortLabel: 'Results', icon: Trophy },
  { to: '/student/attendance', label: 'Attendance', shortLabel: 'Attendance', icon: GraduationCap },
  { to: '/student/fees', label: 'Fees & Payments', shortLabel: 'Fees', icon: Wallet },
  { to: '/student/notices', label: 'Notice Board', shortLabel: 'Notices', icon: Bell },
];

const MOBILE_PRIMARY_PATHS = ['/student', '/student/doubts', '/student/notes', '/student/tests'];

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();

  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const primaryMobileItems = useMemo(
    () => STUDENT_NAV_ITEMS.filter((item) => MOBILE_PRIMARY_PATHS.includes(item.to)),
    []
  );
  const moreMobileItems = useMemo(
    () => STUDENT_NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_PATHS.includes(item.to)),
    []
  );

  // Smooth scroll to top on every route change
  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [location.pathname, prefersReducedMotion]);

  // Show/hide floating back-to-top button after 300px scroll
  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleBackToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const activeItem = useMemo(() => {
    if (location.pathname === '/student' || location.pathname === '/student/') {
      return STUDENT_NAV_ITEMS[0];
    }
    return (
      STUDENT_NAV_ITEMS.find((item) => !item.end && location.pathname.startsWith(item.to)) ||
      STUDENT_NAV_ITEMS[0]
    );
  }, [location.pathname]);

  const isMoreActive = moreMobileItems.some((item) => location.pathname.startsWith(item.to));

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('Logged out successfully.');
      navigate('/');
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
  };

  if (!user) return null;

  return (
    <div className="student-portal min-h-screen w-full overflow-x-hidden flex flex-col lg:flex-row">
      {/* Desktop Left Glass Sidebar */}
      <aside
        aria-label="Student portal navigation"
        className={cn(
          'hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen shrink-0',
          'border-r border-white/60 bg-white/60 backdrop-blur-xl shadow-[4px_0_24px_rgba(37,99,235,0.05)]',
          'transition-all duration-300 z-30',
          collapsed ? 'w-[84px]' : 'w-[264px]'
        )}
      >
        {/* Brand + Collapse */}
        <div
          className={cn(
            'flex h-[72px] items-center border-b border-white/60 px-4',
            collapsed ? 'justify-center' : 'justify-between'
          )}
        >
          {!collapsed && <Logo to="/student" size="sm" />}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/70 bg-white/70 text-slate-600 shadow-sm transition-all duration-200 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {STUDENT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex min-h-[44px] items-center overflow-hidden rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-200',
                    collapsed ? 'justify-center' : 'gap-3',
                    isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Sliding hover highlight */}
                    {!isActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -z-10 -translate-x-2 rounded-xl bg-blue-50/85 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                      />
                    )}

                    {/* Active layoutId pill */}
                    {isActive && (
                      <motion.span
                        layoutId="student-sidebar-active"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                        className="absolute inset-0 -z-10 rounded-xl bg-blue-100/90 ring-1 ring-blue-200/80 shadow-sm"
                      />
                    )}

                    <Icon
                      className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Mini Profile Footer -> links to /student/profile */}
        <div className="border-t border-white/60 p-3">
          <Link
            to="/student/profile"
            title={collapsed ? 'My Profile' : undefined}
            className={cn(
              'student-tile-hover flex items-center rounded-2xl bg-white/70 border border-white/80 p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
              collapsed ? 'justify-center' : 'gap-3'
            )}
          >
            <div className="student-avatar-glow rounded-full shrink-0">
              <Avatar name={user.name} src={user.profilePhotoUrl || undefined} size="sm" />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">{user.name}</p>
                <p className="truncate text-xs font-medium text-blue-600">Class {user.class}</p>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Glass Header (Mobile & Desktop) */}
        <header className="sticky top-0 z-30 flex h-16 sm:h-[72px] items-center justify-between gap-2 border-b border-white/60 bg-white/70 px-3 sm:px-6 lg:px-8 backdrop-blur-xl shadow-[0_4px_24px_rgba(37,99,235,0.05)]">
          {/* Left: Logo on mobile, active page title on desktop */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="lg:hidden">
              <Logo to="/student" size="sm" />
            </div>
            <div className="hidden lg:flex items-center gap-3 min-w-0">
              <h2 className="truncate font-serif text-xl font-bold text-slate-800">
                {activeItem.label}
              </h2>
              <Badge variant="primary">Class {user.class}</Badge>
            </div>
          </div>

          {/* Right Actions: Font Size, Theme Toggle, Bell, Settings, Logout, Mobile Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PortalControls />
            <NotificationBell />

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="group flex h-11 w-11 items-center justify-center rounded-xl border border-white/70 bg-white/75 text-slate-700 shadow-sm transition-all duration-200 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
            >
              <Settings
                className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              aria-label="Logout"
              className="group flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-xl border border-blue-200/80 bg-white/70 px-2.5 sm:px-3.5 text-sm font-semibold text-blue-700 shadow-sm transition-all duration-200 hover:bg-blue-50 active:scale-95"
            >
              <LogOut
                className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <Link
              to="/student/profile"
              aria-label="Open my profile"
              className="student-avatar-glow flex lg:hidden rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Avatar name={user.name} src={user.profilePhotoUrl || undefined} size="sm" />
            </Link>
          </div>
        </header>

        {/* Page Content with Fade + Slight Slide Transition */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-7 lg:px-8 lg:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Floating Back-to-Top Glass Button */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            onClick={handleBackToTop}
            aria-label="Back to top"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 10 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 10 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.05 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
            className="glass-card-strong fixed bottom-24 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-blue-200/80 text-blue-700 shadow-glass-lg hover:bg-white lg:bottom-6 lg:right-6"
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Tab Bar (5 items: Dashboard, Doubts, Notes, Tests, More) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/70 bg-white/85 backdrop-blur-xl shadow-[0_-6px_24px_rgba(37,99,235,0.08)] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 px-1 py-1.5">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {({ isActive }) => (
                  <motion.div
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                    transition={TAP_SPRING}
                    className={cn(
                      'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors',
                      isActive
                        ? 'bg-blue-100/90 text-blue-700'
                        : 'text-slate-500 active:bg-blue-50/70 hover:text-slate-800'
                    )}
                  >
                    <Icon
                      className={cn('h-5 w-5', isActive && 'student-tab-bounce')}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-full">{item.shortLabel}</span>
                  </motion.div>
                )}
              </NavLink>
            );
          })}

          <motion.button
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
            transition={TAP_SPRING}
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            aria-label="More navigation options"
            className={cn(
              'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors',
              isMoreActive || moreOpen
                ? 'bg-blue-100/90 text-blue-700'
                : 'text-slate-500 active:bg-blue-50/70 hover:text-slate-800'
            )}
          >
            <MoreHorizontal
              className={cn('h-5 w-5', (isMoreActive || moreOpen) && 'student-tab-bounce')}
              aria-hidden="true"
            />
            <span>More</span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile "More" Glass Bottom Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="presentation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 bg-slate-900/35 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="More student portal sections"
              initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
              animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="glass-card-strong relative z-10 w-full rounded-t-3xl p-5 shadow-glass-lg"
              style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300/80" />
              <div className="mb-4 flex items-center justify-between">
                <Link
                  to="/student/profile"
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center gap-3 min-w-0 rounded-xl pr-2"
                >
                  <div className="student-avatar-glow rounded-full shrink-0">
                    <Avatar name={user.name} src={user.profilePhotoUrl || undefined} size="sm" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{user.name}</p>
                    <p className="text-xs font-medium text-blue-600">Class {user.class}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/60 active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {moreMobileItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'student-tile-hover flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold transition-colors',
                          isActive
                            ? 'border-blue-200 bg-blue-100/90 text-blue-700'
                            : 'border-white/70 bg-white/70 text-slate-700 active:bg-blue-50 hover:bg-blue-50'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/70">
                <Button
                  variant="outline"
                  fullWidth
                  icon={LogOut}
                  onClick={() => {
                    setMoreOpen(false);
                    setLogoutOpen(true);
                  }}
                >
                  Logout
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Settings Modal with Preferences */}
      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Student Settings"
        subtitle="Appearance, text size & account preferences."
        size="sm"
      >
        <div className="space-y-5">
          <ThemePreferencesSection />
          <div className="border-t border-slate-200/70 pt-4">
            <Button
              variant="danger"
              fullWidth
              icon={LogOut}
              onClick={() => {
                setSettingsOpen(false);
                setLogoutOpen(true);
              }}
            >
              Logout
            </Button>
          </div>
        </div>
      </Modal>

      {/* Logout Confirm Dialog */}
      <ConfirmDialog
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        loading={loggingOut}
        variant="danger"
        title="Log out of Sahitya Bhavan?"
        description="You will be returned to the home page and need to sign in again to access your portal."
        confirmLabel="Logout"
        cancelLabel="Stay signed in"
      />
    </div>
  );
}
