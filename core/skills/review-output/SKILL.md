---
name: review-output
description: >-
  Mandatory Quality Gate before finalizing, exporting, or publishing any
  deliverable. Runs `agentic-kit review` automated checks and audits the output
  against the framework's qualityRubric, guardrails, and Learned Rules.
---

# Quality Gate & Output Review (`review-output`)

Follow `GR-003`: never mark a deliverable final until it passes both automated checks and the domain quality rubric.

## 1. Run Automated Quality Gate
```bash
agentic-kit review . --target <path-to-deliverable>
```
If `--target` is omitted, `agentic-kit review .` scans `outputs/` and configured deliverable directories.
Automated blockers include:
- Missing or empty deliverable file
- Unresolved placeholders (`TODO:`, `TBD`, `FIXME`, `[INSERT...]`, merge conflict markers)
- Leaked secrets/credentials (API keys, tokens, private keys)

## 2. Audit Against Rubric, Guardrails & Learned Rules
Inspect the full deliverable against:
1. Every criterion in `framework.json.qualityRubric`.
2. Every constraint in `framework.json.guardrails`.
3. Every active Learned Rule returned by `agentic-kit review` or `agentic-kit memory query . --stage review`.

Classify every issue found as:
- **Blocker:** Factual error, missing required section, broken constraint/guardrail, placeholder, or secret leak.
- **Major:** Violates quality rubric or an active Learned Rule, weak evidence, unclear structure.
- **Minor:** Small polish/wording improvement.

## 3. Fix & Re-Verify
1. Fix every **Blocker** and **Major** issue.
2. Re-run:
   ```bash
   agentic-kit review . --target <path-to-deliverable>
   ```
3. Confirm `.agentic-kit/context/last-review.json` reports `"ok": true` before handing the deliverable to the user.
