import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrationDir = new URL('../supabase/migrations/', import.meta.url);
const snapshotPath = new URL('../src/supabase/schema.sql', import.meta.url);
const normalize = (text) => text.replace(/\r\n/g, '\n').trim();
const files = readdirSync(migrationDir).filter((file) => file.endsWith('.sql')).sort();
const header = '-- Generated bootstrap snapshot from supabase/migrations in filename order.\n' +
  '-- Existing databases must apply incremental migrations instead of rerunning this snapshot.';
const bodies = files.map((file) => `-- Source: ${file}\n${normalize(readFileSync(new URL(file, migrationDir), 'utf8'))}`);
const snapshot = `${header}\n\n${bodies.join('\n\n')}\n`;

if (process.argv.includes('--check')) {
  if (normalize(readFileSync(snapshotPath, 'utf8')) !== normalize(snapshot)) {
    console.error('Schema snapshot is stale. Run npm run db:snapshot.');
    process.exitCode = 1;
  } else {
    console.log(`Schema snapshot matches ${files.length} ordered migrations.`);
  }
} else {
  writeFileSync(snapshotPath, snapshot, 'utf8');
  console.log(`Updated ${fileURLToPath(snapshotPath)} from ${files.length} migrations.`);
}
