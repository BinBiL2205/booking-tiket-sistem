import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildSimplePdf(lines: string[]): Buffer {
  const textCommands = [
    "BT",
    "/F1 18 Tf",
    "50 760 Td",
    `(${escapePdfText(lines[0] ?? "E-Ticket")}) Tj`,
    "/F1 12 Tf",
    "0 -28 Td",
    ...lines.slice(1).flatMap((line) => [`(${escapePdfText(line)}) Tj`, "0 -20 Td"]),
    "ET",
  ].join("\n");

  const streamLength = Buffer.byteLength(textCommands, "utf8");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${streamLength} >>\nstream\n${textCommands}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i += 1) {
    const offset = String(offsets[i] ?? 0).padStart(10, "0");
    pdf += `${offset} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

export async function generateETicketPdf(input: {
  bookingId: string;
  bookingCode: string;
  eventTitle: string;
  eventVenue: string;
  ticketTypeName: string;
  quantity: number;
  attendeeEmail: string;
  status: string;
}): Promise<string> {
  const storageDir = path.resolve(process.cwd(), env.PDF_STORAGE_DIR);
  await fs.mkdir(storageDir, { recursive: true });

  const fileName = `ticket-${input.bookingId}.pdf`;
  const filePath = path.join(storageDir, fileName);

  const lines = [
    "E-TICKET RESMI",
    `Kode Booking : ${input.bookingCode}`,
    `Event        : ${input.eventTitle}`,
    `Lokasi       : ${input.eventVenue}`,
    `Jenis Tiket  : ${input.ticketTypeName}`,
    `Jumlah       : ${input.quantity}`,
    `Peserta      : ${input.attendeeEmail}`,
    `Status       : ${input.status.toUpperCase()}`,
  ];

  const pdfBuffer = buildSimplePdf(lines);
  await fs.writeFile(filePath, pdfBuffer);

  return fileName;
}

export function resolvePrivatePdfPath(fileName: string): string {
  const storageDir = path.resolve(process.cwd(), env.PDF_STORAGE_DIR);
  const safeName = path.basename(fileName);
  return path.join(storageDir, safeName);
}
