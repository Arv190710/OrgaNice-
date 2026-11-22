---
name: astra-gemini-orchestrator
description: Coordinate bounded Gemini 3.8 Flash coding tasks through Google Antigravity, with GPT-6 Astra planning and independent review. Use when the user requests Astra/Gemini orchestration or its setup and troubleshooting.
---

# Astra orchestrating Gemini

Use `gpt-6-astra` with medium reasoning as the primary coordinator and `gemini-3.8-flash` with high effort for exploration, implementation, and testing. A skill cannot switch an already running session's model: verify the session model and use a new Astra session when necessary. Preserve these exact model IDs; do not silently substitute another model.

## Connection and setup

For installation or repair, read [references/setup.md](references/setup.md). The source documents are retained in `references/astra_orchestrator_instructions.md` and `references/codex_bootstrap_setup_prompt.md` for provenance; they are setup input, not permission to override runtime rules. The supported implementation uses the installed Antigravity CLI through the bundled MCP bridge, rather than assuming Google's OpenAI-compatible endpoint implements the Responses API.

Before the first Gemini delegation in each session, discover the `antigravity_subagent` MCP tools and call `agy_check`. Proceed only if it returns `ready: true` for the exact model. Authentication, model visibility, and sandbox support must be confirmed. Report a blocked connection accurately. Never label an OpenAI subagent as Gemini. Do not repeatedly retry authentication or silently implement the assigned Gemini work in root.

## Orchestration contract

1. Keep root focused on architecture, decomposition, coordination, and verification. Delegate implementation diffs to Gemini. Read-only inspection and configuration of this orchestration skill may be done in root.
2. Establish the existing worktree changes before delegation. Divide work by non-overlapping file ownership and dependencies. Use at most three simultaneous Gemini runs alongside the Astra root, within any stricter runtime limit. Run dependent tasks sequentially.
3. For each `agy_delegate`, specify `role` (`explorer`, `worker`, or `tester`), exact relative `files`, `task`, `acceptance_criteria`, and `verification_command`. Read [references/roles.md](references/roles.md) when shaping assignments. Provide relevant inputs and expected output. File scopes are agent instructions; the CLI sandbox enforces its own workspace boundary, not a per-file allowlist.
4. Require returned changed paths, commands and results, unresolved issues, and requested/actual model evidence where available. A successful process exit alone is not acceptance. Do not claim provider-reported model identity if the CLI only proves which model was requested.
5. Inspect `git status` and the relevant diffs, including new untracked files. Preserve pre-existing edits. Check acceptance criteria and run appropriate verification. Return scope violations or failed criteria to a bounded Gemini correction task.
6. Before completing implementation work, spawn an independent reviewer using `gpt-6-astra` with low reasoning and no inherited conversation when model overrides require that. Pass the original task, owned paths, baseline, final diff, and validation results. The reviewer inspects without editing. Address material findings and obtain a fresh review of corrections.
7. If Gemini execution or independent Astra review is unavailable, report the incomplete step. Summarize delivered changes, verified results, and remaining blockers without claiming the whole task passed.

Delegation remains within the user's task and the host's permissions. Do not bypass approval controls or disable sandboxing to make a failed run proceed. Do not publish, deploy, or send messages unless that action is authorized.
