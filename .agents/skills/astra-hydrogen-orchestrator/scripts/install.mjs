import { readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = process.argv.indexOf('--codex-home');
if (arg < 0 || !process.argv[arg + 1] || !path.isAbsolute(process.argv[arg + 1])) {
  throw new Error('Provide an absolute --codex-home destination.');
}
const codexHome = path.resolve(process.argv[arg + 1]);
const workspaceArg = process.argv.indexOf('--workspace');
if (workspaceArg < 0 || !process.argv[workspaceArg + 1] || !path.isAbsolute(process.argv[workspaceArg + 1])) {
  throw new Error('Provide an explicit absolute repository --workspace.');
}
const workspace = path.resolve(process.argv[workspaceArg + 1]);
const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(codexHome, 'skills', 'astra-hydrogen-orchestrator');
const configPath = path.join(codexHome, 'config.toml');
const reviewerPath = path.join(codexHome, 'agents', 'astra-reviewer.toml');
const original = existsSync(configPath) ? readFileSync(configPath, 'utf8') : '';
if (/'''|"""/.test(original) || /^\s*['"]?(?:model|model_reasoning_effort|agents|mcp_servers)['"]?\s*\./m.test(original) || /^\s*\[\s*['"]/.test(original) || original.split(/\r?\n/).some((line) => /=\s*\[/.test(line) && !/=\s*\[.*\]/.test(line))) {
  throw new Error('Existing config uses multiline, quoted-table, or dotted settings; use a TOML-aware merger. No files changed.');
}
const quote = (value) => JSON.stringify(value);
const bridgePath = path.join(destination, 'scripts', 'antigravity-mcp.mjs');

// Replace only scalar lines in the requested table, preserving unrelated tables and comments.
function setKey(text, table, key, value) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const header = table ? `[${table}]` : null;
  let start = header ? lines.findIndex((line) => line.match(/^\s*\[\s*([^\]]+?)\s*\]\s*(?:#.*)?$/)?.[1].trim() === table) : -1;
  if (header && start < 0) {
    return text.trimEnd() + `\n\n${header}\n${key} = ${value}\n`;
  }
  let end = lines.findIndex((line, i) => i > start && /^\s*\[/.test(line));
  if (end < 0) end = lines.length;
  const expression = new RegExp(`^\\s*(?:${key}|"${key}"|'${key}')\\s*=`);
  const found = lines.findIndex((line, i) => i > start && i < end && expression.test(line));
  if (found >= 0) lines[found] = `${key} = ${value}`;
  else lines.splice(end, 0, `${key} = ${value}`);
  return lines.join('\n');
}

function compareTree(a, b) {
  const entries = readdirSync(a, { withFileTypes: true });
  const names = readdirSync(b);
  if (names.length !== entries.length) return false;
  return entries.every((entry) => {
    const aa = path.join(a, entry.name), bb = path.join(b, entry.name);
    return existsSync(bb) && (entry.isDirectory() ? compareTree(aa, bb) : readFileSync(aa).equals(readFileSync(bb)));
  });
}
if (existsSync(destination) && source !== destination && !compareTree(source, destination)) throw new Error('Destination skill differs; inspect it before replacing.');
const reviewer = readFileSync(path.join(source, 'assets', 'astra-reviewer.toml'), 'utf8');
if (existsSync(reviewerPath) && readFileSync(reviewerPath, 'utf8') !== reviewer) throw new Error('Existing Astra reviewer differs; inspect before replacing.');
const configLines = original.split(/\r?\n/);
const mcpStart = configLines.findIndex((line) => line.match(/^\s*\[\s*([^\]]+?)\s*\]\s*(?:#.*)?$/)?.[1].trim() === 'mcp_servers.antigravity_subagent');
const mcpEnd = configLines.findIndex((line, index) => index > mcpStart && /^\s*\[/.test(line));
const existingMcp = mcpStart < 0 ? undefined : configLines.slice(mcpStart, mcpEnd < 0 ? undefined : mcpEnd).join('\n');
const legacyBridge = path.join(codexHome, 'skills', 'astra-gemini-orchestrator', 'scripts', 'antigravity-mcp.mjs');
if (existingMcp && !existingMcp.includes(quote(bridgePath)) && !existingMcp.includes(quote(legacyBridge))) throw new Error('An Antigravity MCP server already exists; inspect it before replacing.');

let config = original;
for (const [table, key, value] of [
  ['', 'model', quote('gpt-6-astra')],
  ['', 'model_reasoning_effort', quote('medium')],
  ['agents', 'enabled', 'true'],
  ['agents', 'max_concurrent_threads_per_session', '4'],
  ['mcp_servers.antigravity_subagent', 'command', quote(process.execPath)],
  ['mcp_servers.antigravity_subagent', 'args', JSON.stringify([bridgePath, '--workspace', workspace])],
  ['mcp_servers.antigravity_subagent', 'enabled_tools', '["agy_check", "agy_delegate"]'],
  ['mcp_servers.antigravity_subagent', 'tool_timeout_sec', '600'],
]) config = setKey(config, table, key, value);

if (process.argv.includes('--dry-run')) {
  console.log(JSON.stringify({ destination, configPath, reviewerPath, rootModel: 'gpt-6-astra', geminiModel: 'gemini-4-hydrogen-high', workspace, preservesUnrelatedConfig: true, changesWritten: false }, null, 2));
} else {
  mkdirSync(path.dirname(destination), { recursive: true });
  mkdirSync(path.dirname(reviewerPath), { recursive: true });
  if (source !== destination && !existsSync(destination)) cpSync(source, destination, { recursive: true, errorOnExist: true });
  let backup;
  if (existsSync(configPath) && original !== config) {
    backup = `${configPath}.astra-backup-${Date.now()}`;
    writeFileSync(backup, original, { flag: 'wx' });
  }
  writeFileSync(configPath, config, 'utf8');
  writeFileSync(reviewerPath, reviewer, 'utf8');
  console.log(JSON.stringify({ installedSkill: destination, configPath, reviewerPath, backup, restartRequired: true }, null, 2));
}
