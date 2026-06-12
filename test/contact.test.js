import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';

function validBody() {
  return {
    name: 'Maria Muster',
    email: 'maria@example.com',
    company: 'Muster GmbH',
    phone: '+43 1 2345678',
    subject: 'B2B',
    message: 'Bitte um ein Angebot für Parfums.',
    consent: true,
    website: '',
  };
}

function appWithSpy(rateLimitMax = 100) {
  const calls = [];
  const app = createApp({ sendMail: async (mail) => calls.push(mail), rateLimitMax });
  return { app, calls };
}

test('lehnt Anfrage ohne Pflichtfeld (Name) mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), name: '' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt Anfrage ohne Nachricht mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), message: '' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt ungültige E-Mail-Adresse mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), email: 'keine-mail' });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('lehnt fehlende DSGVO-Zustimmung mit 400 ab', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), consent: false });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('verwirft Honeypot-Anfragen ohne Mailversand, antwortet aber wie Erfolg', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send({ ...validBody(), website: 'http://spam.example' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 0);
});

test('versendet gültige Anfrage mit Reply-To des Absenders und allen Feldern', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].replyTo, /maria@example\.com/);
  assert.match(calls[0].subject, /B2B/);
  assert.match(calls[0].text, /Maria Muster/);
  assert.match(calls[0].text, /Muster GmbH/);
  assert.match(calls[0].text, /\+43 1 2345678/);
  assert.match(calls[0].text, /Bitte um ein Angebot/);
});

test('bedient auch /api/contact.php (Pfad des PHP-Frontends)', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app).post('/api/contact.php').send(validBody());
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(calls.length, 1);
});

test('antwortet 500, wenn der Mailversand fehlschlägt', async () => {
  const app = createApp({ sendMail: async () => { throw new Error('SMTP down'); } });
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 500);
  assert.equal(res.body.ok, false);
});

test('begrenzt Anfragen pro Minute (429 nach Überschreitung)', async () => {
  const { app } = appWithSpy(2);
  await request(app).post('/api/contact').send(validBody());
  await request(app).post('/api/contact').send(validBody());
  const res = await request(app).post('/api/contact').send(validBody());
  assert.equal(res.status, 429);
});

test('antwortet auf fehlerhaftes JSON mit 400 im JSON-Format', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app)
    .post('/api/contact')
    .set('Content-Type', 'application/json')
    .send('{kein json');
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { ok: false, error: 'validation' });
  assert.equal(calls.length, 0);
});

test('antwortet auf zu großen Body mit 413 im JSON-Format', async () => {
  const { app, calls } = appWithSpy();
  const res = await request(app)
    .post('/api/contact')
    .send({ ...validBody(), message: 'x'.repeat(200_000) });
  assert.equal(res.status, 413);
  assert.deepEqual(res.body, { ok: false, error: 'too_large' });
  assert.equal(calls.length, 0);
});
