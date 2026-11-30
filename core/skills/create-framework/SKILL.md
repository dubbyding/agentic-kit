---
name: create-framework
description: >-
  Use this skill to turn any user-stated topic or recurring process into a
  simple, custom agentic framework: asks for the topic, searches the web for
  proven workflows and best practices, asks 5-8 tailored follow-up questions,
  proposes a clean blueprint for approval, and scaffolds all skills, roles,
  rubrics, and multi-harness configs.
---

# Create a Custom Agentic Framework (`create-framework`)

Follow these 5 steps in order. Never skip web research before asking custom questions (`GR-001`), and keep the resulting framework simple and plain-English (`GR-002`).

## Step 1: Topic Intake & Workspace Check
1. If `.agentic-kit/` does not exist yet in the current folder, run:
   ```bash
   agentic-kit init .
   ```
2. Check if `.agentic-kit/context/USER_PROFILE.json` or `inputs/` already contains a topic or reference files.
3. If the user has not clearly stated their topic/process yet, ask **one concise opening question**:
   > "What topic or recurring process would you like to build an agentic workflow for? (Feel free to mention your rough goal or drop any notes into `inputs/`.)"

## Step 2: AI Web Research (`RESEARCH_BRIEF.md`)
Before asking detailed follow-up questions, use your harness's web search tool (e.g., `search_web` or `WebSearch`) to run **3-5 targeted searches** on the user's topic:
1. Proven end-to-end workflows, SOPs, and stages practitioners use for this topic.
2. Common pitfalls, failure modes, and quality criteria / rubrics.
3. Useful tools, templates, data sources, or MCPs that improve results.

Write a structured summary to `.agentic-kit/context/RESEARCH_BRIEF.md` containing:
- Topic & search date
- Proven workflow stages observed in practice
- Top quality criteria & common failure modes
- Recommended tools / sources / MCPs
- Exact source URLs / citations

**Offline / No-Search Fallback:** If your harness has no web search tool or network access is blocked, explicitly inform the user (*"Web search is unavailable in this session; drafting from baseline knowledge and `inputs/`"*), mark `RESEARCH_BRIEF.md` as `status: offline-draft`, and ask the user if they want to paste links or reference notes.

## Step 3: Adaptive Custom Interview (5-8 Questions)
Using what you learned in `RESEARCH_BRIEF.md`, ask **5-8 targeted, domain-specific questions** (grouped cleanly so it is easy to answer — or using structured multiple-choice UI where available). Cover:
1. **Target Output & Audience:** What exact deliverable(s) should be produced, in what format, and for whom?
2. **Scope & Cadence:** Is this one-off or recurring (daily/weekly)? Do you prefer speed or deep thoroughness?
3. **Inputs & Existing Tools:** What sources, folders, APIs, or tools do you already use?
4. **Standards, Voice & Guardrails:** Any strict tone rules, length limits, compliance rules, or "never do X" constraints?
5. **Human Checkpoints:** Which stage(s) should pause for your approval before continuing (e.g., outline/scope approval, pre-publish review)?

Save the user's answers cleanly to `.agentic-kit/context/USER_PROFILE.json`.

## Step 4: Propose Blueprint & Get User Approval
Design a concise, domain-tailored blueprint matching `.agentic-kit/framework.json`:
- **3-5 Specialist Roles** (customized from `core/agents/archetypes.json` with clear, topic-specific names and instructions).
- **3-5 Pipeline Stages** with `"checkpoint": true` wherever the user asked for review.
- **2-4 Custom Skills** (plain-English `steps` and `outputs` for each active stage; reuse `review-output` for the final review stage).
- **Quality Rubric (3-5 concrete checks)** + **Guardrails** + **1-3 Starter Rules**.

Present a clear summary of the proposed blueprint to the user and ask for confirmation or tweaks **before** scaffolding.

## Step 5: Scaffold, Sync & Verify
Once the user approves:
1. Write the approved JSON to `.agentic-kit/framework.json`.
2. Run:
   ```bash
   agentic-kit scaffold . --from .agentic-kit/framework.json
   agentic-kit sync .
   agentic-kit doctor .
   ```
3. Reply with:
   - Summary of generated roles, custom skills, deliverable folders, and quality rubric.
   - How to run the first cycle using `run-process`.
