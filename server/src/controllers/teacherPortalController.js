import crypto from 'crypto';
import { Attendance } from '../models/Attendance.js';
import { ChangeRequest } from '../models/ChangeRequest.js';
import { Doubt } from '../models/Doubt.js';
import { FeeRecord } from '../models/FeeRecord.js';
import { Homework } from '../models/Homework.js';
import { HomeworkSubmission } from '../models/HomeworkSubmission.js';
import { MockTest } from '../models/MockTest.js';
import { Note } from '../models/Note.js';
import { Notice } from '../models/Notice.js';
import { Notification } from '../models/Notification.js';
import { Result } from '../models/Result.js';
import { Student } from '../models/Student.js';
import { TestAttempt } from '../models/TestAttempt.js';
import { Timetable } from '../models/Timetable.js';
import { sendPortalNotificationEmail } from '../services/emailService.js';
import { storageService } from '../services/storageService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBool(val) {
  return val === true || val === 'true' || val === '1';
}

function calculateGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'Needs Improvement';
}

// ==========================================
// TEACHER DOUBTS INBOX
// ==========================================
export const listTeacherDoubts = asyncHandler(async (req, res) => {
  const { status = 'all', class: classFilter = 'all', subject = 'all', search = '', page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));

  const filter = {};
  if (status === 'pending') {
    filter.status = { $in: ['pending', 'reopened'] };
  } else if (status === 'solved') {
    filter.status = 'solved';
  }
  if (classFilter !== 'all' && /^\d+$/.test(String(classFilter))) {
    filter.class = Number(classFilter);
  }
  if (subject && subject !== 'all') {
    filter.subject = subject;
  }
  if (search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: pattern }, { subject: pattern }, { description: pattern }];
  }

  const [doubts, total, unreadCount] = await Promise.all([
    Doubt.find(filter)
      .sort({ teacherSeen: 1, updatedAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('student', 'name class email mobile profilePhotoUrl'),
    Doubt.countDocuments(filter),
    Doubt.countDocuments({ status: { $in: ['pending', 'reopened'] } }),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doubts inbox loaded.',
    data: {
      doubts,
      unreadCount,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getTeacherDoubtDetail = asyncHandler(async (req, res) => {
  const doubt = await Doubt.findById(req.params.id).populate(
    'student',
    'name class email mobile schoolName profilePhotoUrl'
  );
  if (!doubt) throw new AppError('Doubt not found.', 404);

  if (!doubt.teacherSeen) {
    doubt.teacherSeen = true;
    await doubt.save();
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Doubt loaded.',
    data: { doubt },
  });
});

export const replyTeacherDoubt = asyncHandler(async (req, res) => {
  const doubt = await Doubt.findById(req.params.id).populate(
    'student',
    'name email preferences'
  );
  if (!doubt) throw new AppError('Doubt not found.', 404);

  const text = (req.body.text || '').trim();
  const link = (req.body.link || '').trim();
  const markSolved = req.body.markSolved === undefined ? true : parseBool(req.body.markSolved);

  const imageFiles = req.files?.images || [];
  const audioFile = req.files?.audio?.[0] || null;

  for (const img of imageFiles) {
    if (img.size > 5 * 1024 * 1024) {
      throw new AppError('Each image must be 5MB or smaller.', 400);
    }
  }

  if (!text && imageFiles.length === 0 && !audioFile && !link) {
    throw new AppError('Please provide a text reply, image, voice note, or reference link.', 400);
  }

  const savedImages = await storageService.saveFiles(imageFiles, 'doubts/images');
  const savedAudio = audioFile ? await storageService.saveFile(audioFile, 'doubts/audio') : null;

  const imageMeta = savedImages.map((f) => ({
    url: f.url,
    publicId: f.publicId,
    resourceType: f.resourceType || 'image',
    bytes: f.bytes || f.size || 0,
    name: f.name || '',
  }));
  const audioMeta = savedAudio
    ? {
        url: savedAudio.url,
        publicId: savedAudio.publicId,
        resourceType: savedAudio.resourceType || 'video',
        bytes: savedAudio.bytes || savedAudio.size || 0,
      }
    : { url: '', publicId: '', resourceType: 'video', bytes: 0 };

  doubt.messages.push({
    sender: 'teacher',
    text,
    images: imageMeta,
    audioUrl: savedAudio?.url || '',
    audio: audioMeta,
    link,
    createdAt: new Date(),
  });

  doubt.status = markSolved ? 'solved' : 'pending';
  doubt.teacherSeen = true;
  doubt.studentSeen = false;
  doubt.repliedAt = new Date();
  await doubt.save();

  if (doubt.student?._id) {
    await Notification.create({
      recipientStudent: doubt.student._id,
      type: 'doubt_reply',
      title: `Teacher replied to "${doubt.title}"`,
      message: text ? text.slice(0, 140) : 'Check your Doubt History for the teacher’s reply.',
      link: '/student/doubts',
    });

    if (doubt.student.preferences?.emailOnDoubtReply !== false) {
      void sendPortalNotificationEmail({
        to: doubt.student.email,
        studentName: doubt.student.name,
        subject: `Sahitya Bhavan — Reply to your doubt: ${doubt.title}`,
        heading: 'Your teacher replied to your doubt',
        body: `Subject: <strong>${doubt.subject}</strong><br/>${text ? text.slice(0, 240) : 'A voice/image explanation has been attached.'}`,
        ctaPath: '/student/doubts',
        ctaLabel: 'View Doubt Reply',
      });
    }
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: markSolved ? 'Reply sent and doubt marked solved.' : 'Reply sent.',
    data: { doubt },
  });
});

export const updateTeacherDoubtStatus = asyncHandler(async (req, res) => {
  const doubt = await Doubt.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body.status } },
    { new: true }
  );
  if (!doubt) throw new AppError('Doubt not found.', 404);

  return sendSuccess(res, {
    statusCode: 200,
    message: `Doubt status updated to ${req.body.status}.`,
    data: { doubt },
  });
});

