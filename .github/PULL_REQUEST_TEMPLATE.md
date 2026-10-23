## Summary of Changes

<!-- Brief summary of what this Pull Request introduces, fixes, or refactors -->

### Type of Change
- [ ] `feat:` New feature
- [ ] `fix:` Bug fix
- [ ] `refactor:` Code restructuring without behavioral change
- [ ] `style:` Visual or responsive styling adjustments
- [ ] `test:` New or updated automated tests
- [ ] `docs:` Documentation updates
- [ ] `chore:` Maintenance, dependency, or config updates

---

## Change Record & Attribution

| Attribute | Details |
| :--- | :--- |
| **Feature Affected** | <!-- e.g., Fundraising Dashboard / Sidebar Navigation --> |
| **Reason for Change** | <!-- Why was this change made? --> |
| **Previous Behavior** | <!-- How did the feature behave prior to this PR? --> |
| **New Behavior** | <!-- What is the expected behavior now? --> |
| **Potential Dependencies / Side Effects** | <!-- What other components/pages could be affected? --> |
| **Recovery / Restoration Instructions** | <!-- How to safely rollback or revert if needed --> |

---

## Verification & Quality Gates

Please verify that all standard checks passed locally before requesting review:

- [ ] `npm run typecheck` passed (0 TypeScript errors)
- [ ] `npm run lint` passed (0 ESLint errors)
- [ ] `npm run test` passed (all unit tests green)
- [ ] `npm run build` passed (Next.js production build succeeded)
- [ ] Tested responsive layout on desktop and mobile viewports
- [ ] No secrets, credentials, or private keys included
- [ ] Supabase schema migrations documented (if database changes included)

---

## Targeted Rollback Plan
If this PR introduces an unexpected regression:
1. Revert commit via `git revert <commit-sha>` or run `npm run rollback:preview` to verify scope.
2. For isolated component rollback, restore target file from previous stable commit: `git checkout <commit-sha> -- <file-path>`.
