import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ReportExportPayload {
  title: string;
  subtitle: string;
  columns: string[];
  rows: (string | number)[][];
  filenameBase: string;
}

export function exportReportToPdf(payload: ReportExportPayload): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`FireGuard — ${payload.title}`, 40, 46);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${payload.subtitle}  |  Dicetak: ${new Date().toLocaleString('id-ID')}`,
    40,
    64
  );

  autoTable(doc, {
    startY: 80,
    head: [payload.columns],
    body: payload.rows.map((r) => r.map((c) => String(c))),
    styles: { fontSize: 8.5, cellPadding: 6 },
    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  doc.save(`${payload.filenameBase}.pdf`);
}

export function exportReportToExcel(payload: ReportExportPayload): void {
  const aoa = [payload.columns, ...payload.rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
  XLSX.writeFile(wb, `${payload.filenameBase}.xlsx`);
}
