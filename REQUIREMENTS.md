# Requirements Document: Agentic Kit (Universal Agentic Framework Builder)

## 1. Vision & Problem Statement
Most agentic toolkits are either hardcoded for software engineering or too complex for everyday workflows. Users who want an AI-powered agentic process for a specific domain (e.g., newsletters, market research, outbound sales, hiring, course creation, operational SOPs) have to manually invent prompts, roles, checklists, and memory structures from scratch.

**Goal:** Build a lightweight, cross-harness toolkit (CLI + canonical AI skills) that turns **any user-stated topic or process** into a **simple, structured, self-improving agentic framework** in minutes by:
1. Asking the user for their topic or recurring process.
2. Using the active AI harness's web/search capabilities to research current best practices, workflows, pitfalls, and tools for that topic.
3. Asking targeted, custom follow-up questions tailored to what the research uncovered.
4. Generating a clean, opinionated, user-owned agentic workspace (roles, skills, quality gates, memory, and multi-harness configs) that improves over time from user feedback.

---

## 2. Target Users & Example Use Cases
- **Solo builders, operators, researchers, creators, and teams** using Antigravity, Claude Code, Codex CLI, OpenClaw, or Hermes.
- **Example generated frameworks:**
  - *"Weekly AI Engineering Newsletter"* -> Trend Scout, Editorial Strategist, Newsletter Writer, Editorial Reviewer + style/fact-check memory.
  - *"Competitive & Market Research Desk"* -> Signal Scout, Market Strategist, Synthesis Analyst, Fact & Evidence Reviewer.
  - *"B2B Outbound Prospecting"* -> Account Researcher, Pain-Point Analyst, Message Drafter, Compliance/Tone Gate.
  - *"Course / Workshop Creation"* -> Curriculum Designer, Lesson Drafter, Exercise Builder, Learner-Clarity Reviewer.

---

## 3. Core Design Principles
1. **Simplicity First (Anti-Bloat):** Default to **3-5 specialist roles** and **2-4 custom skills**. Never over-engineer a simple user process.
2. **Research Before Asking:** Always search the topic *before* interviewing the user so questions are insightful, domain-specific, and non-generic.
3. **Human-in-the-Loop Approval:** Both the generated framework blueprint and every newly learned memory rule require explicit user approval before becoming permanent.
4. **Harness-Agnostic Core:** Maintain one canonical source of truth (`.agentic-kit/`) and compile natively to `AGENTS.md`, `CLAUDE.md`, `.agents/skills/`, `.claude/agents/`, `.codex/config.toml`, OpenClaw, and Hermes.
5. **Non-Destructive Sync:** All generated text inside user-editable files MUST sit inside `<!-- AGENTIC-KIT:BEGIN ... -->` / `<!-- AGENTIC-KIT:END ... -->` managed blocks.
6. **Zero Runtime Dependencies:** Strict TypeScript running natively on `Node >= 22.18` (with `typescript` only as a devDependency for typechecking).

---

## 4. End-to-End User Flow

