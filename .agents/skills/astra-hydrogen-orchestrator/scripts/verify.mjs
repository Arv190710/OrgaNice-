import assert from 'node:assert/strict';
import { loadCliSettings, mergeRuntimePermissions } from './runtime-settings.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const directory = path.dirname(fileURLToPath(import.meta.url));
const skill = path.dirname(directory);
const temporary = mkdtempSync(path.join(tmpdir(), 'astra-skill-'));
const workspace = path.join(temporary, 'workspace');
const codexHome = path.join(temporary, 'codex');
mkdirSync(workspace); mkdirSync(codexHome);
const existingPermissions = { allow: ['read_file(existing)'], deny: ['write_file(protected)'], ask: ['command(review)'], customProperty: { retained: true } };
const mergedPermissions = mergeRuntimePermissions({ permissions: existingPermissions }, ['read_file(runtime)', 'read_file(existing)']);
assert.deepEqual(mergedPermissions.permissions, { ...existingPermissions, allow: ['read_file(existing)', 'read_file(runtime)'] });
assert.equal(mergedPermissions.toolPermission, 'proceed-in-sandbox');
assert.throws(() => mergeRuntimePermissions({ permissions: { deny: 'invalid' } }, []));
assert.deepEqual(loadCliSettings(path.join(temporary, 'missing-settings.json')), {});
writeFileSync(path.join(temporary, 'bad-settings.json'), '{invalid');
assert.throws(() => loadCliSettings(path.join(temporary, 'bad-settings.json')));
const original = 'model = "old-model"\n\n[ agents ]#preserve table comments\nenabled = false\n\n[tui]\nnotifications = false\n';
writeFileSync(path.join(codexHome, 'config.toml'), original);
const installArgs = [path.join(directory, 'install.mjs'), '--codex-home', codexHome, '--workspace', workspace];
const install = spawnSync(process.execPath, installArgs, { encoding: 'utf8', cwd: temporary });
assert.equal(install.status, 0, install.stderr);
const config = readFileSync(path.join(codexHome, 'config.toml'), 'utf8');
assert.match(config, /model = "gpt-6-astra"/);
assert.match(config, /\[tui\]\nnotifications = false/);
assert.equal((config.match(/\[\s*agents\s*\]/g) || []).length, 1);
assert.ok(config.includes(JSON.stringify(workspace)));
const backup = readdirSync(codexHome).find((s) => s.startsWith('config.toml.astra-backup-'));
assert.equal(readFileSync(path.join(codexHome, backup), 'utf8'), original);
const again = spawnSync(process.execPath, installArgs, { encoding: 'utf8', cwd: temporary });
assert.equal(again.status, 0, again.stderr);
assert.equal(readFileSync(path.join(codexHome, 'config.toml'), 'utf8'), config);
const multilineHome = path.join(temporary, 'multiline-codex'); mkdirSync(multilineHome);
const multilineConfig = 'model = "old"\n[mcp_servers.antigravity_subagent]\nargs = [\n  "existing",\n]\n';
writeFileSync(path.join(multilineHome, 'config.toml'), multilineConfig);
const rejected = spawnSync(process.execPath, [path.join(directory, 'install.mjs'), '--codex-home', multilineHome, '--workspace', workspace], { encoding: 'utf8' });
assert.notEqual(rejected.status, 0);
assert.equal(readFileSync(path.join(multilineHome, 'config.toml'), 'utf8'), multilineConfig);
const quotedHome = path.join(temporary, 'quoted-codex'); mkdirSync(quotedHome);
writeFileSync(path.join(quotedHome, 'config.toml'), "\"model\" = \"existing-model\"\n'model_reasoning_effort' = \"low\"\n[agents]\n\"enabled\" = false\n");
const quotedInstall = spawnSync(process.execPath, [path.join(directory, 'install.mjs'), '--codex-home', quotedHome, '--workspace', workspace], { encoding: 'utf8' });
assert.equal(quotedInstall.status, 0, quotedInstall.stderr);
const quotedConfig = readFileSync(path.join(quotedHome, 'config.toml'), 'utf8');
assert.match(quotedConfig, /^model = "gpt-6-astra"/);
assert.ok(!quotedConfig.includes('existing-model'));
assert.ok(!quotedConfig.includes("'model_reasoning_effort'"));
assert.ok(!quotedConfig.includes("\"enabled\""));
assert.equal((quotedConfig.match(/^model =/gm) || []).length, 1);
assert.equal((quotedConfig.match(/^model_reasoning_effort =/gm) || []).length, 1);
const skillText = readFileSync(path.join(skill, 'SKILL.md'), 'utf8');
assert.match(skillText, /^---\nname: astra-hydrogen-orchestrator\ndescription: [^\n]+\n---\n/);
assert.ok(!skillText.includes('[TODO:'));

