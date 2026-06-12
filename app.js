import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import rateLimit from 'express-rate-limit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createApp({ sendMail, rateLimitMax = 5 }) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  const limiter = rateLimit({
    windowMs: 60_000,
    limit: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'rate_limit' },
  });

  // '/api/contact.php' ist der Pfad, den das Frontend für die PHP-Variante (World4You-Hosting)
  // anspricht; lokal/im Test bedient derselbe Handler beide Pfade.
  app.post(['/api/contact', '/api/contact.php'], limiter, async (req, res) => {
    const { name, email, company, phone, subject, message, consent, website } = req.body ?? {};

    // Honeypot: Bots füllen das unsichtbare Feld — nach außen wie Erfolg antworten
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

    try {
      await sendMail({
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
  });

  // Body-Parser-Fehler (kaputtes JSON, zu großer Body) im JSON-Vertrag beantworten
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ ok: false, error: 'validation' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ ok: false, error: 'too_large' });
    }
    next(err);
  });

  return app;
}
