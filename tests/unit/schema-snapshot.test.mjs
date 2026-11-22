import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('bootstrap snapshot contains exactly the ordered migration bodies', () => {
  const normalize = (text) => text.replace(/\r\n/g, '\n').trim();
  const expected = readdirSync('supabase/migrations').filter((file) => file.endsWith('.sql')).sort()
    .map((file) => `-- Source: ${file}\n${normalize(readFileSync(`supabase/migrations/${file}`, 'utf8'))}`).join('\n\n');
  const snapshot = normalize(readFileSync('src/supabase/schema.sql', 'utf8'));
  const migrationBodies = snapshot.slice(snapshot.indexOf('-- Source:'));
  assert.equal(migrationBodies, expected);
});