// ==========================================
// TEACHER NOTICES
// ==========================================
export const listTeacherNotices = asyncHandler(async (_req, res) => {
  const notices = await Notice.find().sort({ isImportant: -1, createdAt: -1 }).limit(50);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notices loaded.',
    data: { notices },
  });
});

export const createTeacherNotice = asyncHandler(async (req, res) => {
  const { title, content, category } = req.body;
  const isImportant = parseBool(req.body.isImportant);
  const sendEmail = parseBool(req.body.sendEmail);

  let targetClasses = [];
  if (Array.isArray(req.body.targetClasses)) {
    targetClasses = req.body.targetClasses.map(Number).filter((n) => n >= 1 && n <= 12);
  } else if (typeof req.body.targetClasses === 'string' && req.body.targetClasses.trim()) {
    try {
      const parsed = JSON.parse(req.body.targetClasses);
      if (Array.isArray(parsed)) {
        targetClasses = parsed.map(Number).filter((n) => n >= 1 && n <= 12);
      }
    } catch {
      targetClasses = req.body.targetClasses
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => n >= 1 && n <= 12);
    }
  }

  const savedAttachment = req.file ? await storageService.saveFile(req.file, 'notices') : null;

  const notice = await Notice.create({
    title,
    content,
    category,
    targetClasses,
    isImportant,
    attachmentUrl: savedAttachment?.url || '',
    attachmentName: savedAttachment?.name || '',
    attachment: savedAttachment
      ? {
          url: savedAttachment.url,
          publicId: savedAttachment.publicId,
          resourceType: savedAttachment.resourceType || 'raw',
          bytes: savedAttachment.bytes || savedAttachment.size || 0,
          name: savedAttachment.name || '',
        }
      : { url: '', publicId: '', resourceType: 'raw', bytes: 0, name: '' },
    createdBy: req.user._id,
  });

  // Create in-app notifications for matching approved students
  const studentFilter = { status: 'approved' };
  if (targetClasses.length > 0) {
    studentFilter.class = { $in: targetClasses };
  }
  const matchingStudents = await Student.find(studentFilter).select('_id name email preferences');

  if (matchingStudents.length > 0) {
    await Notification.insertMany(
      matchingStudents.map((s) => ({
        recipientStudent: s._id,
        type: 'notice',
        title: `${isImportant ? '[Important] ' : ''}${title}`,
        message: content.slice(0, 140),
        link: '/student/notices',
      }))
    );

    if (sendEmail) {
      for (const s of matchingStudents) {
        if (s.preferences?.noticeAlerts !== false) {
          void sendPortalNotificationEmail({
            to: s.email,
            studentName: s.name,
            subject: `Sahitya Bhavan Notice: ${title}`,
            heading: title,
            body: content.slice(0, 500),
            ctaPath: '/student/notices',
            ctaLabel: 'Read Full Notice',
          });
        }
      }
    }
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: `Notice posted to ${matchingStudents.length} student(s).`,
    data: { notice },
  });
});

