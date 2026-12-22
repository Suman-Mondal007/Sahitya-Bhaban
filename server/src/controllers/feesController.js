import crypto from 'crypto';
import { z } from 'zod';
import { MonthlyFee } from '../models/MonthlyFee.js';
import { Notification } from '../models/Notification.js';
import { PaymentProof } from '../models/PaymentProof.js';
import { PaymentSettings } from '../models/PaymentSettings.js';
import { Student } from '../models/Student.js';
import { sendPortalNotificationEmail } from '../services/emailService.js';
import {
  allocatePaymentOldestFirst,
  computeRunningBalance,
  monthKeyFromDate,
  monthsBetweenInclusive,
} from '../services/feeCalculationService.js';
import { storageService } from '../services/storageService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

function parseJsonRecord(val) {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
}

export const updatePaymentSettingsSchema = z.object({
  upiId: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(v), {
      message: 'Enter a valid UPI ID format (e.g., name@bank).',
    })
    .optional()
    .default(''),
  payeeName: z.string().trim().min(2).max(120).optional().default('Sahitya Bhavan'),
  instructions: z.string().trim().max(1000).optional().default(''),
  monthlyFeeByClass: z.preprocess(
    parseJsonRecord,
    z
      .record(
        z.string(),
        z.union([
          z.literal(''),
          z.null(),
          z.coerce.number().min(0).max(50000),
        ])
      )
      .optional()
  ),
});

export const submitProofSchema = z.object({
  monthlyFeeIds: z.union([z.array(z.string()), z.string()]),
  customAmount: z.coerce.number().min(1).optional(),
  transactionId: z.string().trim().max(120).optional().default(''),
  note: z.string().trim().max(400).optional().default(''),
});

export const updateBillingStartSchema = z.object({
  billingStartMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM.'),
});

export const approveProofSchema = z.object({
  approvedAmount: z.coerce.number().min(1).optional(),
  remark: z.string().trim().max(400).optional().default(''),
});

export const rejectProofSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a rejection reason.').max(400),
});

export const bulkApproveProofsSchema = z.object({
  ids: z.array(z.string().regex(/^[a-fA-F0-9]{24}$/)).min(1),
});

export const markMonthlyFeeSchema = z.object({
  status: z.enum(['paid', 'unpaid', 'partial']),
  paidAmount: z.coerce.number().min(0).optional(),
  paymentMode: z.enum(['upi', 'cash', 'other', '']).optional().default('cash'),
  remark: z.string().trim().max(400).optional().default(''),
});

export const generateMonthlyFeesSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM.').optional(),
});

export const remindMonthlyFeesSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM.').optional(),
  class: z.union([z.string(), z.number()]).optional(),
  studentIds: z.array(z.string()).optional(),
  sendEmail: z.boolean().optional().default(false),
});

function getCurrentAcademicYear(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth(); // 0=Jan, 3=Apr
  const startYear = m >= 3 ? y : y - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

function getCurrentMonthKey() {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());
}

