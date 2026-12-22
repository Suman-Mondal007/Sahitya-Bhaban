import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { teacherProfile } from '../config/teacherProfile';
import { resolveAssetUrl } from '../services/api';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getAcademicYear() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0=Jan, 3=Apr
  if (month >= 3) {
    return `${year}–${String(year + 1).slice(-2)}`;
  }
  return `${year - 1}–${String(year).slice(-2)}`;
}

function detectImageFormat(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return 'JPEG';
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

async function fetchImageAsDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function sanitizeFilenamePart(name = 'Student') {
  return name.trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Student';
}

/**
 * Generates a credit-card-size (85.6mm x 54mm) front & back Student ID Card PDF on an A4 sheet.
 */
export async function generateStudentIdCardPdf(student) {
  const year = new Date().getFullYear();
  const idSuffix = String(student._id || '00000').slice(-5).toUpperCase();
  const idNumber = `SB-${year}-${idSuffix}`;
  const academicYear = getAcademicYear();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const cardW = 85.6;
  const cardH = 54;
  const cardX = (pageW - cardW) / 2;
  const frontY = 48;
  const backY = 128;

  // Title above cards
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 41, 59);
  doc.text('SAHITYA BHAVAN — DIGITAL STUDENT ID CARD', pageW / 2, 26, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Standard CR80 credit-card size (85.6 × 54 mm) · Cut along dashed border', pageW / 2, 32, {
    align: 'center',
  });

  // Load photo & QR in parallel (prefer pre-fetched data URL from StudentProfilePage)
  const rawPhotoUrl = student.photoDataUrl || student.photo?.url || student.profilePhotoUrl || '';
  const resolvedPhotoUrl = rawPhotoUrl.startsWith('data:image/')
    ? rawPhotoUrl
    : rawPhotoUrl
    ? resolveAssetUrl(rawPhotoUrl)
    : '';

  const [photoDataUrl, qrDataUrl] = await Promise.all([
    resolvedPhotoUrl ? fetchImageAsDataUrl(resolvedPhotoUrl) : null,
    QRCode.toDataURL(
      JSON.stringify({ id: idNumber, name: student.name, class: student.class }),
      { width: 220, margin: 1, color: { dark: '#1E293B', light: '#FFFFFF' } }
    ),
  ]);

  // ==========================================
  // FRONT SIDE
  // ==========================================
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('FRONT', cardX, frontY - 3);

  // Dashed cut outline
  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.roundedRect(cardX - 1.5, frontY - 1.5, cardW + 3, cardH + 3, 4, 4);
  doc.setLineDashPattern([], 0);

  // Card surface
  doc.setFillColor(248, 251, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(cardX, frontY, cardW, cardH, 3.2, 3.2, 'FD');

  // Header band (blue gradient simulated with layered bands)
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(cardX, frontY, cardW, 13.5, 3.2, 3.2, 'F');
  doc.setFillColor(59, 130, 246);
  doc.rect(cardX, frontY + 8, cardW, 5.5, 'F');

  // Simple book logo icon mark
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX + 4, frontY + 3, 7.5, 7.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(37, 99, 235);
  doc.text('SB', cardX + 7.75, frontY + 7.9, { align: 'center' });

  // Brand name
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text('SAHITYA BHAVAN', cardX + 14, frontY + 7.3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(219, 234, 254);
  doc.text('STUDENT IDENTITY CARD  ·  CLASSES 1–12', cardX + 14, frontY + 11);

  // Academic year pill
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cardX + cardW - 18.5, frontY + 3.6, 15, 6, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.6);
  doc.setTextColor(37, 99, 235);
  doc.text(academicYear, cardX + cardW - 11, frontY + 7.5, { align: 'center' });

  // Photo or Initials Box
  const photoX = cardX + 4.5;
  const photoY = frontY + 17;
  const photoW = 19;
  const photoH = 22.5;
  doc.setFillColor(219, 234, 254);
  doc.setDrawColor(96, 165, 250);
  doc.roundedRect(photoX, photoY, photoW, photoH, 2.2, 2.2, 'FD');

  if (photoDataUrl) {
    try {
      const imgFormat = detectImageFormat(photoDataUrl);
      doc.addImage(photoDataUrl, imgFormat, photoX + 0.4, photoY + 0.4, photoW - 0.8, photoH - 0.8);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(37, 99, 235);
      doc.text(getInitials(student.name), photoX + photoW / 2, photoY + 13, { align: 'center' });
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(37, 99, 235);
    doc.text(getInitials(student.name), photoX + photoW / 2, photoY + 13, { align: 'center' });
  }

  // Student Details (right of photo)
  const infoX = cardX + 26.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(student.name || 'Student', 55)[0], infoX, frontY + 21);

  doc.setFillColor(219, 234, 254);
  doc.roundedRect(infoX, frontY + 23, 18, 4.8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(29, 78, 216);
  doc.text(`CLASS ${student.class}`, infoX + 9, frontY + 26.4, { align: 'center' });

  const addField = (label, value, y) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(100, 116, 139);
    doc.text(label, infoX, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(30, 41, 59);
    const text = doc.splitTextToSize(String(value || '—'), 39)[0];
    doc.text(text, infoX + 16, y);
  };

  addField('SCHOOL', student.schoolName, frontY + 32);
  addField("FATHER'S NAME", student.fatherName, frontY + 36);
  addField('MOBILE', student.mobile, frontY + 40);

  // Front Footer strip
  doc.setFillColor(226, 238, 255);
  doc.rect(cardX + 0.3, frontY + cardH - 8.5, cardW - 0.6, 8.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(30, 64, 175);
  doc.text(`ID: ${idNumber}`, cardX + 4.5, frontY + cardH - 3.3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Valid: Academic Year ${academicYear}`, cardX + cardW - 4.5, frontY + cardH - 3.3, {
    align: 'right',
  });

  // ==========================================
  // BACK SIDE
  // ==========================================
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('BACK', cardX, backY - 3);

  doc.setDrawColor(148, 163, 184);
  doc.setLineDashPattern([1.5, 1.5], 0);
  doc.roundedRect(cardX - 1.5, backY - 1.5, cardW + 3, cardH + 3, 4, 4);
  doc.setLineDashPattern([], 0);

  doc.setFillColor(248, 251, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(cardX, backY, cardW, cardH, 3.2, 3.2, 'FD');

  // Top accent bar
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(cardX, backY, cardW, 7, 3.2, 3.2, 'F');
  doc.rect(cardX, backY + 3.5, cardW, 3.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(255, 255, 255);
  doc.text('IMPORTANT CONTACT & RETURN INFORMATION', cardX + cardW / 2, backY + 4.8, {
    align: 'center',
  });

  // Left text column
  const leftX = cardX + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text('RESIDENTIAL ADDRESS', leftX, backY + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(30, 41, 59);
  const addressLines = doc.splitTextToSize(student.address || '—', 48).slice(0, 3);
  doc.text(addressLines, leftX, backY + 16.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TEACHER / INSTITUTE CONTACT', leftX, backY + 29);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(30, 41, 59);
  doc.text(teacherProfile.name, leftX, backY + 32.5);
  doc.text(teacherProfile.contact?.phone || '', leftX, backY + 36);
  doc.text(teacherProfile.contact?.email || '', leftX, backY + 39.5);

  // QR Code (right column)
  const qrSize = 23;
  const qrX = cardX + cardW - qrSize - 5;
  const qrY = backY + 11.5;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(219, 234, 254);
  doc.roundedRect(qrX - 1.5, qrY - 1.5, qrSize + 3, qrSize + 3, 2, 2, 'FD');
  doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(29, 78, 216);
  doc.text(idNumber, qrX + qrSize / 2, qrY + qrSize + 4.5, { align: 'center' });

  // Return notice bar
  doc.setFillColor(226, 238, 255);
  doc.rect(cardX + 0.3, backY + cardH - 8.5, cardW - 0.6, 8.2, 'F');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6);
  doc.setTextColor(30, 64, 175);
  doc.text('If found, please return to Sahitya Bhavan.', cardX + cardW / 2, backY + cardH - 3.3, {
    align: 'center',
  });

  const safeName = sanitizeFilenamePart(student.name);
  doc.save(`SahityaBhavan_ID_${safeName}.pdf`);
}