export const updateTeacherNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id);
  if (!notice) throw new AppError('Notice not found.', 404);

  const { title, content, category } = req.body;
  const isImportant = parseBool(req.body.isImportant);

  let targetClasses = [];
  if (Array.isArray(req.body.targetClasses)) {
    targetClasses = req.body.targetClasses.map(Number).filter((n) => n >= 1 && n <= 12);
  } else if (typeof req.body.targetClasses === 'string' && req.body.targetClasses.trim()) {
    try {
      const parsed = JSON.parse(req.body.targetClasses);
      if (Array.isArray(parsed)) {
        targetClasses = parsed.map(Number).filter((n) => n >= 1 && n <= 12);
      }
    } catch {
      targetClasses = req.body.targetClasses
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => n >= 1 && n <= 12);
    }
  }

  notice.title = title;
  notice.content = content;
  notice.category = category;
  notice.targetClasses = targetClasses;
  notice.isImportant = isImportant;

  if (req.file) {
    const oldUrl = notice.attachmentUrl;
    const saved = await storageService.saveFile(req.file, 'notices');
    notice.attachmentUrl = saved?.url || '';
    notice.attachmentName = saved?.name || '';
    if (oldUrl) await storageService.deleteFile(oldUrl);
  } else if (parseBool(req.body.removeAttachment) && notice.attachmentUrl) {
    await storageService.deleteFile(notice.attachmentUrl);
    notice.attachmentUrl = '';
    notice.attachmentName = '';
  }

  await notice.save();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notice updated successfully.',
    data: { notice },
  });
});

export const deleteTeacherNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findByIdAndDelete(req.params.id);
  if (!notice) throw new AppError('Notice not found.', 404);
  if (notice.attachment?.publicId) {
    void storageService.delete(notice.attachment.publicId, notice.attachment.resourceType || 'raw');
  } else if (notice.attachmentUrl) {
    void storageService.deleteFile(notice.attachmentUrl);
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notice deleted.',
    data: { deletedId: notice._id },
  });
});

// ==========================================
// TEACHER NOTES
// ==========================================
export const listTeacherNotes = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.class && req.query.class !== 'all') filter.class = Number(req.query.class);
  const notes = await Note.find(filter).sort({ createdAt: -1 }).limit(100);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Notes loaded.',
    data: { notes },
  });
});

export const createTeacherNote = asyncHandler(async (req, res) => {
  const { title, class: targetClass, subject, chapter, description, fileType, externalLink } =
    req.body;

  if (fileType === 'link' && !externalLink) {
    throw new AppError('Please provide a valid external URL for link resources.', 400);
  }
  if (fileType !== 'link' && !req.file) {
    throw new AppError('Please upload a PDF or image file.', 400);
  }

  const saved = req.file ? await storageService.saveFile(req.file, 'notes') : null;

  const note = await Note.create({
    title,
    class: Number(targetClass),
    subject,
    chapter,
    description,
    fileType,
    fileUrl: saved?.url || '',
    fileName: saved?.name || '',
    file: saved
      ? {
          url: saved.url,
          publicId: saved.publicId,
          resourceType: saved.resourceType || (fileType === 'pdf' ? 'raw' : 'image'),
          bytes: saved.bytes || saved.size || 0,
          name: saved.name || '',
        }
      : { url: '', publicId: '', resourceType: 'raw', bytes: 0, name: '' },
    externalLink: fileType === 'link' ? externalLink : '',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Study material added.',
    data: { note },
  });
});