```text
[1. TOPIC INTAKE]
  User runs `agentic-kit init` or invokes `create-framework` skill
  -> "What topic or recurring process do you want to build an agentic system for?"
        │
        ▼
[2. AI TOPIC RESEARCH]
  AI uses harness web search to research:
   - Proven workflows & SOPs for the topic
   - Typical stages, deliverables, & failure modes
   - Recommended tools / data sources / quality rubrics
  Saves structured findings -> `.agentic-kit/context/RESEARCH_BRIEF.md`
        │
        ▼
[3. ADAPTIVE INTERVIEW (5-8 Custom Questions)]
  Based on the research, AI asks tailored questions:
   - Goal, audience & deliverable format
   - Cadence & depth vs. speed trade-offs
   - Existing inputs, tools & channels
   - Non-negotiable standards, tone & guardrails
   - Human approval checkpoints
  Saves answers -> `.agentic-kit/context/USER_PROFILE.json`
        │
        ▼
[4. BLUEPRINT PROPOSAL & APPROVAL]
  AI proposes a concise Framework Blueprint (`framework.json`):
   - Process Stages (Pipeline)
   - 3-5 Specialist Agent Roles + Model Tiers
   - 2-4 Custom Domain Skills (`SKILL.md`) & Deliverables
   - Quality Gate Rubric & Guardrails
   - Starter Rules
  User reviews, adjusts, and approves.
        │
        ▼
[5. SCAFFOLD & MULTI-HARNESS SYNC]
  `agentic-kit scaffold` validates & compiles `framework.json` into:
   - `.agentic-kit/` canonical state (manifest, roster, custom skills, memory)
   - Deliverable / input / template folders
   - Native configs for Antigravity, Claude Code, Codex, OpenClaw, Hermes
        │
        ▼
[6. CONTINUOUS RUN -> REVIEW -> LEARN LOOP]
  Run process (`run-process`) -> Pass Quality Gate (`review-output`) ->
  User reviews deliverable & gives feedback -> `learn-feedback` fixes output
  and proposes durable rules -> User approves -> `agentic-kit sync` propagates
  lessons across all harnesses.
```

---

## 5. Functional Requirements
- **FR-1 Topic Intake & Bootstrapper:** `agentic-kit init [dir]` + `create-framework` meta-skill supporting empty folders, existing workspaces, or multi-topic hubs.
- **FR-2 AI Topic Research Engine:** Structured web search protocol inside `create-framework` saving `.agentic-kit/context/RESEARCH_BRIEF.md` with citations and explicit offline fallback.
- **FR-3 Adaptive Custom Question Generator:** 5-8 topic-specific questions informed by `RESEARCH_BRIEF.md`, saved to `.agentic-kit/context/USER_PROFILE.json`.
- **FR-4 Framework Blueprint & Scaffold:** Schema validation in `blueprint.ts` enforcing valid stage-to-agent mappings, simplicity warnings (>6 roles/skills), custom `SKILL.md` generation, `DOMAIN_BRIEF.md`, and starter rules.
- **FR-5 Generalized Specialist Roster & Model Routing:** 6 reusable role archetypes mapped to 4 capability tiers (`reasoning-heavy`, `primary-worker`, `fast-research`, `fast-worker`) with per-harness overrides (`agents set-model`).
- **FR-6 Universal Quality Gate:** `agentic-kit review` + `review-output` skill checking deliverable existence/non-emptiness, unresolved placeholders (`TODO:`, `TBD`, `[INSERT`), leaked secrets/credentials, budget/sync freshness, and custom `qualityRubric` items, writing `.agentic-kit/context/last-review.json`.
- **FR-7 Approval-Gated 3-Tier Memory:** `LR-xxx` (local), `WR-xxx` (workspace), `GR-xxx` (global) rules with token-overlap dedupe, stage/tag/path querying, 24 KB context budget enforcement, and promotion (`memory promote`).
- **FR-8 Multi-Harness Sync & Global Install:** Compiles cleanly to Antigravity, Claude Code, Codex CLI, OpenClaw, and Hermes without colliding with other tools.

---

## 6. Acceptance Criteria
1. Starting in an empty folder, `init` + `create-framework` produces a working domain framework tailored to the user's topic.
2. Unrelated domain blueprints (e.g., `weekly-newsletter` vs. `market-research`) generate distinct roles, skills, deliverables, and quality rubrics with zero software-engineering assumptions.
3. User-authored notes outside `<!-- AGENTIC-KIT:BEGIN ... -->` / `<!-- AGENTIC-KIT:END ... -->` survive repeated `sync` runs untouched.
4. `memory` enforces duplicate guards, stage/tag queries, global promotion, and strict 24 KB `AGENTS.md` budget limits.
5. `review` catches placeholders and secret patterns and records pass/fail state in `.agentic-kit/context/last-review.json`.
