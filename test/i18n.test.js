import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');

function loadTranslations() {
  const code = readFileSync(path.join(publicDir, 'js/translations.js'), 'utf8');
  const window = {};
  new Function('window', code)(window);
  return window.TRANSLATIONS;
}

function htmlKeys() {
  const keys = new Set();
  for (const file of readdirSync(publicDir).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(path.join(publicDir, file), 'utf8');
    for (const match of html.matchAll(/data-i18n="([^"]+)"/g)) {
      keys.add(match[1]);
    }
  }
  return keys;
}

test('jeder data-i18n-Key aus den HTML-Dateien existiert in DE und EN', () => {
  const { de, en } = loadTranslations();
  for (const key of htmlKeys()) {
    assert.ok(key in de, `Key "${key}" fehlt in DE`);
    assert.ok(key in en, `Key "${key}" fehlt in EN`);
  }
});

test('DE und EN haben identische Key-Mengen', () => {
  const { de, en } = loadTranslations();
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
});