export const deleteTeacherNote = asyncHandler(async (req, res) => {
  const note = await Note.findByIdAndDelete(req.params.id);
  if (!note) throw new AppError('Study material not found.', 404);
  if (note.file?.publicId) {
    void storageService.delete(note.file.publicId, note.file.resourceType || 'raw');
  } else if (note.fileUrl) {
    void storageService.deleteFile(note.fileUrl);
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Study material removed.',
    data: { deletedId: note._id },
  });
});

// ==========================================
// TEACHER HOMEWORK
// ==========================================
export const listTeacherHomework = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.class && req.query.class !== 'all') filter.class = Number(req.query.class);
  const homeworks = await Homework.find(filter).sort({ dueDate: -1 }).limit(60).lean();

  const hwIds = homeworks.map((h) => h._id);
  const counts = await HomeworkSubmission.aggregate([
    { $match: { homework: { $in: hwIds } } },
    { $group: { _id: '$homework', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Homework assignments loaded.',
    data: {
      homeworks: homeworks.map((h) => ({
        ...h,
        submissionCount: countMap.get(h._id.toString()) || 0,
      })),
    },
  });
});

export const createTeacherHomework = asyncHandler(async (req, res) => {
  const { title, class: targetClass, subject, description, dueDate, maxMarks } = req.body;
  const saved = req.file ? await storageService.saveFile(req.file, 'homework') : null;

  const homework = await Homework.create({
    title,
    class: Number(targetClass),
    subject,
    description,
    dueDate: new Date(dueDate),
    maxMarks: Number(maxMarks) || 10,
    attachmentUrl: saved?.url || '',
    attachmentName: saved?.name || '',
    attachment: saved
      ? {
          url: saved.url,
          publicId: saved.publicId,
          resourceType: saved.resourceType || 'raw',
          bytes: saved.bytes || saved.size || 0,
          name: saved.name || '',
        }
      : { url: '', publicId: '', resourceType: 'raw', bytes: 0, name: '' },
  });

  const students = await Student.find({
    status: 'approved',
    class: Number(targetClass),
  }).select('_id');

  if (students.length > 0) {
    await Notification.insertMany(
      students.map((s) => ({
        recipientStudent: s._id,
        type: 'homework',
        title: `New Homework: ${title}`,
        message: `${subject} · Due ${new Date(dueDate).toLocaleDateString('en-IN')}`,
        link: '/student/homework',
      }))
    );
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Homework assigned.',
    data: { homework },
  });
});

export const listHomeworkSubmissions = asyncHandler(async (req, res) => {
  const submissions = await HomeworkSubmission.find({ homework: req.params.id })
    .populate('student', 'name class email mobile')
    .sort({ submittedAt: -1 });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Submissions loaded.',
    data: { submissions },
  });
});

export const reviewHomeworkSubmission = asyncHandler(async (req, res) => {
  const sub = await HomeworkSubmission.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        marks: req.body.marks ?? null,
        remarks: req.body.remarks || '',
        status: 'reviewed',
        reviewedAt: new Date(),
      },
    },
    { new: true }
  ).populate('homework', 'title');

  if (!sub) throw new AppError('Submission not found.', 404);

  await Notification.create({
    recipientStudent: sub.student,
    type: 'homework',
    title: `Homework Reviewed: ${sub.homework?.title || 'Assignment'}`,
    message:
      sub.marks !== null
        ? `Scored ${sub.marks}. ${sub.remarks || ''}`.trim()
        : sub.remarks || 'Your teacher reviewed your homework.',
    link: '/student/homework',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Homework submission reviewed.',
    data: { submission: sub },
  });
});

export const deleteTeacherHomework = asyncHandler(async (req, res) => {
  const hw = await Homework.findByIdAndDelete(req.params.id);
  if (!hw) throw new AppError('Homework not found.', 404);
  if (hw.attachment?.publicId) {
    void storageService.delete(hw.attachment.publicId, hw.attachment.resourceType || 'raw');
  } else if (hw.attachmentUrl) {
    void storageService.deleteFile(hw.attachmentUrl);
  }
  await HomeworkSubmission.deleteMany({ homework: hw._id });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Homework deleted.',
    data: { deletedId: hw._id },
  });
});

