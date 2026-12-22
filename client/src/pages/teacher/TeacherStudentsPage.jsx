import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  MessageSquare,
  Search,
  Trash2,
  Users,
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
  Select,
  SkeletonCard,
  SkeletonTableRow,
  Textarea,
} from '../../components/ui';
import ClassFilter from '../../components/common/ClassFilter';
import { teacherApi } from '../../services/teacherApi';
import { getErrorMessage } from '../../services/api';

const editStudentSchema = z.object({
  name: z.string().trim().min(2, 'Name required.').max(100),
  class: z.coerce.number().int().min(1).max(10),
  gender: z.enum(['Male', 'Female', 'Other']),
  schoolName: z.string().trim().min(2).max(150),
  fatherName: z.string().trim().min(2).max(100),
  motherName: z.string().trim().max(100).optional().default(''),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile required.'),
  address: z.string().trim().min(5).max(400),
  status: z.enum(['pending', 'approved', 'rejected']),
});

function exportStudentsCsv(students) {
  const headers = ['Name', 'Class', 'Gender', 'School', 'Father', 'Mobile', 'Email', 'Status', 'Fees Due'];
  const rows = students.map((s) => [
    s.name,
    `Class ${s.class}`,
    s.gender,
    s.schoolName,
    s.fatherName,
    s.mobile,
    s.email,
    s.status,
    s.feeDue || 0,
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SahityaBhavan_Students_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function TeacherStudentsPage() {
  const [searchParams] = useSearchParams();
  const initialClass = searchParams.get('class') || 'all';
  const initialSearch = searchParams.get('search') || '';

  const [classFilter, setClassFilter] = useState(initialClass);
  const [statusFilter, setStatusFilter] = useState('approved');
  const [genderFilter, setGenderFilter] = useState('all');
  const [feeFilter, setFeeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);

  const [students, setStudents] = useState([]);
  const [classSummary, setClassSummary] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  // Modals
  const [overviewData, setOverviewData] = useState(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [msgTarget, setMsgTarget] = useState(null);
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const editForm = useForm({ resolver: zodResolver(editStudentSchema) });

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(id);
  }, [searchInput]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await teacherApi.listStudents({
        status: statusFilter,
        class: classFilter,
        gender: genderFilter,
        feeStatus: feeFilter,
        search: debouncedSearch,
        sort: sortBy,
        page,
        limit: 12,
      });
      const data = res.data?.data;
      setStudents(data?.students || []);
      setClassSummary(data?.classSummary || []);
      setPagination(data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load students.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, classFilter, genderFilter, feeFilter, debouncedSearch, sortBy, page]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const openOverview = async (student) => {
    setOverviewOpen(true);
    setLoadingOverview(true);
    setOverviewData({ student });
    try {
      const res = await teacherApi.getStudentOverview(student._id);
      setOverviewData(res.data?.data || { student });
    } catch {
      toast.error('Could not load student summary.');
    } finally {
      setLoadingOverview(false);
    }
  };

  const openEdit = (student) => {
    setEditTarget(student);
    editForm.reset({
      name: student.name,
      class: student.class,
      gender: student.gender,
      schoolName: student.schoolName,
      fatherName: student.fatherName,
      motherName: student.motherName || '',
      mobile: student.mobile,
      address: student.address,
      status: student.status,
    });
  };

  const handleSaveEdit = async (values) => {
    if (!editTarget) return;
    try {
      await teacherApi.updateStudent(editTarget._id, values);
      toast.success('Student details updated.');
      setEditTarget(null);
      await fetchStudents();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update student.'));
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgTarget || !msgTitle.trim() || !msgBody.trim()) {
      toast.error('Enter both title and message.');
      return;
    }
    setSendingMsg(true);
    try {
      await teacherApi.sendQuickMessage(msgTarget._id, {
        title: msgTitle.trim(),
        message: msgBody.trim(),
      });
      toast.success(`Message sent to ${msgTarget.name}.`);
      setMsgTarget(null);
      setMsgTitle('');
      setMsgBody('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not send message.'));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await teacherApi.deleteStudent(deleteTarget._id);
      toast.success(`${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      await fetchStudents();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Delete failed.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-slate-800 sm:text-3xl">
            Students Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse, filter, export, edit, and message students across Class 1 to 12.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={Download}
          disabled={students.length === 0}
          onClick={() => exportStudentsCsv(students)}
        >
          Export CSV
        </Button>
      </div>

      {/* Class Summary Chips */}
      {classSummary.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {classSummary.map((item) => (
            <button
              key={item.class}
              type="button"
              onClick={() => {
                setClassFilter(String(item.class));
                setPage(1);
              }}
              className="rounded-xl border border-white/75 bg-white/65 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              C{item.class}: <span className="font-bold text-blue-600">{item.count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Filters */}
      <GlassCard strong padding="p-4 sm:p-5" className="space-y-4">
        <ClassFilter
          value={classFilter}
          onChange={(val) => {
            setClassFilter(val);
            setPage(1);
          }}
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <Input
              icon={Search}
              placeholder="Search name, mobile, father..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Select
            placeholder=""
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'approved', label: 'Approved' },
              { value: 'pending', label: 'Pending' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'all', label: 'All Status' },
            ]}
          />
          <Select
            placeholder=""
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Genders' },
              { value: 'Male', label: 'Male' },
              { value: 'Female', label: 'Female' },
              { value: 'Other', label: 'Other' },
            ]}
          />
          <Select
            placeholder=""
            value={feeFilter}
            onChange={(e) => {
              setFeeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Fee Status' },
              { value: 'due', label: 'Fees Due' },
              { value: 'paid', label: 'All Clear' },
            ]}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{pagination.total} student(s) found</span>
          <Select
            className="min-h-[36px] py-1 text-xs w-36"
            placeholder=""
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            options={[
              { value: 'name', label: 'Name (A–Z)' },
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
            ]}
          />
        </div>

        {/* Desktop Table */}
        <div className="hidden lg:block overflow-x-auto rounded-2xl border border-white/70 bg-white/55">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-blue-50/50 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Father &amp; Mobile</th>
                <th className="px-4 py-3">Fee Status</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonTableRow key={i} cols={6} />)
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6">
                    <EmptyState
                      icon={Users}
                      title="No students match filters"
                      description="Try changing the class, status, or search term."
                    />
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s._id} className="hover:bg-blue-50/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} src={s.photo?.url || s.profilePhotoUrl || undefined} size="sm" />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 truncate">{s.name}</p>
                          <p className="text-xs text-slate-500 truncate">{s.schoolName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-700">Class {s.class}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800 font-medium">{s.fatherName}</p>
                      <p className="text-xs text-slate-500">{s.mobile}</p>
                    </td>
                    <td className="px-4 py-3">
                      {s.feeDue > 0 ? (
                        <Badge variant="pending">Due ₹{s.feeDue}</Badge>
                      ) : (
                        <Badge variant="approved">Clear</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.status} dot className="capitalize">
                        {s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openOverview(s)}
                          title="View profile"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          title="Edit student"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-blue-600 hover:text-white"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMsgTarget(s);
                            setMsgTitle('');
                            setMsgBody('');
                          }}
                          title="Send quick message"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          title="Delete student"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 lg:hidden">
          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : students.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No students match filters"
              description="Try changing the class, status, or search term."
            />
          ) : (
            students.map((s) => (
              <GlassCard key={s._id} padding="p-4" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={s.name} src={s.photo?.url || s.profilePhotoUrl || undefined} size="md" />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{s.name}</p>
                      <p className="text-xs font-semibold text-blue-600">
                        Class {s.class} &middot; {s.mobile}
                      </p>
                    </div>
                  </div>
                  <Badge variant={s.status} dot className="capitalize shrink-0">
                    {s.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                  <span>Father: <strong>{s.fatherName}</strong></span>
                  {s.feeDue > 0 ? (
                    <Badge variant="pending">Due ₹{s.feeDue}</Badge>
                  ) : (
                    <Badge variant="approved">Fees Clear</Badge>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" icon={Eye} onClick={() => openOverview(s)}>
                    View
                  </Button>
                  <Button size="sm" variant="secondary" icon={Edit3} onClick={() => openEdit(s)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={MessageSquare}
                    onClick={() => {
                      setMsgTarget(s);
                      setMsgTitle('');
                      setMsgBody('');
                    }}
                  >
                    Message
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    className="text-rose-600"
                    onClick={() => setDeleteTarget(s)}
                  >
                    Delete
                  </Button>
                </div>
              </GlassCard>
            ))
          )}
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-slate-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={ChevronLeft}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={ChevronRight}
                iconPosition="right"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </GlassCard>

      {/* View Profile Modal */}
      <Modal
        isOpen={overviewOpen}
        onClose={() => setOverviewOpen(false)}
        title={overviewData?.student?.name || 'Student Profile'}
        subtitle={
          overviewData?.student
            ? `Class ${overviewData.student.class} · ${overviewData.student.schoolName}`
            : ''
        }
        size="lg"
      >
        {overviewData?.student && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-blue-50/70 p-3 text-center">
                <p className="text-[11px] font-bold uppercase text-slate-500">Attendance</p>
                <p className="mt-1 text-lg font-extrabold text-blue-700">
                  {loadingOverview
                    ? '...'
                    : overviewData.attendance?.percentage === null ||
                      overviewData.attendance?.percentage === undefined
                    ? '—'
                    : `${overviewData.attendance.percentage}%`}
                </p>
              </div>
              <div className="rounded-2xl bg-amber-50/70 p-3 text-center">
                <p className="text-[11px] font-bold uppercase text-slate-500">Fees Due</p>
                <p className="mt-1 text-lg font-extrabold text-amber-700">
                  {loadingOverview ? '...' : `₹${overviewData.fees?.totalDue || 0}`}
                </p>
              </div>
              <div className="rounded-2xl bg-indigo-50/70 p-3 text-center">
                <p className="text-[11px] font-bold uppercase text-slate-500">Doubts</p>
                <p className="mt-1 text-lg font-extrabold text-indigo-700">
                  {loadingOverview ? '...' : overviewData.doubtsCount || 0}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 p-3 text-center">
                <p className="text-[11px] font-bold uppercase text-slate-500">Exams</p>
                <p className="mt-1 text-lg font-extrabold text-emerald-700">
                  {loadingOverview ? '...' : overviewData.results?.length || 0}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
              <p className="rounded-xl bg-white/70 p-3 border border-slate-100">
                <strong className="text-slate-500 text-xs block">Father&apos;s Name</strong>
                {overviewData.student.fatherName}
              </p>
              <p className="rounded-xl bg-white/70 p-3 border border-slate-100">
                <strong className="text-slate-500 text-xs block">Mobile</strong>
                {overviewData.student.mobile}
              </p>
              <p className="rounded-xl bg-white/70 p-3 border border-slate-100">
                <strong className="text-slate-500 text-xs block">Email</strong>
                {overviewData.student.email}
              </p>
              <p className="rounded-xl bg-white/70 p-3 border border-slate-100">
                <strong className="text-slate-500 text-xs block">Gender</strong>
                {overviewData.student.gender}
              </p>
              <p className="rounded-xl bg-white/70 p-3 border border-slate-100 sm:col-span-2">
                <strong className="text-slate-500 text-xs block">Address</strong>
                {overviewData.student.address}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Student Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Student Details"
        size="lg"
      >
        <form onSubmit={editForm.handleSubmit(handleSaveEdit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Full Name" error={editForm.formState.errors.name?.message} {...editForm.register('name')} />
            <Select
              label="Class"
              options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Class ${i + 1}` }))}
              {...editForm.register('class')}
            />
            <Select
              label="Gender"
              options={['Male', 'Female', 'Other'].map((g) => ({ value: g, label: g }))}
              {...editForm.register('gender')}
            />
            <Select
              label="Status"
              options={[
                { value: 'approved', label: 'Approved' },
                { value: 'pending', label: 'Pending' },
                { value: 'rejected', label: 'Rejected' },
              ]}
              {...editForm.register('status')}
            />
            <Input label="School Name" {...editForm.register('schoolName')} />
            <Input label="Father's Name" {...editForm.register('fatherName')} />
            <Input label="Mother's Name" {...editForm.register('motherName')} />
            <Input label="Mobile" error={editForm.formState.errors.mobile?.message} {...editForm.register('mobile')} />
          </div>
          <Textarea label="Address" rows={2} {...editForm.register('address')} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={editForm.formState.isSubmitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Message Modal */}
      <Modal
        isOpen={Boolean(msgTarget)}
        onClose={() => setMsgTarget(null)}
        title={`Message ${msgTarget?.name || 'Student'}`}
        subtitle="Sends an instant in-app notification."
        size="sm"
      >
        <form onSubmit={handleSendMessage} className="space-y-3.5">
          <Input
            label="Title"
            required
            value={msgTitle}
            onChange={(e) => setMsgTitle(e.target.value)}
            placeholder="e.g., Bring Geometry Box"
          />
          <Textarea
            label="Message"
            required
            rows={3}
            value={msgBody}
            onChange={(e) => setMsgBody(e.target.value)}
            placeholder="Write a quick note..."
          />
          <Button type="submit" fullWidth loading={sendingMsg}>
            Send Message
          </Button>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        variant="danger"
        title={`Delete ${deleteTarget?.name || 'student'}?`}
        description="This permanently removes the student record."
        confirmLabel="Delete"
      />
    </div>
  );
}
