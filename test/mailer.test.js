import test from 'node:test';
import assert from 'node:assert/strict';
import { createMailer } from '../lib/mailer.js';

const fullEnv = {
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_USER: 'office@sefer-trading.com',
  SMTP_PASS: 'geheim',
  MAIL_TO: 'office@sefer-trading.com',
};

test('createMailer akzeptiert vollständige Konfiguration', () => {
  assert.equal(typeof createMailer(fullEnv), 'function');
});

for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_TO']) {
  test(`createMailer wirft bei fehlender Variable ${key}`, () => {
    const env = { ...fullEnv };
    delete env[key];
    assert.throws(() => createMailer(env), new RegExp(key));
  });
}
