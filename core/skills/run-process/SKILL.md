---
name: run-process
description: >-
  Use this skill to execute the user's custom agentic framework end-to-end
  from `.agentic-kit/framework.json`, following each pipeline stage, querying
  stage-scoped learned rules, honoring human checkpoints, and passing
  `review-output` before finalizing deliverables.
---

# Run Your Agentic Process (`run-process`)

## 1. Load Framework Context & Memory
1. Read `.agentic-kit/framework.json` and `.agentic-kit/context/DOMAIN_BRIEF.md`.
2. Inspect `inputs/` for any user-provided source files or briefs for this run.
3. Confirm the target deliverable path (e.g., `outputs/...`) based on `deliverables[].pathPattern`.

## 2. Execute Pipeline Stage by Stage
For each stage in `framework.json.pipeline`:
1. **Query Scoped Rules:**
   ```bash
   agentic-kit memory query . --stage "<stage>"
   ```
2. **Delegate or Assume Assigned Role:**
   - Follow the role's instructions from `.agentic-kit/agents/roster.json` (or delegate to the subagent/profile if using multi-agent mode).
   - Execute the stage's custom skill (`.agents/skills/<skill>/SKILL.md`).
3. **Respect Human Checkpoints:**
   - If `stage.checkpoint === true`, **stop after completing that stage**, summarize the intermediate output clearly, and wait for user approval or adjustments before moving to the next stage.

## 3. Mandatory Quality Gate (`review-output`)
Before presenting the final deliverable as done:
1. Run the `review-output` skill on the produced deliverable(s).
2. Confirm `agentic-kit review . --target <deliverable>` exits `0` (`ok: true`) and all rubric items pass.
3. Summarize the finished deliverable path, key highlights, and any sources/assumptions.
