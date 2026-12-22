import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  HelpCircle,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  GlassCard,
  Input,
  Modal,
  Navbar,
  Select,
  SkeletonCard,
  SkeletonTableRow,
  StatCard,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../services/api';
import PortalControls, { ThemePreferencesSection } from '../components/ui/PortalControls';
import TeacherNoticesPanel from '../components/teacher/TeacherNoticesPanel';
import TeacherDoubtsPanel from '../components/teacher/TeacherDoubtsPanel';

const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All Students' },
];

const CLASS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Classes' },
  ...Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `Class ${i + 1}`,
  })),
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Name (A–Z)' },
];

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

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function TeacherDashboard({ embedded = false }) {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [section, setSection] = useState('students'); // 'students' | 'doubts' | 'notices'
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loadingList, setLoadingList] = useState(true);

  // Filters
  const [activeTab, setActiveTab] = useState('pending');
  const [classFilter, setClassFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  // Selection & modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [detailStudent, setDetailStudent] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'single', student } | { type: 'bulk', status }
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const passwordForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('/teacher/stats');
      setStats(res.data?.data || { total: 0, pending: 0, approved: 0, rejected: 0 });
    } catch {
      // ignore silent stats refresh failure
    }
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await api.get('/teacher/students', {
        params: {
          status: activeTab,
          class: classFilter,
          search: debouncedSearch,
          sort: sortBy,
          page,
          limit: 10,
        },
      });
      const data = res.data?.data;
      setStudents(data?.students || []);
      setPagination(data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
      setSelectedIds([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load students.'));
    } finally {
      setLoadingList(false);
    }
  }, [activeTab, classFilter, debouncedSearch, sortBy, page]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const refreshAll = async () => {
    await Promise.all([fetchStats(), fetchStudents()]);
  };

  const handleStatusChange = async (studentId, action) => {
    setActionBusyId(studentId);
    try {
      const res = await api.patch(`/teacher/students/${studentId}/${action}`);
      toast.success(res.data?.message || `Student ${action}d.`);
      if (detailStudent?._id === studentId) {
        setDetailStudent(res.data?.data?.student || null);
      }
      await refreshAll();
    } catch (error) {
      toast.error(getErrorMessage(error, `Failed to ${action} student.`));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await api.patch('/teacher/students/bulk', { action, ids: selectedIds });
      toast.success(res.data?.message || 'Bulk action completed.');
      await refreshAll();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Bulk update failed.'));
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.type === 'single') {
        const res = await api.delete(`/teacher/students/${deleteTarget.student._id}`);
        toast.success(res.data?.message || 'Student deleted.');
        if (detailStudent?._id === deleteTarget.student._id) {
          setDetailStudent(null);
        }
      } else {
        const res = await api.delete('/teacher/students', {
          params: { status: deleteTarget.status },
        });
        toast.success(res.data?.message || 'Records deleted.');
      }
      setDeleteTarget(null);
      await refreshAll();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete record(s).'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const handlePasswordChange = async (values) => {
    try {
      const res = await api.patch('/teacher/change-password', values);
      toast.success(res.data?.message || 'Password changed successfully!');
      if (res.data?.data?.user) {
        setUser(res.data.data.user);
      }
      passwordForm.reset();
      setSettingsOpen(false);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change password.'));
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out safely.');
    navigate('/');
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((s) => s._id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected = students.length > 0 && selectedIds.length === students.length;

  return (
    <div className={embedded ? 'space-y-6' : 'min-h-screen flex flex-col'}>
      {!embedded && (
        <Navbar
          logoTo="/teacher"
          rightActions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant={section === 'students' ? 'primary' : 'secondary'}
                size="sm"
                icon={Users}
                onClick={() => setSection('students')}
              >
                Students
              </Button>
              <Button
                variant={section === 'doubts' ? 'primary' : 'secondary'}
                size="sm"
                icon={HelpCircle}
                onClick={() => setSection('doubts')}
              >
                Doubts
              </Button>
              <Button
                variant={section === 'notices' ? 'primary' : 'secondary'}
                size="sm"
                icon={Bell}
                onClick={() => setSection('notices')}
              >
                Notices
              </Button>
              <Badge variant="indigo">Teacher Portal</Badge>
              <PortalControls />
              <Button
                variant="secondary"
                size="sm"
                icon={Settings}
                onClick={() => setSettingsOpen(true)}
              >
                Settings
              </Button>
              <Button variant="outline" size="sm" icon={LogOut} onClick={handleLogout}>
                Logout
              </Button>
            </div>
          }
        />
      )}

      <main className={embedded ? 'w-full space-y-6' : 'mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8'}>
        {/* Default Password Warning Banner */}
        {user?.isDefaultPassword && (
          <div
            role="status"
            className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300/90 bg-amber-50/90 px-4 py-3.5 text-amber-900 shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-bold">Security Reminder: Default password is in use</p>
                <p className="text-xs text-amber-800 sm:text-sm">
                  Please update your teacher password from the default credentials for better
                  security.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSettingsOpen(true)}
              className="shrink-0 border-amber-400 bg-white text-amber-800 hover:bg-amber-100"
            >
              Change Password
            </Button>
          </div>
        )}

        {section === 'notices' ? (
          <TeacherNoticesPanel />
        ) : section === 'doubts' ? (
          <TeacherDoubtsPanel />
        ) : (
          <>
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-serif text-2xl font-bold text-slate-800 sm:text-3xl">
              Teacher Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review admission requests, approve learners, and manage your Class 1–12 roster.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stats.rejected > 0 && (
              <Button
                variant="outline"
                size="sm"
                icon={Trash2}
                onClick={() => setDeleteTarget({ type: 'bulk', status: 'rejected' })}
                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300"
              >
                Delete All Rejected ({stats.rejected})
              </Button>
            )}
            {stats.total > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                onClick={() => setDeleteTarget({ type: 'bulk', status: 'all' })}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                Delete All
              </Button>
            )}
          </div>
        </div>

        {/* Stat Cards */}
        <section aria-label="Student statistics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Students"
            value={stats.total}
            icon={Users}
            tone="blue"
            active={activeTab === 'all'}
            onClick={() => {
              setActiveTab('all');
              setPage(1);
            }}
          />
          <StatCard
            label="Pending Requests"
            value={stats.pending}
            icon={Clock}
            tone="amber"
            active={activeTab === 'pending'}
            onClick={() => {
              setActiveTab('pending');
              setPage(1);
            }}
          />
          <StatCard
            label="Approved"
            value={stats.approved}
            icon={UserCheck}
            tone="emerald"
            active={activeTab === 'approved'}
            onClick={() => {
              setActiveTab('approved');
              setPage(1);
            }}
          />
          <StatCard
            label="Rejected"
            value={stats.rejected}
            icon={XCircle}
            tone="rose"
            active={activeTab === 'rejected'}
            onClick={() => {
              setActiveTab('rejected');
              setPage(1);
            }}
          />
        </section>

        {/* Controls: Tabs + Search + Filters */}
        <GlassCard strong padding="p-4 sm:p-5" className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Filter students by status"
              className="flex flex-wrap gap-1.5 rounded-2xl bg-blue-50/75 p-1.5 border border-blue-100/80"
            >
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                const count =
                  tab.id === 'all'
                    ? stats.total
                    : tab.id === 'pending'
                    ? stats.pending
                    : tab.id === 'approved'
                    ? stats.approved
                    : stats.rejected;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setPage(1);
                    }}
                    className={`min-h-[40px] flex-1 sm:flex-none rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all ${
                      active
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}{' '}
                    <span
                      className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${
                        active ? 'bg-blue-100 text-blue-700' : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search + Class + Sort */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
              <div className="sm:col-span-3 lg:w-64">
                <Input
                  icon={Search}
                  placeholder="Search name, mobile, email..."
                  aria-label="Search students by name, mobile, or email"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
              <div className="lg:w-40">
                <Select
                  aria-label="Filter by class"
                  placeholder=""
                  options={CLASS_FILTER_OPTIONS}
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <div className="lg:w-40">
                <Select
                  aria-label="Sort students"
                  placeholder=""
                  options={SORT_OPTIONS}
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Bulk Action Bar */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-2.5">
              <p className="text-sm font-semibold text-blue-800">
                {selectedIds.length} student{selectedIds.length > 1 ? 's' : ''} selected
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="success"
                  icon={Check}
                  loading={bulkBusy}
                  onClick={() => handleBulkAction('approve')}
                >
                  Accept Selected
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon={X}
                  loading={bulkBusy}
                  onClick={() => handleBulkAction('reject')}
                >
                  Reject Selected
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedIds([])}
                  disabled={bulkBusy}
                >
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* DESKTOP TABLE (lg+) */}
          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-white/70 bg-white/55">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-blue-50/50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-11 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all students on page"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-4 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Class &amp; School</th>
                  <th className="px-4 py-3.5">Father &amp; Mobile</th>
                  <th className="px-4 py-3.5">Address</th>
                  <th className="px-4 py-3.5">Applied</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loadingList ? (
                  Array.from({ length: 5 }).map((_, i) => <SkeletonTableRow key={i} cols={8} />)
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6">
                      <EmptyState
                        title="No student records found"
                        description="Try changing the status tab, class filter, or search term."
                      />
                    </td>
                  </tr>
                ) : (
                  students.map((student) => {
                    const checked = selectedIds.includes(student._id);
                    const busy = actionBusyId === student._id;
                    return (
                      <tr
                        key={student._id}
                        className={`transition-colors hover:bg-blue-50/40 ${
                          checked ? 'bg-blue-50/60' : ''
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.name}`}
                            checked={checked}
                            onChange={() => toggleSelectOne(student._id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={student.name} src={student.photo?.url || student.profilePhotoUrl || undefined} size="sm" />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 truncate max-w-[160px]">
                                {student.name}
                              </p>
                              <p className="text-xs text-slate-500 truncate max-w-[180px]">
                                {student.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-blue-700">Class {student.class}</p>
                          <p className="text-xs text-slate-500 truncate max-w-[150px]">
                            {student.schoolName}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-800 truncate max-w-[140px]">
                            {student.fatherName}
                          </p>
                          <p className="text-xs text-slate-500">{student.mobile}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs text-slate-600 line-clamp-2 max-w-[180px]">
                            {student.address}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                          {formatDate(student.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={student.status} dot className="capitalize">
                            {student.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {student.status !== 'approved' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStatusChange(student._id, 'approve')}
                                title="Accept student"
                                aria-label={`Accept ${student.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-500 hover:text-white disabled:opacity-50"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            )}
                            {student.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleStatusChange(student._id, 'reject')}
                                title="Reject student"
                                aria-label={`Reject ${student.name}`}
                                className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition-colors hover:bg-rose-500 hover:text-white disabled:opacity-50"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDetailStudent(student)}
                              title="View full details"
                              aria-label={`View details for ${student.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors hover:bg-blue-600 hover:text-white"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ type: 'single', student })}
                              title="Delete student"
                              aria-label={`Delete ${student.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-colors hover:bg-rose-600 hover:text-white"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE / TABLET CARDS (< lg) */}
          <div className="space-y-3 lg:hidden">
            {students.length > 0 && !loadingList && (
              <label className="flex min-h-[44px] items-center gap-2.5 px-1 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Select all on this page ({students.length})
              </label>
            )}

            {loadingList ? (
              Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)
            ) : students.length === 0 ? (
              <EmptyState
                title="No student records found"
                description="Try changing the status tab, class filter, or search term."
              />
            ) : (
              students.map((student) => {
                const checked = selectedIds.includes(student._id);
                const busy = actionBusyId === student._id;
                return (
                  <GlassCard
                    key={student._id}
                    padding="p-4"
                    className={checked ? 'ring-2 ring-blue-500 bg-white/85' : ''}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          aria-label={`Select ${student.name}`}
                          checked={checked}
                          onChange={() => toggleSelectOne(student._id)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 shrink-0"
                        />
                        <Avatar name={student.name} src={student.photo?.url || student.profilePhotoUrl || undefined} size="md" />
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-800 truncate">{student.name}</h3>
                          <p className="text-xs font-semibold text-blue-600">
                            Class {student.class} &middot; {student.schoolName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Applied {formatDate(student.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Badge variant={student.status} dot className="capitalize shrink-0">
                        {student.status}
                      </Badge>
                    </div>

                    <div className="mt-3.5 grid grid-cols-1 gap-1.5 rounded-xl bg-blue-50/55 p-3 text-xs text-slate-600">
                      <p>
                        <strong className="text-slate-700">Father:</strong> {student.fatherName}
                      </p>
                      <p>
                        <strong className="text-slate-700">Mobile:</strong> {student.mobile}
                      </p>
                      <p className="truncate">
                        <strong className="text-slate-700">Email:</strong> {student.email}
                      </p>
                      <p className="line-clamp-2">
                        <strong className="text-slate-700">Address:</strong> {student.address}
                      </p>
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-2">
                      {student.status !== 'approved' && (
                        <Button
                          size="sm"
                          variant="success"
                          icon={Check}
                          loading={busy}
                          onClick={() => handleStatusChange(student._id, 'approve')}
                          className="flex-1"
                        >
                          Accept
                        </Button>
                      )}
                      {student.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="danger"
                          icon={X}
                          loading={busy}
                          onClick={() => handleStatusChange(student._id, 'reject')}
                          className="flex-1"
                        >
                          Reject
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Eye}
                        onClick={() => setDetailStudent(student)}
                      >
                        Details
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        aria-label={`Delete ${student.name}`}
                        onClick={() => setDeleteTarget({ type: 'single', student })}
                        className="text-rose-600 hover:bg-rose-50"
                      >
                        Delete
                      </Button>
                    </div>
                  </GlassCard>
                );
              })
            )}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
              <p className="text-xs font-medium text-slate-500">
                Showing page <strong className="text-slate-700">{pagination.page}</strong> of{' '}
                <strong className="text-slate-700">{pagination.totalPages}</strong> (
                {pagination.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={pagination.page <= 1 || loadingList}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronRight}
                  iconPosition="right"
                  disabled={pagination.page >= pagination.totalPages || loadingList}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </GlassCard>
          </>
        )}
      </main>

      {/* STUDENT DETAILS MODAL */}
      <Modal
        isOpen={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title="Student Application Details"
        subtitle={detailStudent ? `Submitted on ${formatDate(detailStudent.createdAt)}` : ''}
        size="lg"
      >
        {detailStudent && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-50/75 p-4 border border-blue-100">
              <div className="flex items-center gap-3">
                <Avatar name={detailStudent.name} src={detailStudent.photo?.url || detailStudent.profilePhotoUrl || undefined} size="lg" />
                <div>
                  <h3 className="text-lg font-bold text-slate-800">{detailStudent.name}</h3>
                  <p className="text-sm font-semibold text-blue-700">
                    Class {detailStudent.class} &middot; {detailStudent.gender}
                  </p>
                </div>
              </div>
              <Badge variant={detailStudent.status} dot className="capitalize">
                {detailStudent.status}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">School Name</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-slate-800">
                  <Building2 className="h-4 w-4 text-blue-500 shrink-0" />
                  {detailStudent.schoolName}
                </p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">Date of Birth</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-slate-800">
                  <Calendar className="h-4 w-4 text-blue-500 shrink-0" />
                  {formatDate(detailStudent.dob)}
                </p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">Father&apos;s Name</p>
                <p className="mt-1 font-medium text-slate-800">{detailStudent.fatherName}</p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">Mother&apos;s Name</p>
                <p className="mt-1 font-medium text-slate-800">
                  {detailStudent.motherName || 'Not provided'}
                </p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">Mobile Number</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-slate-800">
                  <Phone className="h-4 w-4 text-blue-500 shrink-0" />
                  {detailStudent.mobile}
                  {detailStudent.altMobile && (
                    <span className="text-xs text-slate-500">
                      (Alt: {detailStudent.altMobile})
                    </span>
                  )}
                </p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5">
                <p className="text-xs font-semibold text-slate-400">Verified Email</p>
                <p className="mt-1 flex items-center gap-1.5 font-medium text-slate-800 break-all">
                  <Mail className="h-4 w-4 text-blue-500 shrink-0" />
                  {detailStudent.email}
                </p>
              </div>
              <div className="rounded-xl bg-white/75 border border-slate-100 p-3.5 sm:col-span-2">
                <p className="text-xs font-semibold text-slate-400">Residential Address</p>
                <p className="mt-1 flex items-start gap-1.5 font-medium text-slate-800">
                  <MapPin className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                  {detailStudent.address}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-between">
              <Button
                variant="ghost"
                icon={Trash2}
                className="text-rose-600 hover:bg-rose-50"
                onClick={() => setDeleteTarget({ type: 'single', student: detailStudent })}
              >
                Delete Record
              </Button>
              <div className="flex flex-col gap-2 sm:flex-row">
                {detailStudent.status !== 'rejected' && (
                  <Button
                    variant="danger"
                    icon={X}
                    loading={actionBusyId === detailStudent._id}
                    onClick={() => handleStatusChange(detailStudent._id, 'reject')}
                  >
                    Reject
                  </Button>
                )}
                {detailStudent.status !== 'approved' && (
                  <Button
                    variant="success"
                    icon={CheckCircle2}
                    loading={actionBusyId === detailStudent._id}
                    onClick={() => handleStatusChange(detailStudent._id, 'approve')}
                  >
                    Accept Student
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* SETTINGS / CHANGE PASSWORD MODAL */}
      <Modal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Teacher Account Settings"
        subtitle="Update your login password anytime."
        size="sm"
      >
        <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4">
          {user?.isDefaultPassword && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>You are currently using the default seeded password.</span>
            </div>
          )}

          <Input
            label="Current Password"
            type="password"
            icon={KeyRound}
            required
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <Input
            label="New Password"
            type="password"
            icon={KeyRound}
            placeholder="Minimum 8 characters"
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

          <div className="flex gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => setSettingsOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={passwordForm.formState.isSubmitting}>
              Save Password
            </Button>
          </div>
        </form>
        <div className="mt-5 border-t border-slate-200/70 pt-4">
          <ThemePreferencesSection />
        </div>
      </Modal>

      {/* DELETE CONFIRM DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteBusy}
        variant="danger"
        title={
          deleteTarget?.type === 'single'
            ? `Delete ${deleteTarget.student.name}?`
            : deleteTarget?.status === 'all'
            ? 'Delete ALL Student Records?'
            : 'Delete All Rejected Students?'
        }
        description={
          deleteTarget?.type === 'single'
            ? 'This will permanently remove the student profile from Sahitya Bhavan.'
            : deleteTarget?.status === 'all'
            ? 'This irreversible action will permanently delete EVERY student record across all statuses.'
            : 'This will permanently delete all rejected student requests.'
        }
        confirmLabel="Permanently Delete"
        confirmKeyword={deleteTarget?.type === 'bulk' ? 'DELETE' : ''}
      />
    </div>
  );
}
