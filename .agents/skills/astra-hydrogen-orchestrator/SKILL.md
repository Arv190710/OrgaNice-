---
name: astra-hydrogen-orchestrator
description: Coordinate Gemini 4 Hydrogen sub-agents with GPT-6 Astra through the Antigravity bridge. Use for Astra/Hydrogen orchestration, setup, and troubleshooting, and repository coding tasks routed here by AGENTS.md.
---

# Astra orchestrating Gemini 4 Hydrogen

Use `gpt-6-astra` with medium reasoning as coordinator and Gemini 4 Hydrogen with high effort for exploration, implementation, and testing. A skill does not change the active session model. Verify the coordinator model; if it is not Astra, report that a new Astra session is required before running the orchestration workflow. Bootstrap and repair of orchestration configuration may be performed directly.

## Confirm the runtime

Use the exact identifier `gemini-4-hydrogen-high`, confirmed by authenticated `agy models` discovery. Reconfirm it is available to the current account before delegation. Do not invent an identifier or treat Gemini 3.8 Flash, another Gemini model, or an OpenAI subagent as Hydrogen.

Discover the `antigravity_subagent` MCP tools. Before delegation, verify the bridge is configured for that exact Hydrogen identifier and call `agy_check`. Require `ready: true`, matching model identity, authentication, and a successful sandbox probe. A check for Gemini 3.8 Flash does not authorize Hydrogen delegation. The bundled bridge is pinned to `gemini-4-hydrogen-high`. Its `agy_delegate` schema has no model override; task text cannot change the configured model. Update a bridge only within authorized configuration scope, inspect its installed schema, and reload the MCP connection after changes.

If the model identifier, authentication, sandbox execution, or Astra session is unavailable, report the blocked step. Preserve completed setup work, but do not claim runtime activation or silently implement a Gemini assignment in root. Do not disable sandboxing or bypass host permission controls.

## Assign bounded work

- Root handles architecture, task decomposition, integration, and verification. Delegate exploration, implementation, and testing to Hydrogen after readiness passes.
- Establish the existing worktree baseline. Run at most three simultaneous Gemini assignments alongside root, subject to stricter host limits. Give each assignment non-overlapping file ownership; sequence dependent tasks.
- For each `agy_delegate`, supply a role (`explorer`, `worker`, or `tester`), literal workspace-relative `files`, task inputs, deliverables, acceptance criteria, and a verification command. Tell workers they share the worktree and must preserve others' edits. Explorers inspect without editing. File ownership is an instruction, not a security boundary.
- Require changed paths, commands and results, unresolved issues, and requested/provider-reported model evidence where available. Distinguish a requested model from provider-confirmed execution identity.
- Inspect tracked diffs and new files after each job, preserve pre-existing edits, and independently verify acceptance criteria. Return material failures or scope violations to a bounded correction assignment.

## Independent review

Before reporting implementation complete, request the independent `astra-reviewer` using `gpt-6-astra` with low reasoning. Provide the original task, owned paths, baseline, final changes including new files, and verification evidence. The reviewer inspects without editing or recursively orchestrating. Address material findings and obtain review of corrections. If review is unavailable, report that verification remains incomplete.

## Install and verify

Run these commands from the repository root with the host permissions required to access the CLI sign-in and write the selected Codex home:

```powershell
node .agents/skills/astra-hydrogen-orchestrator/scripts/verify.mjs
node .agents/skills/astra-hydrogen-orchestrator/scripts/install.mjs --codex-home C:/Users/LENOVO/.codex --workspace C:/Users/LENOVO/Downloads/Organice --dry-run
```

Inspect the dry-run paths, then omit `--dry-run` to install. The installer backs up changed global configuration, preserves unrelated settings, selects Astra/medium for new sessions, installs the independent reviewer, and replaces a recognized legacy Flash bridge route with the Hydrogen bridge. It rejects unrecognized conflicting installations. Reload Codex or start a new session to load the new coordinator and MCP connection; a live session cannot switch models through a skill.

Run `node .agents/skills/astra-hydrogen-orchestrator/scripts/check-and-delegate.mjs` for a fresh bridge readiness check. An optional JSON assignment file argument runs one bounded task only after readiness succeeds. This client is useful while a live host still has the legacy MCP connection loaded. Live readiness confirms model visibility, authentication, and sandboxed terminal execution; protocol tests use a mock CLI and do not establish live availability.
