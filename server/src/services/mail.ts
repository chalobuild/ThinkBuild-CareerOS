import { env } from '../config/env';

export async function sendEmail(to: string, subject: string, html: string) {
  if (!env.RESEND_API_KEY) {
    console.log(`[email:dev] to=${to} subject="${subject}"`);
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html }),
    });
    if (!res.ok) console.error('Resend error', res.status, await res.text());
  } catch (e) {
    // Email failures must never break the request that triggered them.
    console.error('email failed', e);
  }
}

export const emailTemplates = {
  collegeWelcome: (name: string, collegeName: string, email: string, tempPassword: string) => ({
    subject: `Your ${collegeName} workspace on CareerOS is ready`,
    html: `<p>Hi ${name},</p><p>Your CareerOS workspace for <b>${collegeName}</b> is ready.</p>
      <p>Sign in with <b>${email}</b> and the temporary password <code>${tempPassword}</code>, then change it right away.</p>`,
  }),
  applicationStatus: (name: string, title: string, status: string) => ({
    subject: `Update on your application: ${title}`,
    html: `<p>Hi ${name},</p><p>Your application for <b>${title}</b> is now <b>${status.replace(/_/g, ' ').toLowerCase()}</b>.</p>`,
  }),
};
