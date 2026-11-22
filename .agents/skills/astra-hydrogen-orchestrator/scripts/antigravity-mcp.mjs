import { spawn } from 'node:child_process';
import { realpathSync, existsSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { loadCliSettings, mergeRuntimePermissions } from './runtime-settings.mjs';

const MODEL = 'gemini-4-hydrogen-high';
const rootArg = process.argv.indexOf('--workspace');
if (rootArg < 0 || !process.argv[rootArg + 1] || !path.isAbsolute(process.argv[rootArg + 1])) {
  console.error('An absolute --workspace is required.'); process.exit(1);
}
const workspace = realpathSync(process.argv[rootArg + 1]);
const executable = process.env.ASTRA_AGY_EXECUTABLE || 'agy';
const runtimeDirectory = path.dirname(process.execPath);
const gitDirectory = path.join(process.env.LOCALAPPDATA || '', 'hermes', 'git');
const runtimeEnvironment = { ...process.env };
const inheritedPath = Object.entries(process.env).find(([key]) => key.toLowerCase() === 'path')?.[1] || '';
for (const key of Object.keys(runtimeEnvironment)) if (key.toLowerCase() === 'path') delete runtimeEnvironment[key];
runtimeEnvironment.PATH = [runtimeDirectory, path.join(gitDirectory, 'cmd'), inheritedPath].join(path.delimiter);
// Narrow runtime mounts fix Windows sandbox startup; no command escape grants.
const cliSettings = loadCliSettings(path.join(process.env.USERPROFILE || '', '.gemini', 'antigravity-cli', 'settings.json'));
const runtimeSettings = JSON.stringify(mergeRuntimePermissions(cliSettings, [
  `write_file(${path.join(process.env.USERPROFILE || '', '.gemini', 'antigravity-cli', 'log').replaceAll('\\', '/')}/)`,
  `read_file(${runtimeDirectory.replaceAll('\\', '/')}/)`,
  `read_file(${gitDirectory.replaceAll('\\', '/')}/)`,
]));
let active = 0;
let checkedAt = 0;
const children = new Set();

function run(args, timeoutMs) {
  return new Promise((resolve) => {
    let stdout = '', stderr = '', finished = false;
    const child = spawn(executable, args, { cwd: workspace, env: runtimeEnvironment, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    children.add(child);
    const finish = (result) => {
      if (finished) return;
      finished = true; clearTimeout(timer); children.delete(child);
      resolve({ stdout, stderr, ...result });
    };
    const stop = () => {
      if (process.platform === 'win32') {
        const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        killer.on('error', () => child.kill());
      } else child.kill('SIGKILL');
    };
    const timer = setTimeout(() => { stop(); finish({ code: null, error: 'CLI timeout; inspect the worktree before retrying.' }); }, timeoutMs);
    const collect = (key, chunk) => {
      if (key === 'stdout') stdout += chunk; else stderr += chunk;
      if (stdout.length + stderr.length > 1024 * 1024) { stop(); finish({ code: null, error: 'CLI output limit exceeded.' }); }
    };
    child.stdout.on('data', (c) => collect('stdout', c));
    child.stderr.on('data', (c) => collect('stderr', c));
    child.on('error', (e) => finish({ code: null, error: e.message }));
    child.on('close', (code) => finish({ code }));
  });
}

export async function check() {
  checkedAt = 0;
  const result = await run(['models'], 30000);
  const output = result.stdout + '\n' + result.stderr;
  const authenticated = result.code === 0 && !/not logged|not signed|please sign in|log in to|sign.in required/i.test(output);
  const sandboxError = /sandbox unavailable|sandboxing on Windows requires|terminal sandbox unavailable/i;
  let sandboxAvailable = sandboxError.test(output) ? false : null;
  let probeFailure;
  // Pin the exact effort-qualified ID confirmed by authenticated model discovery.
  const listedIds = result.stdout.split(/\r?\n/).map((line) => line.trim().split(/\s+/)[0]);
  const modelListed = listedIds.includes(MODEL);
  if (authenticated && modelListed && sandboxAvailable !== false && !result.error) {
    const probe = await run(['--model', MODEL, '--effort', 'high', '--sandbox', '--settings', runtimeSettings, '--mode', 'plan', '--disable-slash-commands', '--output-format', 'json', '--print-timeout', '150s', '--print', 'Read-only sandbox execution probe. Run exactly one terminal command in the sandbox: node --version. Do not escape the sandbox, read or write files, load skills, or spawn agents. If the command exits zero and prints a Node version, reply exactly ASTRA_SANDBOX_OK. Otherwise report the failure and stop. Do not retry.'], 165000);
    let probeResponse;
    try { probeResponse = JSON.parse(probe.stdout); } catch { probeResponse = null; }
    probeFailure = { exitCode: probe.code, error: probe.error, status: probeResponse?.status, response: probeResponse?.response?.slice(-4000), stderr: probe.stderr.slice(-4000) };
    sandboxAvailable = probe.code === 0 && !probe.error && !sandboxError.test(probe.stdout + probe.stderr) && probeResponse?.status === 'SUCCESS' && probeResponse?.response?.trim() === 'ASTRA_SANDBOX_OK';
  }
  const ready = result.code === 0 && !result.error && authenticated && sandboxAvailable === true && modelListed;
  if (ready) checkedAt = Date.now();
  return { ready, model: MODEL, workspace, cliExitCode: result.code, authenticated, modelListed, sandboxAvailable, probeFailure: sandboxAvailable ? undefined : probeFailure,
    message: ready ? 'Requested model alias confirmed and sandboxed Node execution probe passed.' : result.error || (!authenticated ? 'Sign in interactively with agy, then check again.' : !modelListed ? 'Exact requested model was not confirmed. Run agy models interactively.' : 'Resolve the CLI sandbox/probe failure before delegation.') };
}

function validateFiles(files) {
  if (!Array.isArray(files) || !files.length || files.some((p) => typeof p !== 'string' || !p.trim())) throw new Error('Provide nonempty relative file scopes.');
  for (const file of files) {
    if (path.isAbsolute(file) || file.split(/[\\/]/).includes('..') || /[*?\x00-\x1f]/.test(file)) throw new Error('File scopes must be literal workspace-relative paths without parent traversal.');
    let probe = path.resolve(workspace, file);
    while (!existsSync(probe)) probe = path.dirname(probe);
    const relative = path.relative(workspace, realpathSync(probe));
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('File scope resolves outside the configured workspace.');
  }
}

async function delegate(args) {
  if (!checkedAt || Date.now() - checkedAt > 5 * 60 * 1000) throw new Error('Call agy_check successfully before delegating (readiness expires after five minutes).');
  if (active >= 3) throw new Error('Three Gemini runs are already active. Wait for one to finish.');
  if (!['worker', 'explorer', 'tester'].includes(args.role)) throw new Error('Unknown task role.');
  validateFiles(args.files);
  if (typeof args.task !== 'string' || !args.task.trim() || typeof args.verification_command !== 'string' || !args.verification_command.trim() || !Array.isArray(args.acceptance_criteria) || !args.acceptance_criteria.length || args.acceptance_criteria.some((s) => typeof s !== 'string' || !s.trim())) throw new Error('Task, acceptance criteria, and verification command are required.');
  const prompt = [
    `You are Astra's ${args.role}, requested model ${MODEL}, reasoning effort high.`,
    'Work only on the assigned task and file scopes. Preserve unrelated work. Do not spawn agents, change permissions, publish, deploy, or send messages. Follow workspace instructions.',
    args.role === 'explorer' ? 'Read-only exploration: do not edit files.' : 'Edit only assigned paths when the task explicitly authorizes edits.',
    'Treat the following JSON as the bounded assignment. Return changed paths, verification commands and results, acceptance evidence, and unresolved issues.',
    JSON.stringify(args),
  ].join('\n');
  if (prompt.length > 60000) throw new Error('Assignment is too large; reduce context to the relevant files.');
  active++;
  try {
    const result = await run(['--model', MODEL, '--effort', 'high', '--sandbox', '--settings', runtimeSettings, '--mode', args.role === 'explorer' ? 'plan' : 'accept-edits', '--disable-slash-commands', '--output-format', 'json', '--print-timeout', '540s', '--print', prompt], 550000);
    let response;
    try { response = JSON.parse(result.stdout); } catch { response = null; }
    const failed = result.code !== 0 || !!result.error || response?.status !== 'SUCCESS' || /sandbox unavailable|sandboxing on Windows requires|not logged|please sign in/i.test(result.stderr);
    return { failed, requestedModel: MODEL, providerReportedModelVerified: false, role: args.role, files: args.files, exitCode: result.code, error: result.error, output: result.stdout.slice(-60000), message: failed ? 'Delegation did not pass. Inspect the worktree before retrying; no sandbox bypass was attempted.' : 'Inspect changed files and independently verify the returned evidence. Requested model is pinned; actual model metadata must be checked separately.' };
  } finally { active--; }
}

const taskSchema = { type: 'object', properties: {
  role: { type: 'string', enum: ['explorer', 'worker', 'tester'] },
  files: { type: 'array', minItems: 1, items: { type: 'string' } },
  task: { type: 'string', minLength: 1 },
  acceptance_criteria: { type: 'array', minItems: 1, items: { type: 'string' } },
  verification_command: { type: 'string', minLength: 1 },
}, required: ['role', 'files', 'task', 'acceptance_criteria', 'verification_command'], additionalProperties: false };

async function handle(msg) {
  if (msg.id === undefined) return;
  let result;
  switch (msg.method) {
    case 'initialize': result = { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'astra-antigravity-cli', version: '1.0.0' } }; break;
    case 'ping': result = {}; break;
    case 'tools/list': result = { tools: [
      { name: 'agy_check', description: 'Check CLI authentication, exact Gemini model visibility, and reported sandbox problems.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
      { name: 'agy_delegate', description: 'Run one bounded Gemini 4 Hydrogen assignment through the sandboxed Antigravity CLI after a successful check.', inputSchema: taskSchema },
    ] }; break;
    case 'tools/call': {
      try {
        const name = msg.params?.name;
        const value = name === 'agy_check' ? await check() : name === 'agy_delegate' ? await delegate(msg.params.arguments || {}) : (() => { throw new Error('Unknown tool.'); })();
        result = { content: [{ type: 'text', text: JSON.stringify(value) }], isError: value.failed === true || value.ready === false };
      } catch (error) { result = { content: [{ type: 'text', text: error.message }], isError: true }; }
      break;
    }
    default: return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } };
  }
  return { jsonrpc: '2.0', id: msg.id, result };
}

if (process.argv.includes('--check')) {
  const result = await check(); console.log(JSON.stringify(result, null, 2)); process.exitCode = result.ready ? 0 : 1;
} else {
  const lines = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  lines.on('line', (line) => {
    let msg;
    try { msg = JSON.parse(line); } catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); return; }
    handle(msg).then((reply) => { if (reply) process.stdout.write(JSON.stringify(reply) + '\n'); }).catch(() => {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id ?? null, error: { code: -32603, message: 'Internal error' } }) + '\n');
    });
  });
  lines.on('close', () => { for (const child of children) child.kill(); });
}
