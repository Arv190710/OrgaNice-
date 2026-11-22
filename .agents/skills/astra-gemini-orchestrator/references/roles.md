# Gemini assignments

Every assignment includes explicit owned paths, relevant inputs, deliverables, acceptance criteria, and one verification command. A path is relative to the configured workspace; no glob patterns or parent traversal. Directory paths assign that subtree.

- `explorer`: inspect the assigned area without edits; return findings with file references, dependencies, and a recommended bounded implementation scope. Use a read-only verification command.
- `worker`: implement only the assigned changes; preserve unrelated edits; return changed files, acceptance evidence, and verification results.
- `tester`: inspect behavior and run relevant checks. Create or change tests only when the assignment explicitly includes those test paths. Report exact failures and reproduction details.

Use this conceptual tool input, replacing values with the current task:

```json
{
  "role": "worker",
  "files": ["src/lib/example.ts"],
  "task": "Implement the user-requested behavior using the supplied interface and inputs.",
  "acceptance_criteria": ["The specified input produces the agreed result.", "Existing behavior outside this scope remains intact."],
  "verification_command": "Run the repository's relevant existing check for this change."
}
```

The bridge pins `gemini-3.8-flash` and high effort, runs without a shell wrapper, limits execution time, and always requests the CLI sandbox. Prompts and file ownership do not constitute per-file OS access restrictions. Review diffs after every run.
