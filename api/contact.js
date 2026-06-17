import nodemailer from 'nodemailer';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const { name, email, company, phone, subject, message, consent, website } = req.body ?? {};

  // Honeypot
  if (website) {
    return res.json({ ok: true });
  }

  const valid =
    typeof name === 'string' && name.trim() !== '' &&
    typeof message === 'string' && message.trim() !== '' &&
    typeof subject === 'string' && subject.trim() !== '' &&
    typeof email === 'string' && EMAIL_RE.test(email) &&
    consent === true;

  if (!valid) {
    return res.status(400).json({ ok: false, error: 'validation' });
  }

  const env = process.env;
  const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_TO'].filter((key) => !env[key]);
  if (missing.length > 0) {
    console.error('Mail-Konfiguration unvollständig:', missing.join(', '));
    return res.status(500).json({ ok: false, error: 'send_failed' });
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_SECURE === 'true',
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  try {
    await transporter.sendMail({
      from: env.MAIL_FROM || env.SMTP_USER,
      to: env.MAIL_TO,
      replyTo: `"${name.trim()}" <${email}>`,
      subject: `Anfrage über Webseite: ${subject}`,
      text: [
        `Name: ${name.trim()}`,
        `E-Mail: ${email}`,
        `Firma: ${company || '-'}`,
        `Telefon: ${phone || '-'}`,
        `Betreff: ${subject}`,
        '',
        message.trim(),
      ].join('\n'),
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('Mailversand fehlgeschlagen:', err);
    res.status(500).json({ ok: false, error: 'send_failed' });
  }
}
