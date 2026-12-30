import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function collectKeys(obj, prefix = '') {
  if (Array.isArray(obj)) {
    return obj.flatMap((item, index) => collectKeys(item, `${prefix}[${index}]`));
  }
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([key, value]) =>
      collectKeys(value, prefix ? `${prefix}.${key}` : key)
    );
  }
  return [[prefix, String(obj)]];
}

function placeholders(text) {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

test('en.json and id.json have matching translation keys and placeholders', () => {
  const en = JSON.parse(readFileSync('src/messages/en.json', 'utf8'));
  const id = JSON.parse(readFileSync('src/messages/id.json', 'utf8'));

  const enEntries = new Map(collectKeys(en));
  const idEntries = new Map(collectKeys(id));

  for (const key of enEntries.keys()) {
    assert.ok(idEntries.has(key), `Missing Indonesian translation key: ${key}`);
    assert.deepEqual(
      placeholders(idEntries.get(key)),
      placeholders(enEntries.get(key)),
      `Placeholder mismatch on key: ${key}`
    );
  }

  for (const key of idEntries.keys()) {
    assert.ok(enEntries.has(key), `Extra Indonesian translation key not in en.json: ${key}`);
  }
});