// ==========================================
// TEACHER TIMETABLE
// ==========================================
export const getTeacherTimetable = asyncHandler(async (req, res) => {
  const targetClass = Number(req.query.class) || 1;
  const timetable = await Timetable.findOne({ class: targetClass });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Timetable loaded.',
    data: { class: targetClass, slots: timetable?.slots || [] },
  });
});

export const upsertTeacherTimetable = asyncHandler(async (req, res) => {
  const { class: targetClass, slots } = req.body;
  const timetable = await Timetable.findOneAndUpdate(
    { class: targetClass },
    { $set: { slots } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: `Timetable updated for Class ${targetClass}.`,
    data: { timetable },
  });
});

// ==========================================
// TEACHER ATTENDANCE
// ==========================================
export const getTeacherAttendanceSheet = asyncHandler(async (req, res) => {
  const targetClass = Number(req.query.class) || 1;
  const dateKey = req.query.dateKey || new Date().toISOString().slice(0, 10);

  const [students, existing] = await Promise.all([
    Student.find({ status: 'approved', class: targetClass })
      .sort({ name: 1 })
      .select('name email mobile class'),
    Attendance.find({ class: targetClass, dateKey }),
  ]);

  const map = new Map(existing.map((a) => [a.student.toString(), a]));

  const sheet = students.map((s) => {
    const rec = map.get(s._id.toString());
    return {
      student: s,
      status: rec?.status || 'present',
      note: rec?.note || '',
      marked: Boolean(rec),
    };
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Attendance sheet loaded.',
    data: { class: targetClass, dateKey, sheet },
  });
});

export const markTeacherAttendanceBatch = asyncHandler(async (req, res) => {
  const { class: targetClass, dateKey, records } = req.body;

  const ops = records.map((r) => ({
    updateOne: {
      filter: { student: r.studentId, dateKey },
      update: {
        $set: {
          student: r.studentId,
          class: targetClass,
          dateKey,
          status: r.status,
          note: r.note || '',
        },
      },
      upsert: true,
    },
  }));

  await Attendance.bulkWrite(ops);

  return sendSuccess(res, {
    statusCode: 200,
    message: `Attendance saved for Class ${targetClass} (${dateKey}).`,
    data: { count: records.length },
  });
});

// ==========================================
// TEACHER MOCK TESTS
// ==========================================
export const listTeacherMockTests = asyncHandler(async (_req, res) => {
  const tests = await MockTest.find().sort({ createdAt: -1 }).limit(50).lean();
  const counts = await TestAttempt.aggregate([
    { $group: { _id: '$test', attemptCount: { $sum: 1 }, avgPct: { $avg: '$percentage' } } },
  ]);
  const map = new Map(counts.map((c) => [c._id.toString(), c]));

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Mock tests loaded.',
    data: {
      tests: tests.map((t) => ({
        ...t,
        attemptCount: map.get(t._id.toString())?.attemptCount || 0,
        avgPercentage: Math.round(map.get(t._id.toString())?.avgPct || 0),
      })),
    },
  });
});

export const createTeacherMockTest = asyncHandler(async (req, res) => {
  const { title, class: targetClass, subject, description, durationMinutes, isPublished, questions } =
    req.body;

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
  const test = await MockTest.create({
    title,
    class: Number(targetClass),
    subject,
    description,
    durationMinutes,
    totalMarks,
    isPublished,
    questions,
  });

  if (isPublished) {
    const students = await Student.find({ status: 'approved', class: Number(targetClass) }).select('_id');
    if (students.length > 0) {
      await Notification.insertMany(
        students.map((s) => ({
          recipientStudent: s._id,
          type: 'test',
          title: `New Mock Test: ${title}`,
          message: `${subject} · ${questions.length} questions · ${durationMinutes} mins`,
          link: '/student/tests',
        }))
      );
    }
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Mock test created.',
    data: { test },
  });
});

