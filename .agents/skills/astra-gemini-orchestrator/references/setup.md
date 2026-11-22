# Installation and compatibility

This skill implements the two supplied setup documents with these compatibility corrections:

- Use `gpt-6-astra` / medium for root and Astra / low for independent review.
- Use the Antigravity CLI's `--model gemini-3.8-flash --effort high` through the bundled MCP server. CLI sign-in supplies authentication; `ANTIGRAVITY_API_KEY` is not required by this CLI-backed adapter.
- Do not configure Google's `v1beta/openai` URL as a Responses provider without verifying its protocol. A custom agent's `model_provider` does not override its parent in the documented current Codex agent schema. Consequently, do not install native Gemini worker TOMLs that imply this route works. The worker, explorer, and tester are MCP task roles in `roles.md`.
- Keep Codex's default native subagent model unchanged so independent Astra review remains possible. Pin the reviewer explicitly.
- Use supported `[agents]` settings and MCP `enabled_tools` / `tool_timeout_sec`; do not create the source's unverified `[permissions]` keys or run an unverified npm package.

## Install

Run `node scripts/install.mjs --codex-home <absolute Codex home> --workspace <absolute repository root>` from the skill directory, with the filesystem permissions required for that destination. It copies this skill to `<Codex home>/skills/astra-gemini-orchestrator`, backs up existing global config, preserves unrelated sections, configures Astra root and the local MCP bridge, and installs a distinctly named `astra-reviewer` agent. Existing installations with conflicting MCP, reviewer, or skill content are rejected rather than overwritten. The global bridge is bound to this explicitly selected workspace; reinstall with a reviewed workspace change for another repository.

The project configuration and `AGENTS.md` provide the same contract locally. Reload Codex or start a new session after installation; this does not change the active conversation model. If the existing project is untrusted, project configuration may not load.

## Readiness

1. Run `agy` interactively to sign in if needed. Never put credentials in this skill, config snippets, or chat.
2. Run `agy models` and confirm the exact `gemini-3.8-flash` ID. This skill does not establish that the model is available to every account.
3. Call MCP `agy_check`. After model discovery succeeds, it performs a short sandbox-requested read-only model probe (which can incur model usage). It fails closed if discovery or the probe fails, sign-in is required, or the CLI reports unavailable sandboxing. On Windows, resolve the CLI's reported OS sandbox requirements before delegation.
4. In a new Astra session, test one bounded read-only `explorer` assignment and inspect the returned evidence before assigning edits.
5. Run an independent `astra-reviewer` before marking implementation complete.

For local diagnostics without MCP discovery, use `node scripts/antigravity-mcp.mjs --workspace <absolute workspace> --check`. The adapter uses CLI authentication, no additional npm dependencies, no automatically downloaded executable, and never passes permission-bypass flags.

## Documentation checked

- [Codex configuration reference](https://learn.chatgpt.com/docs/config-file/config-reference)
- [Subagent schema and provider inheritance](https://learn.chatgpt.com/docs/agent-configuration/subagents)

Installed CLI during initial setup: Codex 0.166.0. Recheck compatibility when upgrading.
