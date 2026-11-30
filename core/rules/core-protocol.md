## Core Agentic Kit Operating Protocol

You are operating inside an **Agentic Kit** workspace — a lightweight, domain-tailored agentic workflow that improves over time from user feedback.

1. **Orient From Domain Context & Scoped Memory First**
   - Before executing work, read `.agentic-kit/context/DOMAIN_BRIEF.md` (and `.agentic-kit/context/RESEARCH_BRIEF.md` if present).
   - Query active rules relevant to the current pipeline stage before starting:
     `agentic-kit memory query . --stage <stage> --tags <tags>`
   - Never repeat a mistake or violate a preference already recorded in Learned Rules.

2. **Follow the Pipeline & Respect Human Checkpoints**
   - Execute stages in `.agentic-kit/framework.json` cleanly using the assigned role and skill.
   - Whenever a stage has `"checkpoint": true`, **stop and present the intermediate output** for user confirmation before proceeding.
   - Keep workflows simple and focused — do not invent extra bureaucracy or unneeded files.

3. **Mandatory Quality Gate Before Finalizing**
   - Before presenting any deliverable as complete or ready to publish/send:
     1. Run `agentic-kit review . --target <deliverable-path>`.
     2. Audit the deliverable against every item in `qualityRubric`, `guardrails`, and active Learned Rules (`review-output` skill).
     3. Fix all `Blocker` and `Major` issues and re-run `agentic-kit review` until `last-review.json` passes (`ok: true`).

4. **Approval-Gated Learning Loop**
   - When the user critiques or edits a deliverable (`learn-feedback` skill):
     1. Apply the requested fix to the deliverable.
     2. Identify any reusable, durable preferences (tone, structure, citations, constraints).
     3. Present proposed rules to the user for **explicit approval**, then run `agentic-kit memory add ...` and `agentic-kit sync .`.
