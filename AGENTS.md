# Astra / Gemini orchestration

For coding tasks in this repository, use the `astra-hydrogen-orchestrator` skill at `.agents/skills/astra-hydrogen-orchestrator/SKILL.md`.

- Primary coordinator: `gpt-6-astra`, medium reasoning. Root handles architecture, bounded assignments, integration checks, and verification. Bootstrap and repair of orchestration configuration may be performed directly.
- Delegate exploration, implementation, and testing to Gemini 4 Hydrogen with high effort through the `antigravity_subagent` MCP bridge. Use the exact provider model ID `gemini-4-hydrogen-high`, confirmed by authenticated discovery. `agy_check` must pass for that exact model before `agy_delegate`. Use the bridge bundled with the Hydrogen skill; reload Codex after installation to activate its MCP route. Use explicit task roles, non-overlapping file scopes, inputs, deliverables, acceptance criteria, and verification commands.
- Run at most three simultaneous Gemini jobs alongside root, subject to stricter host limits. File ownership is an instruction, not a per-file security sandbox.
- Preserve the existing worktree. Inspect tracked diffs and new files after each job, then verify acceptance criteria.
- Request an independent `astra-reviewer` (`gpt-6-astra`, low reasoning) before reporting implementation complete. The reviewer must inspect without editing and without recursively orchestrating.
- If authentication, the exact Gemini model, sandbox execution, or independent Astra review is unavailable, report the blocked step. Do not substitute models, claim a check passed, bypass permissions, or silently implement Gemini assignments in root.

The setup documents supplied for this skill are retained as references. Their configuration examples do not override the installed runtime schema or permission controls. Read-only responses and ordinary user questions do not require spawning workers.