function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function makeReceiptNo() {
  return `SB-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

async function getOrCreateSettings() {
  let settings = await PaymentSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await PaymentSettings.create({ key: 'default' });
  }
  return settings;
}

function readFeeFromSettings(settings, studentClass) {
  const key = String(studentClass);
  const map = settings?.monthlyFeeByClass;
  let val;
  if (map && typeof map.get === 'function') {
    val = map.get(key);
  } else if (map && Object.prototype.hasOwnProperty.call(map, key)) {
    val = map[key];
  }
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/**
 * Single source of truth for a class's monthly fee amount.
 * Returns the teacher-configured Number or null if not set yet.
 */
export async function getClassFee(className, existingSettings = null) {
  const settings = existingSettings || (await getOrCreateSettings());
  return readFeeFromSettings(settings, className);
}

function serializeSettings(settings) {
  const feeObj = {};
  if (settings.monthlyFeeByClass instanceof Map) {
    for (const [k, v] of settings.monthlyFeeByClass.entries()) {
      feeObj[k] = v;
    }
  } else if (settings.monthlyFeeByClass) {
    Object.assign(feeObj, settings.monthlyFeeByClass);
  }
  return {
    upiId: settings.upiId || '',
    payeeName: settings.payeeName || 'Sahitya Bhavan',
    qrImage: settings.qrImage || { url: '', publicId: '' },
    instructions: settings.instructions || '',
    monthlyFeeByClass: feeObj,
    updatedAt: settings.updatedAt,
  };
}

/**
 * Generates MonthlyFee rows for all approved students for a given month (idempotent, never duplicates).
 * Skips students whose billingStartMonth is after monthKey.
 */
export async function generateMonthlyFeesForMonth(monthKey = getCurrentMonthKey()) {
  const [y, m] = monthKey.split('-').map(Number);
  const academicYear = m >= 4 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`;
  const dueDate = new Date(y, m - 1, 10, 23, 59, 59);

  const [settings, students] = await Promise.all([
    getOrCreateSettings(),
    Student.find({ status: 'approved' }).select('_id class billingStartMonth approvedAt createdAt'),
  ]);

  const eligibleStudents = students.filter((s) => {
    const start = s.billingStartMonth || monthKeyFromDate(s.approvedAt || s.createdAt || new Date());
    const classFee = readFeeFromSettings(settings, s.class);
    return start <= monthKey && classFee !== null;
  });

  if (eligibleStudents.length === 0) return { created: 0, month: monthKey };

  const ops = eligibleStudents.map((s) => ({
    updateOne: {
      filter: { student: s._id, month: monthKey },
      update: {
        $setOnInsert: {
          student: s._id,
          class: s.class,
          month: monthKey,
          academicYear,
          amount: readFeeFromSettings(settings, s.class),
          status: 'unpaid',
          paidAmount: 0,
          dueDate,
        },
      },
      upsert: true,
    },
  }));

  const result = await MonthlyFee.bulkWrite(ops, { ordered: false });
  return { created: result.upsertedCount || 0, month: monthKey };
}

/**
 * Ensures a student has MonthlyFee rows ONLY from their billingStartMonth up to currentMonth.
 * Never creates dues for months before joining.
 */
