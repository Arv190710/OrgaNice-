# Botanical Editorial upgrade

## Verified handoff status

Latest continuation: Astra root was restored. The strengthened readiness check
passed, but the bounded three-file shared-shell Gemini assignment timed out
without a response (conversation `b642abc5-b2eb-415d-b6d7-a81f0780d9dd`).
AppShell and LiveShell remain identical to the saved baseline; WorkspaceFrame
was not created. The shared-shell phase is not implemented or accepted.

The Gemini phase-one run changed `src/app/globals.css`, `src/app/layout.tsx`, and
`tailwind.config.ts`: exact palette tokens, compatible semantic aliases, Geist
and JetBrains Mono variables, focus colors, and opt-in numeric typography.
Integration typecheck, lint, and all 413 unit tests pass using `npm.cmd`, which
avoids this host's blocked PowerShell npm shim without changing execution policy.

The Gemini worker ended with a provider content-filter error and timeout; the
read-only architecture audit also timed out. Neither delegation is accepted as a
completed phase. Independent Astra review of the actual baseline diff found no
material functional regression, but noted that existing AppShell/LiveShell
backgrounds still cover the alabaster body and tabular styles still need adoption
in financial/data components. Production build passed after an approved network
retry allowed Next.js to download the two Google Fonts. Browser verification
remains outstanding.

The active root runtime switched to `gpt-6.1-sol`, while repository instructions
require `gpt-6-astra` with medium reasoning. Global Codex configuration already
specifies Astra/medium; it does not change the active session. Resume further
implementation in an Astra session, preserving these changes and the baseline.
Next bounded assignment: complete the phase-one visual adoption in shell/data
surfaces, then shared shell/adapters, flagship screens, and backend/store work.

## Scope and preservation

Implement the supplied OrgaNice Botanical Editorial brief on the existing Next.js,
React, Tailwind, Zustand, and Supabase stack. Preserve the pre-existing worktree;
the initial source snapshot is recorded in the local temporary file
`organice-botanical-baseline-path.txt`. That local baseline is not a deployable asset.

## Execution and acceptance

1. Palette and typography: semantic alabaster, sage, cypress, emerald, ink and
   border tokens; Geist and JetBrains Mono; visible keyboard focus and reduced
   motion support. Run typecheck, lint, and unit tests.
2. Shared workspace: a responsive 240/64-pixel navigation rail, center content,
   300-pixel context inspector and keyboard commands. Keep live authentication
   server-side and supply the same presentation components through live/demo
   adapters. Remove whole-page hydration blocking without losing persisted data.
3. Flagship views: asymmetric editorial landing, ranked campus stream, and
   dense dual-track treasury. Match the supplied reference composition while
   retaining usable mobile layouts, existing actions, and honest empty states.
4. Ledger and state: bounded validated API payloads, transactional idempotency,
   deterministic proof hashes, authorization and distinct governance signers;
   modular fixtures and store slices with a compatible public store API.
   Finish with the complete project check and relevant browser/SQL tests.

Each implementation assignment owns literal paths, reports changed files and
validation results, and is reviewed against the baseline. Independent Astra
review is required before completion.

## Financial invariants

- A pledge is not a confirmed payment. Sandbox receipts must explicitly identify
  simulation; provider absence must not turn a failed live mutation into a
  successful-looking live payment.
- Idempotent replays return the same record. Reusing a key with a different
  payload must fail without adding money or duplicate ledger entries.
- Live mutation identity and organization authority come from authenticated
  server/database state, not a client-selected persona.
- Settlement requires an authorized treasurer and a distinct authorized owner
  or institutional approver; state transitions and balance changes are atomic.
- Proof hashes represent actual canonical payloads. A hash alone does not prove
  payment, third-party verification, a digital signature, or RLS correctness.
- Landing statistics, ranking explanations, governance checks and exports must
  describe their real data source. Reference-image numbers may appear only as
  clearly identified demo data.

## Orchestration repair evidence

Antigravity CLI 1.5.4 lists effort-qualified model IDs. Its log confirmed that the
requested `gemini-3.8-flash` alias resolves to `gemini-3.8-flash-high`. The bridge
now recognizes that exact high-effort listing, retains the base model argument,
high effort and mandatory sandbox flag. Alias and wrong-effort regression checks
passed. Independent Astra review found no material issue with that initial repair.

On resumption, the stronger execution diagnostic revealed a Windows sandbox
handshake failure: the sandbox child could not write Antigravity's log directory.
A transient grant to that directory fixed the handshake. Narrow read-only mounts
for this host's Node and Git runtimes, plus their PATH entries, made Node visible.
The recorded probe tool result confirms `node --version` ran inside the sandbox,
exited zero, and printed `v22.23.2` (conversation
`eff984bd-e2fb-453c-96cc-69765ce136f0`, step 2).

Readiness now runs a real sandboxed Node command, with a 150-second limit, instead
of only requesting a model response. Its JSON result must report success and the
exact expected response. The bridge keeps `proceed-in-sandbox` execution policy;
it does not grant command escapes. The transient permission overlay explicitly
preserves existing CLI allow/deny/ask and other permission properties, and rejects
malformed configuration. Regression checks cover these preservation rules and
terminal-failure rejection. Model attestation is supplemented by inspection of
the recorded command output during integration verification.

The already connected MCP process retains its old code until restarted.
`scripts/astra-bridge-client.mjs` starts a fresh instance of the same stdio MCP
bridge and calls its readiness gate before any delegation. Normal Antigravity
authentication and application-state access require host approval when launched
from the restricted Codex shell; no sandbox bypass flags are used.