async function protocolTest(scenario) {
  // Mock only the external CLI; exercise the real stdio server and its argument construction.
  const bootstrap = `
    import cp from 'node:child_process';
    import { syncBuiltinESMExports } from 'node:module';
    import { EventEmitter } from 'node:events';
    import { PassThrough } from 'node:stream';
    cp.spawn = (executable, args, options) => {
      if (options.shell !== false) throw new Error('Shell execution forbidden');
      const child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
      process.nextTick(() => {
        if (args[0] === 'models') {
          child.stdout.end(${JSON.stringify(scenario === 'wrong-model' ? 'gemini-other\n' : scenario === 'alias-ready' ? 'gemini-4-hydrogen-high-high\tGemini 4 Hydrogen (High)\n' : scenario === 'wrong-effort' ? 'gemini-4-hydrogen-high-low\n' : 'gemini-4-hydrogen-high\n')});
          if (${JSON.stringify(scenario)} === 'unauthenticated') child.stderr.end('Please sign in');
          child.emit('close', ${scenario === 'unauthenticated' ? 1 : 0}); return;
        }
        if (args[args.indexOf('--effort') + 1] !== 'high' || !args.includes('--sandbox') || args[args.indexOf('--model') + 1] !== 'gemini-4-hydrogen-high') throw new Error('Missing model or sandbox');
        if (args.includes('plan')) {
          if (${JSON.stringify(scenario)} === 'sandbox-failure') child.stderr.end('Terminal sandbox unavailable');
          child.stdout.end(JSON.stringify({status:'SUCCESS', response: ${JSON.stringify(scenario)} === 'terminal-failure' ? 'Sandbox handshake failed: ASTRA_SANDBOX_OK was not produced' : 'ASTRA_SANDBOX_OK'}));
        } else child.stdout.end(JSON.stringify({status: ${JSON.stringify(scenario)} === 'task-failure' ? 'ERROR' : 'SUCCESS', response:'bounded task done'}));
        child.emit('close', 0);
      });
      return child;
    };
    syncBuiltinESMExports();
    process.argv.push('--workspace', ${JSON.stringify(workspace)});
    await import(${JSON.stringify(new URL('./antigravity-mcp.mjs', import.meta.url).href)});
  `;
  const child = spawn(process.execPath, ['--input-type=module', '--eval', bootstrap], { stdio: ['pipe', 'pipe', 'pipe'] });
  const pending = new Map(); let buffer = '', errors = '';
  child.stderr.on('data', (c) => { errors += c; });
  child.stdout.on('data', (c) => {
    buffer += c;
    while (buffer.includes('\n')) {
      const index = buffer.indexOf('\n'), message = JSON.parse(buffer.slice(0, index)); buffer = buffer.slice(index + 1);
      pending.get(message.id)?.(message);
    }
  });
  let id = 0;
  const request = (method, params) => new Promise((resolve, reject) => {
    const requestId = ++id;
    const timeout = setTimeout(() => reject(new Error('Protocol test timeout: ' + errors)), 5000);
    pending.set(requestId, (reply) => { clearTimeout(timeout); resolve(reply); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n');
  });
  try {
    const hello = await request('initialize', {}); assert.ok(hello.result.capabilities.tools);
    const list = await request('tools/list', {}); assert.equal(list.result.tools.length, 2);
    const task = { role: 'worker', files: ['src/example.ts'], task: 'Bounded fix', acceptance_criteria: ['Works'], verification_command: 'Run relevant check' };
    const before = await request('tools/call', { name: 'agy_delegate', arguments: task }); assert.equal(before.result.isError, true);
    const check = await request('tools/call', { name: 'agy_check', arguments: {} });
    const ready = JSON.parse(check.result.content[0].text).ready;
    assert.equal(ready, ['ready', 'task-failure'].includes(scenario));
    const result = await request('tools/call', { name: 'agy_delegate', arguments: task });
    assert.equal(result.result.isError, scenario !== 'ready');
    if (ready) {
      const escape = await request('tools/call', { name: 'agy_delegate', arguments: { ...task, files: ['../outside'] } });
      assert.equal(escape.result.isError, true);
    }
  } finally { child.stdin.end(); child.kill(); }
}
for (const scenario of ['ready', 'alias-ready', 'wrong-effort', 'terminal-failure', 'unauthenticated', 'wrong-model', 'sandbox-failure', 'task-failure']) await protocolTest(scenario);
console.log('PASS: MCP initialization, exact model, auth/sandbox/terminal gates, delegation status, path traversal, and runtime permission preservation');
