#!/usr/bin/env node
import { execSync } from 'node:child_process';

function run(cmd, capture = true) {
  try {
    return execSync(cmd, { encoding: 'utf-8', stdio: capture ? 'pipe' : 'inherit' }).trim();
  } catch (err) {
    if (capture) {
      return err.stderr ? err.stderr.trim() : err.message;
    }
    throw err;
  }
}

const args = process.argv.slice(2);
const command = args[0] || '--help';

console.log('=== Organice Targeted Rollback & Recovery Engine ===\n');

switch (command) {
  case '--list':
  case '-l': {
    const limit = args[1] || '10';
    console.log(`Recent ${limit} Commits:`);
    const log = run(`git log -n ${limit} --pretty=format:"%C(yellow)%h%Creset %C(green)%ad%Creset | %s %C(cyan)[%an]%Creset" --date=short`);
    console.log(log || 'No commits found.');
    break;
  }

  case '--preview':
  case '-p': {
    const commit = args[1] || 'HEAD~1';
    const filePath = args[2] || '';
    console.log(`[Previewing Changes] Commit: ${commit} ${filePath ? `| File: ${filePath}` : ''}`);
    const stat = run(`git diff --stat ${commit} ${filePath ? `-- ${filePath}` : ''}`);
    console.log('\nModified Files:');
    console.log(stat || 'No diff detected.');

    console.log('\nSample Diff Summary:');
    const diff = run(`git diff ${commit} ${filePath ? `-- ${filePath}` : ''} | head -n 40`);
    console.log(diff || 'No diff content.');
    break;
  }

  case '--restore-file': {
    const filePath = args[1];
    const commit = args[2] || 'HEAD~1';
    if (!filePath) {
      console.error('Error: Please provide a file path. Example: node scripts/rollback.mjs --restore-file src/components/layout/Sidebar.tsx HEAD~1');
      process.exit(1);
    }
    console.log(`Target Recovery: Restoring file '${filePath}' from commit ${commit}...`);
    try {
      run(`git checkout ${commit} -- ${filePath}`);
      console.log(`✓ Successfully restored '${filePath}' from ${commit}.`);
      console.log(`Run 'npm run check' to validate type safety and tests.`);
    } catch (err) {
      console.error(`Failed to restore file: ${err.message}`);
    }
    break;
  }

  case '--revert-commit': {
    const commit = args[1];
    if (!commit) {
      console.error('Error: Please specify a commit SHA to revert.');
      process.exit(1);
    }
    console.log(`Reverting commit ${commit} via git revert...`);
    try {
      run(`git revert --no-edit ${commit}`);
      console.log(`✓ Successfully reverted commit ${commit}.`);
    } catch (err) {
      console.error(`Revert conflict or error: ${err.message}`);
    }
    break;
  }

  case '--help':
  default:
    console.log(`Usage:
  node scripts/rollback.mjs --list [limit]
      List recent commits with message and SHA

  node scripts/rollback.mjs --preview [commit] [file]
      Preview differences between current workspace and a historical commit

  node scripts/rollback.mjs --restore-file <file-path> [commit]
      Safely restores a single file from a previous commit (preserves other changes)

  node scripts/rollback.mjs --revert-commit <commit-sha>
      Creates a forward revert commit for an entire commit without history rewriting
`);
    break;
}
