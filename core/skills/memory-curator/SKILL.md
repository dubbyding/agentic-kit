---
name: memory-curator
description: >-
  Use this skill periodically when learned rules grow large, overlap, or
  conflict, or when universal preferences should be promoted from a single
  workspace into global personal memory.
---

# Memory Curator (`memory-curator`)

## 1. Inspect Current Memory & Context Budget
Run:
```bash
agentic-kit memory stats .
agentic-kit memory list .
agentic-kit doctor .
```
Check:
- Total active rules across Local (`LR-xxx`), Workspace (`WR-xxx`), and Global (`GR-xxx`).
- Whether `AGENTS.md` is approaching or exceeding the **24,000-byte** context budget.

## 2. Deduplicate, Consolidate & Deprecate
1. Identify overlapping or superseded rules.
2. Merge redundant rules into one sharper rule and deprecate old ones:
   ```bash
   agentic-kit memory deprecate <ID> . --reason "Consolidated into <NEW-ID>"
   ```

## 3. Promote Universal Preferences Globally
If a local rule (`LR-xxx`) applies across **all** your workflows (e.g., personal writing style, citation standards, privacy habits), propose promoting it to the user and once confirmed run:
```bash
agentic-kit memory promote <LR-ID> .
agentic-kit sync .
```
