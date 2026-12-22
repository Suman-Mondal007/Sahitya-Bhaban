import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Receipt,
  Smartphone,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  GlassCard,
  Input,
  Modal,
  SkeletonCard,
  SuccessTick,
  Textarea,
} from '../../components/ui';
import ImagePicker from '../../components/common/ImagePicker';
import { studentApi } from '../../services/studentApi';
import { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { generateFeeReceiptPdf } from '../../utils/feeReceiptPdf';
import { getMediaUrl, optimizedUrl } from '../../utils/cloudinaryUrl';

function formatMonthLong(monthKey) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function formatMonthShort(monthKey) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

function buildCalendarYearMonths(year, backendMonths = [], defaultAmount = 0) {
  const targetYear = Number(year) || new Date().getFullYear();
  const byMonth = new Map(backendMonths.map((item) => [item.month, item]));

  return Array.from({ length: 12 }, (_, idx) => {
    const monthKey = `${targetYear}-${String(idx + 1).padStart(2, '0')}`;
    const existing = byMonth.get(monthKey);
    if (existing) {
      return {
        ...existing,
        _id: existing._id || monthKey,
        month: monthKey,
      };
    }
    return {
      _id: monthKey,
      month: monthKey,
      amount: defaultAmount,
      paidAmount: 0,
      status: 'unpaid',
      isSynthetic: true,
    };
  });
}

function ProgressRing({ percent = 0 }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
      <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          className="text-blue-100 dark:text-white/10"
        />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="url(#sbFeeGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
        <defs>
          <linearGradient id="sbFeeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-sm font-extrabold text-slate-800 dark:text-slate-100">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

export default function StudentFeesPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [academicYear, setAcademicYear] = useState('');
  const [currentMonth, setCurrentMonth] = useState('');
  const [rawBackendMonths, setRawBackendMonths] = useState([]);
  const [defaultFeeAmount, setDefaultFeeAmount] = useState(0);
  const [feeConfigured, setFeeConfigured] = useState(true);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [summary, setSummary] = useState({
    totalAmount: 0,
    totalPaid: 0,
    totalDue: 0,
    paidCount: 0,
    totalMonths: 12,
    nextDueDate: null,
    nextDueMonth: null,
  });
  const [proofs, setProofs] = useState([]);
  const [paymentInfo, setPaymentInfo] = useState({ isConfigured: false });
  const [legacyRecords, setLegacyRecords] = useState([]);

  // Lightbox
  const [lightboxUrl, setLightboxUrl] = useState(null);

  // Pay Fees 3-step modal
  const [payOpen, setPayOpen] = useState(false);
  const [payStep, setPayStep] = useState(1); // 1=select months, 2=QR/UPI, 3=upload proof, 4=success
  const [selectedFeeIds, setSelectedFeeIds] = useState([]);
  const [screenshotFiles, setScreenshotFiles] = useState([]);
  const [utr, setUtr] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [monthlyRes, infoRes, proofsRes, legacyRes] = await Promise.all([
        studentApi.getMonthlyFees(),
        studentApi.getPaymentInfo(),
        studentApi.listPaymentProofs(),
        studentApi.listFees().catch(() => null),
      ]);
      const mData = monthlyRes.data?.data || {};
      const nowYear = new Date().getFullYear();
      const rawMonths = Array.isArray(mData.months) ? mData.months : [];
      const configured =
        typeof mData.feeConfigured === 'boolean' ? mData.feeConfigured : mData.monthlyFee !== null;
      const serverMonthlyFee =
        mData.monthlyFee !== undefined && mData.monthlyFee !== null
          ? Number(mData.monthlyFee)
          : null;

      setAcademicYear(mData.academicYear || String(nowYear));
      setCurrentMonth(
        mData.currentMonth ||
          `${nowYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
      );
      setRawBackendMonths(rawMonths);
      setFeeConfigured(configured && serverMonthlyFee !== null);
      setDefaultFeeAmount(serverMonthlyFee ?? 0);
      setSelectedYear(nowYear);
      setSummary(
        mData.summary || {
          totalAmount: 0,
          totalPaid: 0,
          totalDue: 0,
          paidCount: 0,
          totalMonths: 12,
          nextDueDate: null,
          nextDueMonth: null,
        }
      );
      setPaymentInfo(infoRes.data?.data || { isConfigured: false });
      setProofs(proofsRes.data?.data?.proofs || []);
      setLegacyRecords(legacyRes?.data?.data?.records || []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load fee details.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Refetch on tab/window focus so teacher fee updates appear immediately
  useEffect(() => {
    const onFocus = () => loadAll();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadAll]);

  const yearOptions = useMemo(() => {
    const nowYear = new Date().getFullYear();
    const years = new Set([nowYear - 1, nowYear, nowYear + 1, nowYear + 2, nowYear + 3]);
    rawBackendMonths.forEach((m) => {
      const y = Number(String(m.month || '').split('-')[0]);
      if (y) years.add(y);
    });
    proofs.forEach((p) => {
      (p.months || []).forEach((mk) => {
        const y = Number(String(mk || '').split('-')[0]);
        if (y) years.add(y);
      });
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [rawBackendMonths, proofs]);

  const months = useMemo(
    () => buildCalendarYearMonths(selectedYear, rawBackendMonths, defaultFeeAmount),
    [selectedYear, rawBackendMonths, defaultFeeAmount]
  );

  // Keep a lookup of all months across years so multi-year selections stay accurate
  const allKnownMonths = useMemo(() => {
    const map = new Map();
    yearOptions.forEach((y) => {
      buildCalendarYearMonths(y, rawBackendMonths, defaultFeeAmount).forEach((m) => {
        map.set(m._id, m);
      });
    });
    return map;
  }, [yearOptions, rawBackendMonths, defaultFeeAmount]);

  const selectedMonths = useMemo(
    () => selectedFeeIds.map((id) => allKnownMonths.get(id)).filter(Boolean),
    [selectedFeeIds, allKnownMonths]
  );

  const selectedTotal = useMemo(
    () =>
      selectedMonths.reduce(
        (sum, m) => sum + Math.max(0, (m.amount || 0) - (m.paidAmount || 0)),
        0
      ),
    [selectedMonths]
  );

  const openPayModal = (preselectId = null) => {
    const nowYear = new Date().getFullYear();
    setSelectedYear(nowYear);

    const currentYearMonths = buildCalendarYearMonths(
      nowYear,
      rawBackendMonths,
      defaultFeeAmount
    );
    const currentYearPayable = currentYearMonths.filter(
      (m) =>
        m.status === 'unpaid' ||
        m.status === 'rejected' ||
        m.status === 'partial'
    );

    if (preselectId) {
      setSelectedFeeIds([preselectId]);
    } else if (currentYearPayable.length > 0) {
      const dueNow =
        currentYearPayable.find((m) => m.month === currentMonth) ||
        currentYearPayable.find((m) => m.month <= currentMonth) ||
        currentYearPayable[0];
      setSelectedFeeIds(dueNow ? [dueNow._id] : []);
    } else {
      setSelectedFeeIds([]);
    }
    setPayStep(1);
    setScreenshotFiles([]);
    setUtr('');
    setNote('');
    setUploadProgress(0);
    setPayOpen(true);
  };

  const toggleMonthId = (id) => {
    setSelectedFeeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const qrRawUrl = getMediaUrl(paymentInfo?.qrImage?.url);
  const upiDeepLink = useMemo(() => {
    if (!paymentInfo?.upiId || selectedTotal <= 0) return '';
    const tn = `Fees ${selectedMonths.map((m) => formatMonthShort(m.month)).join(', ')}`;
    return `upi://pay?pa=${encodeURIComponent(paymentInfo.upiId)}&pn=${encodeURIComponent(
      paymentInfo.payeeName || 'Sahitya Bhavan'
    )}&am=${encodeURIComponent(String(selectedTotal))}&cu=INR&tn=${encodeURIComponent(tn)}`;
  }, [paymentInfo, selectedTotal, selectedMonths]);

  const handleCopyUpi = () => {
    if (!paymentInfo?.upiId) return;
    navigator.clipboard?.writeText(paymentInfo.upiId);
    toast.success('UPI ID copied');
  };

  const handleDownloadQr = () => {
    if (!qrRawUrl) return;
    const a = document.createElement('a');
    a.href = qrRawUrl;
    a.download = 'SahityaBhavan_UPI_QR.png';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (selectedFeeIds.length === 0) {
      toast.error('Please select at least one month.');
      return;
    }
    if (!screenshotFiles[0]?.file) {
      toast.error('Please upload your payment screenshot.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const realFeeIds = selectedMonths
        .filter((m) => !m.isSynthetic && m._id !== m.month)
        .map((m) => m._id);
      const monthKeys = selectedMonths.map((m) => m.month);

      const formData = new FormData();
      formData.append('year', String(selectedYear));
      formData.append(
        'monthlyFeeIds',
        JSON.stringify(realFeeIds.length > 0 ? realFeeIds : monthKeys)
      );
      formData.append('months', JSON.stringify(monthKeys));
      formData.append('amount', String(selectedTotal));
      formData.append('transactionId', utr.trim());
      formData.append('note', note.trim());
      formData.append('screenshot', screenshotFiles[0].file);

      await studentApi.submitPaymentProof(formData, {
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      setPayStep(4);
      toast.success('Payment proof sent to teacher!');
      loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not submit payment proof.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadProofReceipt = async (proof) => {
    generateFeeReceiptPdf({
      record: {
        title: `Fees: ${(proof.months || []).map(formatMonthShort).join(', ')}`,
        amountDue: proof.amount,
        amountPaid: proof.approvedAmount || proof.amount,
        dueDate: proof.reviewedAt || proof.createdAt,
        status: 'paid',
      },
      payment: {
        amount: proof.approvedAmount || proof.amount,
        method: 'upi',
        receiptNumber: proof.receiptNo || 'SB-RECEIPT',
        paidAt: proof.reviewedAt || proof.createdAt,
      },
      studentName: user?.name,
      studentClass: user?.class,
    });
  };

  const paidPercent =
    summary.totalMonths > 0 ? (summary.paidCount / summary.totalMonths) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-slate-800 dark:text-slate-100 sm:text-3xl">
            Fees &amp; Payments
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Calendar Year {academicYear || new Date().getFullYear()} (Jan–Dec) · Pay fees by selecting month(s), upload proof, and download receipts.
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 ring-1 ring-blue-200/70 dark:bg-blue-500/15 dark:text-blue-200 dark:ring-blue-400/20">
            {feeConfigured
              ? `Monthly fee: ₹${Number(defaultFeeAmount).toLocaleString('en-IN')} (Class ${user?.class || '—'})`
              : 'Fee not set by teacher yet'}
          </p>
        </div>
        <Button
          size="lg"
          icon={Wallet}
          disabled={!feeConfigured && !(summary.totalPayable > 0)}
          onClick={() => openPayModal()}
          className="shadow-lg shadow-blue-500/25"
        >
          Pay Fees
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <>
          {/* Summary Header with Progress Ring */}
          <GlassCard strong rounded="3xl" padding="p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <ProgressRing percent={paidPercent} />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Yearly Fee Progress
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-slate-800 dark:text-slate-100">
                    {summary.paidCount} / {summary.totalMonths} months paid
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {summary.nextDueMonth
                      ? `Next due: ${formatMonthLong(summary.nextDueMonth)}`
                      : 'All months cleared!'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-blue-50/90 px-4 py-3 ring-1 ring-blue-200/60 dark:bg-blue-500/15 dark:ring-blue-400/20">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">
                    Total Payable Now
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-blue-800 dark:text-blue-200">
                    {(summary.totalPayable ?? summary.totalDue ?? 0) > 0
                      ? `₹${(summary.totalPayable ?? summary.totalDue).toLocaleString('en-IN')}`
                      : 'All clear'}
                  </p>
                </div>
                <div className="rounded-2xl bg-rose-50/80 px-4 py-3 dark:bg-rose-500/10">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                    Previous Dues
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-rose-800 dark:text-rose-200">
                    ₹{(summary.previousDue || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-2xl bg-amber-50/80 px-4 py-3 dark:bg-amber-500/10">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    This Month
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-amber-800 dark:text-amber-200">
                    ₹{(summary.currentMonthFee || 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50/80 px-4 py-3 dark:bg-emerald-500/10">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Paid So Far
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-emerald-800 dark:text-emerald-200">
                    ₹{(summary.paidTotal ?? summary.totalPaid ?? 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
            {summary.billingStartMonth && (
              <p className="mt-3 border-t border-slate-200/60 pt-2.5 text-xs font-medium text-slate-500 dark:border-white/10 dark:text-slate-400">
                Billing started from <span className="font-bold text-slate-700 dark:text-slate-200">{formatMonthLong(summary.billingStartMonth)}</span>. Unpaid amounts automatically carry forward.
              </p>
            )}
          </GlassCard>

          {/* Payment Proof History */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Payment History
              </h2>
            </div>

            {proofs.length === 0 ? (
              <GlassCard padding="p-5" className="text-center text-sm text-slate-500 dark:text-slate-400">
                Your submitted UPI screenshots, confirmed payments with dates, and receipts will appear here.
              </GlassCard>
            ) : (
              <div className="space-y-3">
                {proofs.map((proof) => {
                  const rawUrl = getMediaUrl(proof.screenshot?.url);
                  const thumb = optimizedUrl(rawUrl, { w: 200, h: 200, crop: 'fill' }) || rawUrl;
                  const isApproved = proof.status === 'approved';
                  const isRejected = proof.status === 'rejected';
                  const badgeVariant = isApproved
                    ? 'approved'
                    : isRejected
                    ? 'rejected'
                    : 'primary';
                  const badgeLabel = isApproved
                    ? 'Successful Payment'
                    : isRejected
                    ? 'Rejected'
                    : 'Pending Verification';
                  const confirmedDate = proof.reviewedAt || proof.paidAt || proof.updatedAt;

                  return (
                    <GlassCard key={proof._id} strong padding="p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3">
                          {rawUrl && (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(rawUrl)}
                              className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/80 bg-slate-100 dark:border-white/15"
                            >
                              <img
                                src={thumb}
                                alt="Submitted proof"
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
                                <Eye className="h-4 w-4 text-white" />
                              </span>
                            </button>
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-800 dark:text-slate-100">
                                ₹{proof.approvedAmount || proof.amount}
                              </span>
                              <Badge variant={badgeVariant} dot>
                                {badgeLabel}
                              </Badge>
                            </div>
                            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                              {(proof.months || []).map(formatMonthLong).join(', ')}
                            </p>
                            {isApproved && confirmedDate && (
                              <p className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirmed on {new Date(confirmedDate).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'long',
                                  year: 'numeric',
                                })}
                              </p>
                            )}
                            {!isApproved && !isRejected && (
                              <p className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                                <Clock className="h-3.5 w-3.5" />
                                Waiting for teacher confirmation
                              </p>
                            )}
                            <p className="text-[11px] text-slate-500">
                              Submitted {new Date(proof.createdAt).toLocaleString('en-IN')}
                              {proof.transactionId && ` · UTR: ${proof.transactionId}`}
                            </p>
                            {proof.rejectReason && (
                              <p className="text-xs text-rose-600 dark:text-rose-400">
                                Reason: {proof.rejectReason}
                              </p>
                            )}
                          </div>
                        </div>

                        {isApproved && (
                          <Button
                            size="sm"
                            variant="outline"
                            icon={Download}
                            onClick={() => handleDownloadProofReceipt(proof)}
                          >
                            Download Receipt
                          </Button>
                        )}
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            )}
          </div>

          {/* Legacy Invoices (kept read-only if any exist) */}
          {legacyRecords.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Previous Invoices
              </h2>
              <div className="space-y-2.5">
                {legacyRecords.map((rec) => (
                  <GlassCard
                    key={rec._id}
                    padding="p-4"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{rec.title}</p>
                      <p className="text-xs text-slate-500">
                        Paid ₹{rec.amountPaid} / ₹{rec.amountDue}
                      </p>
                    </div>
                    {rec.payments?.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        icon={Download}
                        onClick={() =>
                          generateFeeReceiptPdf({
                            record: rec,
                            payment: rec.payments[rec.payments.length - 1],
                            studentName: user?.name,
                            studentClass: user?.class,
                          })
                        }
                      >
                        Receipt PDF
                      </Button>
                    )}
                  </GlassCard>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* 3-Step Pay Fees Modal */}
      <Modal
        isOpen={payOpen}
        onClose={() => !submitting && setPayOpen(false)}
        title={payStep === 4 ? 'Submitted Successfully!' : 'Pay Fees'}
        subtitle={payStep < 4 ? `Step ${payStep} of 3` : ''}
        size="md"
      >
        {payStep === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Select the month(s) (January – December) you are paying for:
              </p>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Year</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  aria-label="Select fee year"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-slate-800 dark:text-slate-100"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {months.map((m) => {
                const isPaid = m.status === 'paid';
                const isPendingVerif = m.status === 'pending_verification';
                const disabled = isPaid || isPendingVerif;
                const due = Math.max(0, (m.amount || 0) - (m.paidAmount || 0));
                const checked = selectedFeeIds.includes(m._id);

                return (
                  <label
                    key={m._id}
                    className={`flex items-center justify-between rounded-2xl border p-3 transition ${
                      disabled
                        ? 'cursor-not-allowed border-slate-200/70 bg-slate-100/70 opacity-70 dark:border-white/10 dark:bg-white/5'
                        : checked
                        ? 'cursor-pointer border-blue-500 bg-blue-50/70 dark:bg-blue-500/15'
                        : 'cursor-pointer border-slate-200 bg-white/60 hover:border-blue-300 dark:border-white/10 dark:bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        className="h-4 w-4 shrink-0 rounded accent-blue-600"
                        checked={checked}
                        onChange={() => toggleMonthId(m._id)}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                          {formatMonthLong(m.month)}
                        </p>
                        {isPaid && (
                          <p className="text-[11px] font-semibold text-emerald-600">Paid</p>
                        )}
                        {isPendingVerif && (
                          <p className="text-[11px] font-semibold text-blue-600">Pending</p>
                        )}
                        {m.status === 'rejected' && (
                          <p className="text-[11px] text-rose-600">Rejected — pay again</p>
                        )}
                      </div>
                    </div>
                    {!isPaid && !isPendingVerif && due > 0 && (
                      <span className="ml-2 shrink-0 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                        ₹{due}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-blue-50/80 px-4 py-3 dark:bg-blue-500/10">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Total Payable ({selectedMonths.length} month{selectedMonths.length === 1 ? '' : 's'})
              </span>
              <span className="text-xl font-extrabold text-blue-700 dark:text-blue-300">
                ₹{selectedTotal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPayOpen(false)}>
                Cancel
              </Button>
              <Button
                iconRight={ArrowRight}
                disabled={selectedFeeIds.length === 0}
                onClick={() => setPayStep(2)}
              >
                Continue to Pay
              </Button>
            </div>
          </div>
        )}

        {payStep === 2 && (
          <div className="space-y-4">
            {!paymentInfo?.isConfigured ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center dark:border-amber-500/20 dark:bg-amber-500/10">
                <XCircle className="mx-auto mb-2 h-8 w-8 text-amber-600" />
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  Payment details not set
                </p>
                <p className="mt-1 text-xs text-amber-800/80 dark:text-amber-200/80">
                  Please contact your teacher for UPI/QR payment details.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-center">
                <div className="rounded-2xl bg-gradient-to-br from-blue-50/80 to-white p-4 dark:from-slate-800 dark:to-slate-900">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {paymentInfo.payeeName || 'Sahitya Bhavan'}
                  </p>
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Pay ₹{selectedTotal.toLocaleString('en-IN')} for{' '}
                    {selectedMonths.map((m) => formatMonthShort(m.month)).join(', ')}
                  </p>

                  {qrRawUrl && (
                    <div className="my-3 flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(qrRawUrl)}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
                        title="Tap to enlarge QR"
                      >
                        <img
                          src={qrRawUrl}
                          alt="Teacher UPI QR Code"
                          className="h-44 w-44 object-contain"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadQr}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        <Download className="h-3.5 w-3.5" /> Download QR
                      </button>
                    </div>
                  )}

                  {paymentInfo.upiId && (
                    <div className="mx-auto flex max-w-xs items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-slate-800">
                      <span className="truncate font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {paymentInfo.upiId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-600 hover:bg-blue-100 dark:bg-blue-500/20 dark:text-blue-300"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                  )}

                  {/* Mobile-only UPI Deep Link */}
                  {upiDeepLink && (
                    <a
                      href={upiDeepLink}
                      className="mt-3 inline-flex min-h-[44px] w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 md:hidden"
                    >
                      <Smartphone className="h-4 w-4" />
                      Pay with UPI App
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {paymentInfo.instructions && (
                    <p className="mt-3 rounded-xl bg-amber-50 p-2.5 text-left text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                      {paymentInfo.instructions}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between gap-2">
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setPayStep(1)}>
                Back
              </Button>
              <Button
                iconRight={Upload}
                disabled={!paymentInfo?.isConfigured}
                onClick={() => setPayStep(3)}
              >
                I Have Paid — Upload Screenshot
              </Button>
            </div>
          </div>
        )}

        {payStep === 3 && (
          <form onSubmit={handleSubmitProof} className="space-y-4">
            <div className="rounded-xl bg-blue-50/70 px-3.5 py-2 text-xs font-semibold text-blue-800 dark:bg-blue-500/10 dark:text-blue-200">
              Paying ₹{selectedTotal} · {selectedMonths.map((m) => formatMonthShort(m.month)).join(', ')}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                Payment Screenshot <span className="text-rose-500">*</span>
              </label>
              <ImagePicker
                maxFiles={1}
                value={screenshotFiles}
                onChange={setScreenshotFiles}
                helperText="Upload a clear screenshot showing amount & transaction status (max 5MB)."
              />
            </div>

            <Input
              label="UTR / Transaction ID (optional)"
              placeholder="e.g., 423512345678"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
            />
            <Textarea
              label="Note for teacher (optional)"
              rows={2}
              placeholder="Any extra detail..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            {submitting && uploadProgress > 0 && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-right text-[11px] font-semibold text-blue-600">
                  Uploading... {uploadProgress}%
                </p>
              </div>
            )}

            <div className="flex justify-between gap-2">
              <Button
                type="button"
                variant="secondary"
                icon={ArrowLeft}
                disabled={submitting}
                onClick={() => setPayStep(2)}
              >
                Back
              </Button>
              <Button type="submit" loading={submitting} icon={CheckCircle2}>
                Submit Proof
              </Button>
            </div>
          </form>
        )}

        {payStep === 4 && (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <SuccessTick />
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Sent to teacher for verification
            </h3>
            <p className="max-w-xs text-sm text-slate-600 dark:text-slate-400">
              Selected month(s) are now awaiting teacher confirmation. Once confirmed, they will appear as a successful payment with date in your history.
            </p>
            <Button onClick={() => setPayOpen(false)} className="mt-2">
              Done
            </Button>
          </div>
        )}
      </Modal>

      {/* Lightbox */}
      <Modal
        isOpen={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title="Image Preview"
        size="lg"
      >
        {lightboxUrl && (
          <div className="flex justify-center">
            <img
              src={lightboxUrl}
              alt="Preview"
              className="max-h-[70vh] w-auto rounded-2xl object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}