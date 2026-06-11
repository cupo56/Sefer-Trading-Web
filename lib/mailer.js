import nodemailer from 'nodemailer';

export function createMailer(env = process.env) {
  const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_TO'].filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Mail-Konfiguration unvollständig, fehlende Umgebungsvariablen: ${missing.join(', ')}`);
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  return async function sendMail({ replyTo, subject, text }) {
    await transporter.sendMail({
      from: env.MAIL_FROM || env.SMTP_USER,
      to: env.MAIL_TO,
      replyTo,
      subject,
      text,
    });
  };
}
