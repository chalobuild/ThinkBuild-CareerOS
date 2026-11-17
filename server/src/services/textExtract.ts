import mammoth from 'mammoth';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse: (b: Buffer) => Promise<{ text: string }> = require('pdf-parse');

/** Best-effort text extraction so the AI features can read resumes. Never throws. */
export async function extractText(buf: Buffer, mime: string): Promise<string | null> {
  try {
    if (mime === 'application/pdf') return (await pdfParse(buf)).text.trim().slice(0, 20000) || null;
    if (mime.includes('wordprocessingml')) return (await mammoth.extractRawText({ buffer: buf })).value.trim().slice(0, 20000) || null;
  } catch (e) {
    console.warn('text extraction failed', (e as Error).message);
  }
  return null;
}

/** Verify file signature (magic bytes) rather than trusting the client-supplied mime type. */
export function sniffMime(buf: Buffer): string | null {
  if (buf.subarray(0, 4).toString() === '%PDF') return 'application/pdf';
  if (buf[0] === 0x50 && buf[1] === 0x4b) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return null;
}