async function ensureStudentYearRows(student) {
  const currentMonth = getCurrentMonthKey();
  const billingStartMonth =
    student.billingStartMonth || monthKeyFromDate(student.approvedAt || student.createdAt || new Date());

  if (!student.billingStartMonth) {
    await Student.updateOne(
      { _id: student._id },
      { $set: { billingStartMonth } }
    );
  }

  const settings = await getOrCreateSettings();
  const configuredMonthlyFee = readFeeFromSettings(settings, student.class);

  const months = monthsBetweenInclusive(billingStartMonth, currentMonth);
  if (months.length > 0 && configuredMonthlyFee !== null) {
    const ops = months.map((monthKey) => {
      const [y, m] = monthKey.split('-').map(Number);
      const academicYear = m >= 4 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`;
      return {
        updateOne: {
          filter: { student: student._id, month: monthKey },
          update: {
            $setOnInsert: {
              student: student._id,
              class: student.class,
              month: monthKey,
              academicYear,
              amount: configuredMonthlyFee,
              status: 'unpaid',
              paidAmount: 0,
              dueDate: new Date(y, m - 1, 10, 23, 59, 59),
            },
          },
          upsert: true,
        },
      };
    });

    await MonthlyFee.bulkWrite(ops, { ordered: false });
  }

  const rows = await MonthlyFee.find({
    student: student._id,
    month: { $gte: billingStartMonth },
  })
    .sort({ month: 1 })
    .lean();

  return { rows, billingStartMonth, currentMonth, configuredMonthlyFee };
}

// ==========================================
// STUDENT ENDPOINTS
// ==========================================
export const getStudentMonthlyFees = asyncHandler(async (req, res) => {
  const year = /^\d{4}-\d{2}$/.test(req.query.year || '')
    ? req.query.year
    : getCurrentAcademicYear();

  const { rows, billingStartMonth, currentMonth, configuredMonthlyFee } =
    await ensureStudentYearRows(req.user);

  const running = computeRunningBalance(rows, currentMonth, billingStartMonth);
  const totalAmount = rows.reduce((s, r) => s + (r.amount || 0), 0);
  const paidCount = rows.filter((r) => r.status === 'paid').length;
  const nextUnpaid = rows.find(
    (r) => r.status === 'unpaid' || r.status === 'rejected' || r.status === 'partial'
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Monthly fees loaded.',
    data: {
      academicYear: year,
      billingStartMonth,
      currentMonth,
      monthlyFee: configuredMonthlyFee,
      feeConfigured: configuredMonthlyFee !== null,
      months: rows,
      summary: {
        billingStartMonth,
        previousDue: running.previousDue,
        currentMonthFee: running.currentMonthFee,
        totalPayable: running.totalPayable,
        paidTotal: running.paidTotal,
        totalAmount,
        totalPaid: running.paidTotal,
        totalDue: running.totalPayable,
        paidCount,
        totalMonths: rows.length,
        nextDueDate: nextUnpaid?.dueDate || null,
        nextDueMonth: nextUnpaid?.month || null,
      },
    },
  });
});

export const getStudentPaymentInfo = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSettings();
  const data = serializeSettings(settings);
  const isConfigured = Boolean(data.upiId || data.qrImage?.url);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Payment info loaded.',
    data: { ...data, isConfigured },
  });
});

export const submitStudentPaymentProof = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload a payment screenshot image (JPG, PNG, or WEBP).', 400);
  }

  let feeIds = req.body.monthlyFeeIds;
  if (typeof feeIds === 'string') {
    try {
      feeIds = JSON.parse(feeIds);
    } catch {
      feeIds = feeIds.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!Array.isArray(feeIds) || feeIds.length === 0) {
    throw new AppError('Please select at least one month to pay.', 400);
  }

  const validIds = feeIds.filter((id) => /^[a-fA-F0-9]{24}$/.test(String(id)));
  if (validIds.length === 0) {
    throw new AppError('Invalid month selection.', 400);
  }

  const targetFees = await MonthlyFee.find({
    _id: { $in: validIds },
    student: req.user._id,
  });

  if (targetFees.length !== validIds.length) {
    throw new AppError('One or more selected fee months were not found.', 404);
  }

  const ineligible = targetFees.find(
    (f) => f.status === 'paid' || f.status === 'pending_verification'
  );
  if (ineligible) {
    throw new AppError(
      `Month ${formatMonthLabel(ineligible.month)} is already ${
        ineligible.status === 'paid' ? 'paid' : 'pending verification'
      }.`,
      409
    );
  }

  const computedAmount = targetFees.reduce(
    (sum, f) => sum + Math.max(0, (f.amount || 0) - (f.paidAmount || 0)),
    0
  );
  const requestedCustom = req.body.customAmount ? Number(req.body.customAmount) : null;
  if (requestedCustom !== null && requestedCustom > computedAmount) {
    throw new AppError(
      `Custom amount cannot exceed the total due (₹${computedAmount}).`,
      400
    );
  }
  const finalSubmittedAmount = requestedCustom && requestedCustom > 0 ? requestedCustom : computedAmount;
  if (computedAmount <= 0) {
    throw new AppError('Selected months have no balance due.', 400);
  }

  const saved = await storageService.upload(req.file, 'misc');

  const proof = await PaymentProof.create({
    student: req.user._id,
    class: req.user.class,
    monthlyFeeIds: targetFees.map((f) => f._id),
    months: targetFees.map((f) => f.month).sort(),
    amount: finalSubmittedAmount,
    transactionId: req.body.transactionId || '',
    screenshot: {
      url: saved.url,
      publicId: saved.publicId,
      resourceType: saved.resourceType || 'image',
      bytes: saved.bytes || saved.size || 0,
    },
    note: req.body.note || '',
    status: 'pending',
  });

  await MonthlyFee.updateMany(
    { _id: { $in: targetFees.map((f) => f._id) }, student: req.user._id },
    { $set: { status: 'pending_verification', rejectReason: '' } }
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Payment proof sent to teacher for verification.',
    data: { proof },
  });
});

export const listStudentPaymentProofs = asyncHandler(async (req, res) => {
  const proofs = await PaymentProof.find({ student: req.user._id }).sort({ createdAt: -1 });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Payment history loaded.',
    data: { proofs },
  });
});

export const getStudentFeeReceipt = asyncHandler(async (req, res) => {
  const fee = await MonthlyFee.findOne({ _id: req.params.id, student: req.user._id });
  if (!fee) throw new AppError('Fee record not found.', 404);
  if (fee.status !== 'paid' && fee.status !== 'partial') {
    throw new AppError('Receipt is available only for paid months.', 400);
  }
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Receipt data loaded.',
    data: {
      fee,
      student: { name: req.user.name, class: req.user.class },
    },
  });
});

// ==========================================
// TEACHER ENDPOINTS
// ==========================================
export const getTeacherPaymentSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSettings();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Payment settings loaded.',
    data: serializeSettings(settings),
  });
});

export const updateTeacherPaymentSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings();

  if (req.body.upiId !== undefined) settings.upiId = req.body.upiId;
  if (req.body.payeeName !== undefined) settings.payeeName = req.body.payeeName;
  if (req.body.instructions !== undefined) settings.instructions = req.body.instructions;

  const updatedClassFees = [];
  if (req.body.monthlyFeeByClass && typeof req.body.monthlyFeeByClass === 'object') {
    for (const [cls, rawAmt] of Object.entries(req.body.monthlyFeeByClass)) {
      const clsNum = Number(cls);
      if (clsNum < 1 || clsNum > 12) continue;
      if (rawAmt === '' || rawAmt === null || rawAmt === undefined) {
        settings.monthlyFeeByClass.delete(String(clsNum));
      } else {
        const amt = Number(rawAmt);
        if (Number.isFinite(amt) && amt >= 0) {
          settings.monthlyFeeByClass.set(String(clsNum), amt);
          updatedClassFees.push({ cls: clsNum, amt });
        }
      }
    }
  }

  if (req.file) {
    const oldPublicId = settings.qrImage?.publicId || '';
    const saved = await storageService.upload(req.file, 'misc');
    settings.qrImage = { url: saved.url, publicId: saved.publicId };
    if (oldPublicId) {
      void storageService.delete(oldPublicId, 'image');
    }
  }

  await settings.save();

  // Sync completely unpaid MonthlyFee rows (status: 'unpaid', paidAmount: 0)
  // for every updated class. Never touch paid, partial, or pending_verification rows.
  let updatedUnpaidMonths = 0;
  for (const { cls, amt } of updatedClassFees) {
    const updateRes = await MonthlyFee.updateMany(
      {
        class: cls,
        status: 'unpaid',
        paidAmount: 0,
      },
      { $set: { amount: amt } }
    );
    updatedUnpaidMonths += updateRes.modifiedCount || 0;
  }

  const msg =
    updatedUnpaidMonths > 0
      ? `Payment settings saved. Updated ${updatedUnpaidMonths} unpaid fee month(s).`
      : 'Payment settings saved.';

  return sendSuccess(res, {
    statusCode: 200,
    message: msg,
    data: { ...serializeSettings(settings), updatedUnpaidMonths },
  });
});

export const listTeacherPaymentProofs = asyncHandler(async (req, res) => {
  const { status = 'pending' } = req.query;
  const filter = {};
  if (status && status !== 'all') {
    filter.status = status;
  }

  const [proofs, pendingCount] = await Promise.all([
    PaymentProof.find(filter)
      .sort({ createdAt: -1 })
      .populate('student', 'name class email mobile photo profilePhotoUrl'),
    PaymentProof.countDocuments({ status: 'pending' }),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Payment proofs loaded.',
    data: { proofs, pendingCount },
  });
});

async function approveSingleProofAtomic(proofId, { approvedAmount, remark = '' } = {}) {
  const proof = await PaymentProof.findOneAndUpdate(
    { _id: proofId, status: 'pending' },
    { $set: { status: 'approved', reviewedAt: new Date() } },
    { new: true }
  ).populate('student', 'name email class');

  if (!proof) {
    throw new AppError('Payment proof not found or already reviewed.', 409);
  }

  const receiptNo = makeReceiptNo();
  const finalAmount =
    typeof approvedAmount === 'number' && approvedAmount > 0 ? approvedAmount : proof.amount;
  const isPartial = finalAmount < proof.amount;

  proof.approvedAmount = finalAmount;
  proof.receiptNo = receiptNo;
  await proof.save();

  const fees = await MonthlyFee.find({ _id: { $in: proof.monthlyFeeIds } }).sort({ month: 1 });
  const { allocations } = allocatePaymentOldestFirst(fees, finalAmount);

  for (const alloc of allocations) {
    const fee = fees.find((f) => f._id.toString() === alloc._id.toString());
    if (!fee) continue;
    fee.paidAmount = alloc.nextPaid;
    fee.status = alloc.status;
    fee.paidOn = new Date();
    fee.paymentMode = 'upi';
    fee.receiptNo = receiptNo;
    fee.markedBy = 'proof_approval';
    fee.remark = remark || (isPartial ? `Partial payment approved (₹${finalAmount})` : '');
    fee.rejectReason = '';
    await fee.save();
  }

  const monthLabels = proof.months.map(formatMonthLabel).join(', ');
  if (proof.student?._id) {
    await Notification.create({
      recipientStudent: proof.student._id,
      type: 'fee',
      title: `Fees for ${monthLabels} ${isPartial ? 'partially approved' : 'marked paid'}`,
      message: `Receipt ${receiptNo} · ₹${finalAmount} verified by teacher.`,
      link: '/student/fees',
    });
  }

  return proof;
}

export const approveTeacherPaymentProof = asyncHandler(async (req, res) => {
  const proof = await approveSingleProofAtomic(req.params.id, {
    approvedAmount: req.body.approvedAmount,
    remark: req.body.remark,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Payment approved (Receipt ${proof.receiptNo}).`,
    data: { proof },
  });
});

