#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const targetQuery = process.argv[2];

if (!targetQuery) {
  console.log(`
=== Organice Change Impact Analyzer ===
Usage: node scripts/impact-analyzer.mjs <filename-or-component>
Example:
  node scripts/impact-analyzer.mjs Sidebar
  node scripts/impact-analyzer.mjs store.ts
  node scripts/impact-analyzer.mjs PersonaSwitcher
`);
  process.exit(0);
}

const SRC_DIR = path.resolve('src');

function getAllFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, fileList);
    } else if (/\.(tsx|ts|js|jsx)$/.test(file)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const allFiles = getAllFiles(SRC_DIR);
const cleanQuery = targetQuery.replace(/\.(tsx|ts|jsx|js)$/, '');

console.log(`\n=== Impact Analysis for: "${targetQuery}" ===\n`);

const matchedUsages = [];

for (const filePath of allFiles) {
  const content = fs.readFileSync(filePath, 'utf-8');
  if (content.includes(cleanQuery)) {
    const relative = path.relative(process.cwd(), filePath);
    // Don't include the target file itself
    if (!relative.includes(targetQuery)) {
      matchedUsages.push(relative);
    }
  }
}

if (matchedUsages.length === 0) {
  console.log(`No direct references to "${targetQuery}" found across src/.`);
} else {
  console.log(`Found ${matchedUsages.length} dependent files that reference "${cleanQuery}":`);
  matchedUsages.forEach((f, idx) => console.log(`  ${idx + 1}. ${f}`));

  console.log('\n[Impact Checklist]:');
  console.log('- Check responsive breakpoints if modifying layout components');
  console.log('- Run "npm run typecheck" to confirm type contracts remain intact');
  console.log('- Run "npm run test" for unit test regressions');
  console.log('- Run "npm run build" to ensure all static pages render without errors');
}
