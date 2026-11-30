# How to Run Agentic Kit — Day-1 to Day-N Playbook

This guide gives you exact copy-paste prompts for **Antigravity**, **Claude Code**, **Codex CLI**, **OpenClaw**, and **Hermes**.

---

## Day 1: Build Your Custom Agentic Framework

### Step 1: Initialize a Workspace Folder
```bash
mkdir ~/my-workflow && cd ~/my-workflow
agentic-kit init .
```
*(Or pass `--topic "Your Topic"` up front if you already know it.)*

### Step 2: Run the `create-framework` Interview & Research Flow
Open the folder in your AI harness and paste:

> Use the `create-framework` skill. Ask me for my topic, research best practices using web search, ask me custom follow-up questions tailored to my workflow, propose a simple blueprint, and once I approve it, scaffold and sync my framework.

What happens:
1. The AI asks for your topic (and checks `inputs/` if you dropped any reference docs).
2. It runs live web searches and saves `.agentic-kit/context/RESEARCH_BRIEF.md`.
3. It asks 5-8 custom questions based on that research and saves `.agentic-kit/context/USER_PROFILE.json`.
4. It proposes 3-5 roles, 2-4 custom skills, deliverables, checkpoints, and a quality rubric.
5. Once you say **"approved"** (or tweak anything), it writes `.agentic-kit/framework.json` and runs `agentic-kit scaffold . --from .agentic-kit/framework.json`.

---

## Day 2+: Run Your Workflow End-to-End

### Run the Full Process
> Use `run-process` to execute my framework for [this week's input / today's task]. Follow every stage, pause at checkpoints for my input, and run `review-output` before marking the deliverable final.

### Run Only the Quality Gate on an Existing Output
> Use `review-output` to audit `outputs/my-draft.md` against my quality rubric and learned rules, fix any Blockers or Majors, and make sure `agentic-kit review` passes.

---

## Continuous Learning: Turn Your Feedback Into Permanent Rules

Whenever an output needs edits or you give style/domain feedback, say:

> Use `learn-feedback` to apply my changes to `outputs/my-draft.md`, propose any durable rules I should remember for future runs, and wait for my confirmation before saving and syncing them.

What happens:
1. The AI fixes the current deliverable immediately.
2. It separates one-off tweaks from reusable preferences.
3. It lists proposed rules (title, rule, stage, tags) and asks for your `yes`.
4. Once approved, it runs `agentic-kit memory add ...` and `agentic-kit sync .`.

---

## Periodic Maintenance (`memory-curator`)

Once you accumulate 15+ rules or want to promote a rule to **all** your workspaces:

> Use `memory-curator` to review `.agentic-kit/memory/rules.json`, merge or deprecate overlapping rules, check the 24 KB `AGENTS.md` budget, and suggest any rules ready to promote globally.

---

## Harness-Specific Quick Commands

### Claude Code (Headless or Interactive)
```bash
claude -p "Use create-framework to build an agentic workflow for competitive market research."
```

### OpenAI Codex CLI
```bash
codex "Use run-process to execute the workflow and verify with review-output."
# Or run a specific generated role profile from .codex/config.toml:
codex --profile quality-reviewer-learner "Audit outputs/latest.md against the rubric."
```

### Antigravity / OpenClaw / Hermes
- **Antigravity**: Reads `AGENTS.md`, `.agents/skills/`, `.agents/agents/roster.json`, and loads `.agents/plugins/agentic-kit/` hooks automatically.
- **OpenClaw & Hermes**: Read `AGENTS.md` + `.agents/skills/` and can schedule recurring runs using `.agentic-kit/agents/openclaw-agents.json` or `.agentic-kit/agents/hermes-agents.yaml`.
