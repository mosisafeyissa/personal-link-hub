import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { ReportResult } from '../types/report';

function formatFilters(report: ReportResult): string {
  const parts = [`groupBy=${report.groupBy}`];
  if (report.filters.from) parts.push(`from=${report.filters.from}`);
  if (report.filters.to) parts.push(`to=${report.filters.to}`);
  if (report.filters.linkId) parts.push(`linkId=${report.filters.linkId}`);
  if (report.filters.country) parts.push(`country=${report.filters.country}`);
  if (report.filters.device) parts.push(`device=${report.filters.device}`);
  return parts.join(', ');
}

export async function exportXlsx(report: ReportResult): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Click Report');

  sheet.addRow(['Link Click Report']);
  sheet.addRow(['Filters', formatFilters(report)]);
  sheet.addRow([]);
  sheet.addRow(['Key', 'Label', 'Clicks']);

  for (const row of report.rows) {
    sheet.addRow([row.key, row.label, row.clicks]);
  }

  sheet.addRow([]);
  sheet.addRow(['Total', '', report.total]);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function exportPdf(report: ReportResult): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(18).text('Link Click Report');
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Filters: ${formatFilters(report)}`);
    doc.moveDown(1);

    doc.fontSize(11).text('Key | Label | Clicks');
    doc.moveTo(40, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.4);

    if (report.rows.length === 0) {
      doc.fontSize(10).text('(No matching clicks)');
    } else {
      for (const row of report.rows) {
        doc.fontSize(10).text(`${row.key} | ${row.label} | ${row.clicks}`);
      }
    }

    doc.moveDown(1);
    doc.fontSize(12).text(`Total Clicks: ${report.total}`);
    doc.end();
  });
}