export const listTestAttemptsForTeacher = asyncHandler(async (req, res) => {
  const attempts = await TestAttempt.find({ test: req.params.id })
    .populate('student', 'name class email')
    .sort({ submittedAt: -1 });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Test attempts loaded.',
    data: { attempts },
  });
});

export const deleteTeacherMockTest = asyncHandler(async (req, res) => {
  const test = await MockTest.findByIdAndDelete(req.params.id);
  if (!test) throw new AppError('Mock test not found.', 404);
  await TestAttempt.deleteMany({ test: test._id });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Mock test deleted.',
    data: { deletedId: test._id },
  });
});

// ==========================================
// TEACHER RESULTS
// ==========================================
export const listTeacherResults = asyncHandler(async (_req, res) => {
  const results = await Result.find()
    .populate('student', 'name class email')
    .sort({ examDate: -1 })
    .limit(100);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Results loaded.',
    data: { results },
  });
});

export const createTeacherResult = asyncHandler(async (req, res) => {
  const { studentId, examName, examDate, subjects, remarks } = req.body;
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found.', 404);

  const totalObtained = subjects.reduce((s, item) => s + Number(item.marksObtained), 0);
  const totalMax = subjects.reduce((s, item) => s + Number(item.maxMarks), 0);
  const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;
  const grade = calculateGrade(percentage);

  const result = await Result.create({
    student: student._id,
    class: student.class,
    examName,
    examDate: new Date(examDate),
    subjects,
    totalObtained,
    totalMax,
    percentage,
    grade,
    remarks,
  });

  await Notification.create({
    recipientStudent: student._id,
    type: 'result',
    title: `Result Published: ${examName}`,
    message: `You scored ${totalObtained}/${totalMax} (${percentage}% · Grade ${grade}).`,
    link: '/student/results',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Result saved for ${student.name}.`,
    data: { result },
  });
});

export const deleteTeacherResult = asyncHandler(async (req, res) => {
  const result = await Result.findByIdAndDelete(req.params.id);
  if (!result) throw new AppError('Result not found.', 404);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Result deleted.',
    data: { deletedId: result._id },
  });
});

// ==========================================
// TEACHER FEES & PAYMENTS
// ==========================================
export const listTeacherFees = asyncHandler(async (_req, res) => {
  const records = await FeeRecord.find()
    .populate('student', 'name class email mobile')
    .sort({ dueDate: -1 })
    .limit(100);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Fee records loaded.',
    data: { records },
  });
});

export const createTeacherFeeRecord = asyncHandler(async (req, res) => {
  const { studentId, title, dueDate, feeStructure } = req.body;
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found.', 404);

  const amountDue = feeStructure.reduce((sum, item) => sum + Number(item.amount), 0);

  const record = await FeeRecord.create({
    student: student._id,
    class: student.class,
    title,
    dueDate: new Date(dueDate),
    feeStructure,
    amountDue,
    amountPaid: 0,
    status: amountDue === 0 ? 'paid' : 'pending',
  });

  await Notification.create({
    recipientStudent: student._id,
    type: 'fee',
    title: `New Fee Invoice: ${title}`,
    message: `Amount due: ₹${amountDue} · Due by ${new Date(dueDate).toLocaleDateString('en-IN')}.`,
    link: '/student/fees',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Fee record created.',
    data: { record },
  });
});

export const recordTeacherFeePayment = asyncHandler(async (req, res) => {
  const record = await FeeRecord.findById(req.params.id).populate('student', 'name email');
  if (!record) throw new AppError('Fee record not found.', 404);

  const { amount, method, referenceId, note } = req.body;
  const remaining = Math.max(0, record.amountDue - record.amountPaid);
  if (amount > remaining) {
    throw new AppError(`Payment exceeds remaining due of ₹${remaining}.`, 400);
  }

  const receiptNumber = `SB-${new Date().getFullYear()}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  record.payments.push({
    amount,
    method,
    referenceId,
    receiptNumber,
    paidAt: new Date(),
    note,
  });
  record.amountPaid += amount;
  record.status = record.amountPaid >= record.amountDue ? 'paid' : 'partial';
  await record.save();

  if (record.student?._id) {
    await Notification.create({
      recipientStudent: record.student._id,
      type: 'fee',
      title: `Payment Recorded: ₹${amount}`,
      message: `Receipt ${receiptNumber} generated for ${record.title}.`,
      link: '/student/fees',
    });
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: `Payment of ₹${amount} recorded (Receipt ${receiptNumber}).`,
    data: { record },
  });
});

export const sendFeeReminder = asyncHandler(async (req, res) => {
  const record = await FeeRecord.findById(req.params.id).populate('student', 'name email');
  if (!record || !record.student) throw new AppError('Fee record not found.', 404);

  const due = Math.max(0, record.amountDue - record.amountPaid);
  if (due <= 0) {
    throw new AppError('This fee invoice is already fully paid.', 400);
  }

  record.reminderSentAt = new Date();
  await record.save();

  await Notification.create({
    recipientStudent: record.student._id,
    type: 'fee',
    title: `Fee Reminder: ${record.title}`,
    message: `Pending balance of ₹${due} is due by ${new Date(record.dueDate).toLocaleDateString('en-IN')}.`,
    link: '/student/fees',
  });

  void sendPortalNotificationEmail({
    to: record.student.email,
    studentName: record.student.name,
    subject: `Sahitya Bhavan — Fee Reminder (${record.title})`,
    heading: `Fee Reminder: ₹${due} Pending`,
    body: `This is a gentle reminder regarding <strong>${record.title}</strong>. Remaining amount due: <strong>₹${due}</strong> (Due date: ${new Date(record.dueDate).toLocaleDateString('en-IN')}).`,
    ctaPath: '/student/fees',
    ctaLabel: 'View Fee Details',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Reminder sent to ${record.student.name}.`,
    data: { record },
  });
});

export const deleteTeacherFeeRecord = asyncHandler(async (req, res) => {
  const record = await FeeRecord.findByIdAndDelete(req.params.id);
  if (!record) throw new AppError('Fee record not found.', 404);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Fee record deleted.',
    data: { deletedId: record._id },
  });
});

// ==========================================
// TEACHER PROFILE CHANGE REQUESTS
// ==========================================
export const listTeacherChangeRequests = asyncHandler(async (_req, res) => {
  const requests = await ChangeRequest.find()
    .populate('student', 'name class email mobile')
    .sort({ status: 1, createdAt: -1 })
    .limit(50);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Change requests loaded.',
    data: { requests },
  });
});

export const reviewTeacherChangeRequest = asyncHandler(async (req, res) => {
  const { action, teacherNote } = req.body;
  const changeReq = await ChangeRequest.findById(req.params.id);
  if (!changeReq) throw new AppError('Change request not found.', 404);
  if (changeReq.status !== 'pending') {
    throw new AppError('This change request has already been reviewed.', 400);
  }

  if (action === 'approve') {
    const student = await Student.findById(changeReq.student);
    if (!student) throw new AppError('Student not found.', 404);

    if (changeReq.field === 'class') {
      student.class = Number(changeReq.requestedValue);
    } else if (changeReq.field === 'email') {
      const existing = await Student.findOne({ email: changeReq.requestedValue.toLowerCase() });
      if (existing && existing._id.toString() !== student._id.toString()) {
        throw new AppError('Requested email is already used by another student.', 409);
      }
      student.email = changeReq.requestedValue.toLowerCase();
      student.emailVerified = true;
    } else {
      student[changeReq.field] = changeReq.requestedValue;
    }
    await student.save();
  }

  changeReq.status = action === 'approve' ? 'approved' : 'rejected';
  changeReq.teacherNote = teacherNote || '';
  changeReq.reviewedAt = new Date();
  await changeReq.save();

  await Notification.create({
    recipientStudent: changeReq.student,
    type: 'change_request',
    title: `Profile Change ${action === 'approve' ? 'Approved' : 'Rejected'}`,
    message: `Your request to update ${changeReq.field} to "${changeReq.requestedValue}" was ${
      action === 'approve' ? 'approved' : 'rejected'
    }.`,
    link: '/student',
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: `Change request ${action === 'approve' ? 'approved' : 'rejected'}.`,
    data: { changeRequest: changeReq },
  });
});