export const bulkApproveTeacherPaymentProofs = asyncHandler(async (req, res) => {
  let approvedCount = 0;
  for (const id of req.body.ids) {
    try {
      await approveSingleProofAtomic(id);
      approvedCount += 1;
    } catch {
      // Skip already reviewed proofs gracefully
    }
  }
  return sendSuccess(res, {
    statusCode: 200,
    message: `${approvedCount} payment proof(s) approved.`,
    data: { approvedCount },
  });
});

export const rejectTeacherPaymentProof = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const proof = await PaymentProof.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { $set: { status: 'rejected', rejectReason: reason, reviewedAt: new Date() } },
    { new: true }
  ).populate('student', 'name email');

  if (!proof) {
    throw new AppError('Payment proof not found or already reviewed.', 409);
  }

  await MonthlyFee.updateMany(
    { _id: { $in: proof.monthlyFeeIds }, status: 'pending_verification' },
    { $set: { status: 'rejected', rejectReason: reason } }
  );

  const monthLabels = proof.months.map(formatMonthLabel).join(', ');
  if (proof.student?._id) {
    await Notification.create({
      recipientStudent: proof.student._id,
      type: 'fee',
      title: `Payment proof rejected (${monthLabels})`,
      message: `Reason: ${reason}. Please submit a valid payment proof.`,
      link: '/student/fees',
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Payment proof rejected and student notified.',
    data: { proof },
  });
});

