import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...i: ClassValue[]) => twMerge(clsx(i));

export const fmtDate = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const fmtLpa = (n?: number | string | null) => (n == null || n === '' ? '—' : `₹${Number(n)} LPA`);
export const fmtInr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
export const titleCase = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
export const initials = (name = '') => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export interface PayInfo {
  type: string;
  ctcMinLpa?: string | null;
  ctcMaxLpa?: string | null;
  stipendMonthly?: number | null;
}

export const fmtPay = (o: PayInfo) =>
  o.type === 'INTERNSHIP'
    ? o.stipendMonthly
      ? `₹${o.stipendMonthly.toLocaleString('en-IN')}/mo`
      : 'Stipend not disclosed'
    : o.ctcMinLpa || o.ctcMaxLpa
    ? `${fmtLpa(o.ctcMinLpa ?? o.ctcMaxLpa)}${o.ctcMaxLpa && o.ctcMinLpa !== o.ctcMaxLpa ? ` – ${o.ctcMaxLpa}` : ''}`
        .replace('LPA –', '–')
        .replace(/(\d)$/, '$1')
    : 'CTC not disclosed';
