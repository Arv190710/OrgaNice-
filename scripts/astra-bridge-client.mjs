// Start a fresh stdio MCP bridge after a bridge repair, without bypassing readiness.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
const workspace = process.cwd();
const child = spawn(process.execPath, [path.join(workspace, '.agents/skills/astra-gemini-orchestrator/scripts/antigravity-mcp.mjs'), '--workspace', workspace], {
  cwd: workspace, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'],
  env: { ...process.env, ASTRA_AGY_EXECUTABLE: path.join(process.env.USERPROFILE, '.gemini/bin/agy.exe') },
});
let nextId = 0, buffer = '';
const pending = new Map();
child.stdout.on('data', chunk => {
  buffer += chunk;
  while (buffer.includes('\n')) {
    const index = buffer.indexOf('\n');
    const reply = JSON.parse(buffer.slice(0, index));
    buffer = buffer.slice(index + 1);
    pending.get(reply.id)?.resolve(reply);
    pending.delete(reply.id);
  }
});
child.on('error', error => { for (const waiter of pending.values()) waiter.reject(error); });
child.on('exit', code => { for (const waiter of pending.values()) waiter.reject(new Error(`Bridge exited: ${code}`)); });
function request(method, params) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
try {
  await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'astra-local-repair-client', version: '1' } });
  const check = await request('tools/call', { name: 'agy_check', arguments: {} });
  console.log(JSON.stringify(check));
  const readiness = JSON.parse(check.result.content[0].text);
  if (check.result.isError || readiness.ready !== true) throw new Error('Readiness failed; no delegation performed.');
  if (process.argv[2]) {
    const assignment = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
    const result = await request('tools/call', { name: 'agy_delegate', arguments: assignment });
    console.log(JSON.stringify(result));
    if (result.result.isError) process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  child.stdin.end();
}
