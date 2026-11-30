---
name: learn-feedback
description: >-
  Use this skill whenever the user critiques, edits, or gives feedback on an
  output. Applies fixes to the deliverable, distills durable preferences into
  proposed rules, gets explicit user approval, and syncs memory across harnesses.
---

# Approval-Gated Learning From Feedback (`learn-feedback`)

## 1. Fix the Immediate Deliverable
1. Read the user's feedback carefully and update the deliverable in `outputs/` right away.
2. Re-run `agentic-kit review . --target <deliverable>` to confirm the updated output still passes the Quality Gate.

## 2. Separate One-Off Edits From Durable Rules
Ask: *"Will this feedback also apply to future runs of this workflow?"*
- **Skip saving** one-off typo fixes or single-run topic details.
- **Extract a rule** when feedback reveals a recurring preference in style, voice, structure, evidence rigor, formatting, or guardrails.

## 3. Propose Rules & Wait for Explicit Approval (`GR-004`)
Present each candidate rule clearly to the user before saving:
- **Title:** Short summary
- **Category:** `style | accuracy | structure | process | safety | domain`
- **Stages:** e.g. `outline,draft`
- **Tags:** e.g. `tone,citations`
- **Rule:** Clear 1-2 sentence imperative instruction
- **Tier:** Local (`LR-xxx`, default) vs. Workspace (`WR-xxx`) vs. Global (`GR-xxx`)

Wait for the user's explicit confirmation (or edits).

## 4. Persist & Sync
Once approved:
```bash
agentic-kit memory add . \
  --title "<title>" \
  --category "<category>" \
  --stages "<stages>" \
  --tags "<tags>" \
  --rule "<imperative rule>" \
  --rationale "<why the user asked for it>"
agentic-kit sync .
```
If the rule matches an existing rule (`duplicate_detected`), review whether to reinforce (`agentic-kit memory reinforce <ID>`) or replace/deprecate the older rule instead of creating clutter.