export const getTeacherMonthlyFees = asyncHandler(async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '')
    ? req.query.month
    : getCurrentMonthKey();
  const classFilter = req.query.class || 'all';
  const statusFilter = req.query.status || 'all';

  const filter = { month };
  if (classFilter !== 'all' && /^\d+$/.test(String(classFilter))) {
    filter.class = Number(classFilter);
  }
  if (statusFilter !== 'all') {
    filter.status = statusFilter;
  }

  const rows = await MonthlyFee.find(filter)
    .sort({ class: 1, createdAt: 1 })
    .populate('student', 'name class email mobile photo profilePhotoUrl');

  const collected = rows.reduce((s, r) => s + (r.paidAmount || 0), 0);
  const pendingAmount = rows.reduce(
    (s, r) => s + Math.max(0, (r.amount || 0) - (r.paidAmount || 0)),
    0
  );
  const unpaidCount = rows.filter((r) => r.status === 'unpaid' || r.status === 'rejected').length;
  const paidCount = rows.filter((r) => r.status === 'paid').length;
  const pendingVerifCount = rows.filter((r) => r.status === 'pending_verification').length;

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Monthly fee tracker loaded.',
    data: {
      month,
      rows,
      totals: { collected, pendingAmount, unpaidCount, paidCount, pendingVerifCount },
    },
  });
});

export const updateStudentBillingStartMonth = asyncHandler(async (req, res) => {
  const { billingStartMonth } = req.body;
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { $set: { billingStartMonth } },
    { new: true }
  ).select('_id name class billingStartMonth status');

  if (!student) throw new AppError('Student not found.', 404);

  return sendSuccess(res, {
    statusCode: 200,
    message: `Billing start month updated to ${billingStartMonth}.`,
    data: { student },
  });
});

