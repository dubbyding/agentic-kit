## Approval-Gated Learning Loop Standards

### What Counts as a Durable Learned Rule?
Save a rule to `.agentic-kit/memory/rules.json` when user feedback reveals a reusable preference or invariant:
- **Style / Voice / Formatting** (e.g., lead with takeaways, max word count, bullet formatting)
- **Accuracy / Verification** (e.g., cite primary URLs only, label estimates as `[Inferred]`)
- **Structure / Process** (e.g., always propose 3 angles before drafting, pause at outline checkpoint)
- **Safety / Guardrails** (e.g., never include client PII, never auto-send without approval)

### What NOT to Save
- One-off typo fixes, temporary date-specific notes, or edits that only apply to one single draft.
- Near-duplicates of an existing rule (`agentic-kit memory add` blocks high token overlap unless `--force` is passed).

### Rule Quality Checklist
- **Actionable & imperative** (1-2 clear sentences telling the agent what to do or avoid)
- **Scoped accurately** (`--stages "outline,draft"` and `--tags "tone,citations"`)
- **Explicitly approved** by the user before running `agentic-kit memory add` (`GR-004`)
- **Concise** so `AGENTS.md` stays strictly within the **24,000-byte context budget**.
