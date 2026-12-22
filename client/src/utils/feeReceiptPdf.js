import { jsPDF } from 'jspdf';
import { teacherProfile } from '../config/teacherProfile';

/**
 * Generates a clean, printable PDF payment receipt for a Sahitya Bhavan fee payment.
 */
export function generateFeeReceiptPdf({ record, payment, studentName, studentClass }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = 210;

  // Header band
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, w, 34, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text('SAHITYA BHAVAN', 20, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(219, 234, 254);
  doc.text('OFFICIAL FEE PAYMENT RECEIPT', 20, 26);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`Receipt #: ${payment.receiptNumber}`, w - 20, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Date: ${new Date(payment.paidAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
    w - 20,
    26,
    { align: 'right' }
  );

  // Student & Invoice Details
  let y = 52;
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Received From', 20, y);
  doc.text('Invoice Summary', 115, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Student: ${studentName || record.student?.name || 'Student'}`, 20, y);
  doc.text(`Invoice: ${record.title}`, 115, y);
  y += 6;
  doc.text(`Class: Class ${studentClass || record.class}`, 20, y);
  doc.text(`Method: ${String(payment.method || '').toUpperCase()}`, 115, y);
  y += 6;
  if (payment.referenceId) {
    doc.text(`Reference ID: ${payment.referenceId}`, 115, y);
  }

  // Table Box
  y += 14;
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(20, y, w - 40, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 64, 175);
  doc.text('FEE COMPONENT', 26, y + 6.5);
  doc.text('AMOUNT (INR)', w - 26, y + 6.5, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  for (const item of record.feeStructure || []) {
    doc.text(item.label, 26, y);
    doc.text(`Rs. ${Number(item.amount).toLocaleString('en-IN')}`, w - 26, y, { align: 'right' });
    y += 7;
  }

  // Payment Highlight Box
  y += 8;
  doc.setDrawColor(191, 219, 254);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(20, y, w - 40, 18, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(6, 95, 70);
  doc.text('AMOUNT PAID IN THIS RECEIPT', 26, y + 11.2);
  doc.text(`Rs. ${Number(payment.amount).toLocaleString('en-IN')}`, w - 26, y + 11.2, {
    align: 'right',
  });

  y += 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const remaining = Math.max(0, (record.amountDue || 0) - (record.amountPaid || 0));
  doc.text(`Total Invoice: Rs. ${record.amountDue}   |   Total Paid: Rs. ${record.amountPaid}   |   Balance Due: Rs. ${remaining}`, 20, y);

  if (payment.note) {
    y += 8;
    doc.text(`Note: ${payment.note}`, 20, y);
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(20, 260, w - 20, 260);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${teacherProfile.brandName} · ${teacherProfile.contact.address}`, 20, 268);
  doc.text(`${teacherProfile.contact.phone} · ${teacherProfile.contact.email}`, 20, 274);
  doc.text('This is a computer-generated receipt.', w - 20, 274, { align: 'right' });

  doc.save(`SahityaBhavan_Receipt_${payment.receiptNumber}.pdf`);
}