export const updateTeacherMonthlyFeeStatus = asyncHandler(async (req, res) => {
  const fee = await MonthlyFee.findById(req.params.id).populate('student', 'name');
  if (!fee) throw new AppError('Monthly fee record not found.', 404);

  const { status, paidAmount, paymentMode, remark } = req.body;

  if (status === 'paid') {
    fee.status = 'paid';
    fee.paidAmount = fee.amount;
    fee.paidOn = new Date();
    fee.paymentMode = paymentMode || 'cash';
    fee.receiptNo = fee.receiptNo || makeReceiptNo();
    fee.markedBy = 'teacher';
    fee.rejectReason = '';
  } else if (status === 'partial') {
    const amt = typeof paidAmount === 'number' ? paidAmount : Math.round(fee.amount / 2);
    fee.status = amt >= fee.amount ? 'paid' : 'partial';
    fee.paidAmount = Math.min(fee.amount, Math.max(0, amt));
    fee.paidOn = new Date();
    fee.paymentMode = paymentMode || 'cash';
    fee.receiptNo = fee.receiptNo || makeReceiptNo();
    fee.markedBy = 'teacher';
  } else {
    fee.status = 'unpaid';
    fee.paidAmount = 0;
    fee.paidOn = null;
    fee.paymentMode = '';
    fee.receiptNo = '';
    fee.markedBy = 'teacher';
  }

  fee.remark = remark || '';
  await fee.save();

  if (fee.student?._id && status === 'paid') {
    await Notification.create({
      recipientStudent: fee.student._id,
      type: 'fee',
      title: `Fees for ${formatMonthLabel(fee.month)} marked paid`,
      message: `Receipt ${fee.receiptNo} · Marked paid via ${fee.paymentMode.toUpperCase()}.`,
      link: '/student/fees',
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: `Fee status updated to ${fee.status}.`,
    data: { fee },
  });
});

export const triggerGenerateMonthlyFees = asyncHandler(async (req, res) => {
  const month = req.body.month || getCurrentMonthKey();
  const result = await generateMonthlyFeesForMonth(month);
  return sendSuccess(res, {
    statusCode: 200,
    message: `Generated ${result.created} new fee row(s) for ${formatMonthLabel(month)}.`,
    data: result,
  });
});

export const sendMonthlyFeeReminders = asyncHandler(async (req, res) => {
  const month = req.body.month || getCurrentMonthKey();
  const filter = { month, status: { $in: ['unpaid', 'partial', 'rejected'] } };
  if (req.body.class && req.body.class !== 'all') {
    filter.class = Number(req.body.class);
  }
  if (Array.isArray(req.body.studentIds) && req.body.studentIds.length > 0) {
    filter.student = { $in: req.body.studentIds };
  }

  const rows = await MonthlyFee.find(filter).populate('student', 'name email');
  if (rows.length > 0) {
    await Notification.insertMany(
      rows.map((r) => ({
        recipientStudent: r.student._id,
        type: 'fee',
        title: `Fee Reminder: ${formatMonthLabel(month)}`,
        message: `Pending fee of ₹${Math.max(0, r.amount - r.paidAmount)} is due. Pay via UPI/QR.`,
        link: '/student/fees',
      }))
    );

    if (req.body.sendEmail) {
      for (const r of rows) {
        if (r.student?.email) {
          void sendPortalNotificationEmail({
            to: r.student.email,
            studentName: r.student.name,
            subject: `Sahitya Bhavan — Fee Reminder (${formatMonthLabel(month)})`,
            heading: `Fee Reminder for ${formatMonthLabel(month)}`,
            body: `Your monthly fee of <strong>₹${Math.max(0, r.amount - r.paidAmount)}</strong> is pending. Please upload your payment screenshot in the Student Portal.`,
            ctaPath: '/student/fees',
            ctaLabel: 'Pay Fees Now',
          });
        }
      }
    }
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: `Reminder sent to ${rows.length} student(s).`,
    data: { count: rows.length },
  });
});

export const exportTeacherMonthlyFeesCsv = asyncHandler(async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '')
    ? req.query.month
    : getCurrentMonthKey();
  const filter = { month };
  if (req.query.class && req.query.class !== 'all') {
    filter.class = Number(req.query.class);
  }

  const rows = await MonthlyFee.find(filter)
    .sort({ class: 1 })
    .populate('student', 'name mobile fatherName');

  const headers = ['Student', 'Class', 'Father', 'Mobile', 'Month', 'Amount', 'Paid', 'Status', 'Mode', 'Receipt'];
  const csvRows = rows.map((r) => [
    r.student?.name || '',
    `Class ${r.class}`,
    r.student?.fatherName || '',
    r.student?.mobile || '',
    r.month,
    r.amount,
    r.paidAmount,
    r.status,
    r.paymentMode || '',
    r.receiptNo || '',
  ]);
  const csv = [headers, ...csvRows]
    .map((line) => line.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="Fees_${month}.csv"`);
  return res.status(200).send(csv);
});