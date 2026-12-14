## 2026-10-23T14:35:19Z
You are test_writer_e2e (teamwork_preview_test_writer) for the Organice platform upgrade.
Your working directory is: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\test_writer_e2e
Read the authoritative requirements in: c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\ORIGINAL_REQUEST.md
Read the project architecture in: c:\Users\LENOVO\Downloads\Organice\PROJECT.md

Mission: E2E Testing Track (Requirement-Driven, Opaque-Box).
You design and implement the E2E test suite independent of internal implementation details.
1. Create `TEST_INFRA.md` at project root `c:\Users\LENOVO\Downloads\Organice\TEST_INFRA.md` following the template in Project Pattern:
   - Test philosophy, feature inventory mapped to requirements R1-R8, test architecture, tier coverage thresholds.
2. Implement test suites in `tests/e2e/` using Node.js native test runner (`node:test`, `node:assert/strict`) so they run seamlessly via `node --test tests/e2e/*.test.mjs` (or npm run test if script includes e2e):
   - Tier 1: Feature Coverage (>=5 test cases per feature across R1-R8).
   - Tier 2: Boundary & Corner Cases (>=5 test cases per feature across limits, empty inputs, extremes).
   - Tier 3: Cross-Feature Combinations (pairwise interaction tests).
   - Tier 4: Real-World Application Scenarios (realistic end-to-end workflows).
3. Ensure tests are progressive and runnable. Do NOT modify src/ application code — your job is test suite design and test code creation.
4. When test suite creation is complete, publish `TEST_READY.md` at project root `c:\Users\LENOVO\Downloads\Organice\TEST_READY.md` with:
   - Command to run test suite
   - Coverage summary table by tier
   - Feature checklist
5. Report completion with your handoff report to orchestrator via send_message.
