# Agentic Kit (`agentic-kit`)

A zero-dependency, cross-harness **Topic-to-Agentic-Framework builder** for **Antigravity**, **Claude Code**, **OpenAI Codex CLI**, **OpenClaw**, and **Hermes Agent**.

Name any topic or recurring process -> your AI harness **searches the web** for proven best practices -> asks **5-8 tailored questions** about your workflow -> generates a **simple, self-improving agentic framework** (3-5 specialist roles, 2-4 custom skills, quality gate, 3-tier memory, and native configs for all 5 harnesses).

---

## How It Works: CLI + Your AI Harness

`agentic-kit` splits deterministic setup from AI reasoning so you never configure prompts or API keys inside the CLI itself:

| Component | What It Does | Requires API Keys / LLM? |
| :--- | :--- | :--- |
| **`agentic-kit` CLI** (`akit`) | Initializes workspaces, validates & scaffolds blueprints, compiles `AGENTS.md` / `CLAUDE.md` / skills / agent rosters across all 5 harnesses, manages 3-tier memory (`LR`/`WR`/`GR`), and runs automated `review` checks. | **No** (100% local, zero runtime deps) |
| **Your AI Harness** (Antigravity, Claude Code, Codex CLI, OpenClaw, Hermes) | Runs the skills (`create-framework`, `run-process`, `review-output`, `learn-feedback`, `memory-curator`), performs web searches, interviews you, drafts deliverables, and proposes learned rules. | **Uses your existing harness** |

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ PHASE 1: TOPIC INTAKE & AI RESEARCH (`create-framework` skill)               │
│  1. Ask the user for their topic or recurring process                        │
│  2. AI uses harness web search to research SOPs, pitfalls, roles & tools     │
│  3. Saves structured findings -> `.agentic-kit/context/RESEARCH_BRIEF.md`    │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ PHASE 2: ADAPTIVE INTERVIEW & BLUEPRINT APPROVAL                             │
│  1. AI asks 5-8 custom questions grounded in `RESEARCH_BRIEF.md`             │
│  2. Saves answers -> `.agentic-kit/context/USER_PROFILE.json`                │
│  3. Proposes a simple blueprint (3-5 roles, 2-4 skills, rubric, guardrails)  │
│  4. User reviews & approves -> `agentic-kit scaffold --from framework.json`  │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ PHASE 3: RUN PIPELINE & QUALITY GATE (`run-process` + `review-output`)       │
│  1. Executes stages using assigned roles & stage-scoped learned rules        │
│  2. Pauses at human checkpoints configured by the user                       │
│  3. Runs `agentic-kit review` + rubric audit -> `last-review.json` = PASS    │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ PHASE 4: APPROVAL-GATED LEARNING LOOP (`learn-feedback` + `memory-curator`)  │
│  1. User critiques output -> agent fixes deliverable                         │
│  2. Distills durable preferences -> proposes rules for explicit approval     │
│  3. `agentic-kit memory add` + `agentic-kit sync` propagates to all harnesses│
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- **Node.js `>= 22.18`** (strict TypeScript with erasable syntax — Node executes `.ts` natively with zero runtime dependencies). Check with:
  ```bash
  node --version
  ```
- **`git`** installed and available in `PATH`.
- **At least one AI harness** installed: **Antigravity**, **Claude Code**, **OpenAI Codex CLI**, **OpenClaw**, or **Hermes**.

---

## Step 1: One-Time Installation

### Option A — One-Line Installer (Recommended)

**macOS / Linux / WSL / Git Bash:**
```bash
curl -fsSL https://raw.githubusercontent.com/dubbyding/agentic-kit/main/install.sh | bash
```
To install global skills/configs only for specific harnesses:
```bash
AGENTIC_KIT_TARGETS=antigravity,claude curl -fsSL https://raw.githubusercontent.com/dubbyding/agentic-kit/main/install.sh | bash
```
*(If `~/.local/bin` was added to your `PATH` during install, reload your shell with e.g. `source ~/.zshrc` or open a new terminal.)*

**Windows PowerShell:**
```powershell
irm https://raw.githubusercontent.com/dubbyding/agentic-kit/main/install.ps1 | iex
```

### Option B — Install Locally from Clone (Development / Customization)

```bash
git clone https://github.com/dubbyding/agentic-kit.git
cd agentic-kit
npm install          # devDependencies only (typescript, @types/node)
npm link             # exposes `agentic-kit` and `akit` globally
agentic-kit install-global
```
- Scope global installation to specific harnesses if preferred:
  ```bash
  agentic-kit install-global --targets antigravity,claude
  ```
- Or run directly without linking globally:
  ```bash
  node ./bin/agentic-kit.mjs <command>
  ```

### Verify Installation

```bash
agentic-kit --version
agentic-kit doctor
```

### What `install-global` Installs (Per Harness)

| Harness | Global Skills / Hooks / Rules Installed |
| :--- | :--- |
| **Antigravity** | `~/.gemini/config/skills/`, `~/.gemini/config/plugins/agentic-kit/` (`plugin.json`, `hooks.json`, `hooks/`, `rules/AGENTS.md`) |
| **Claude Code** | `~/.claude/skills/`, `~/.claude/CLAUDE.md`, `~/.claude/agents/*.md`, `~/.claude/agentic-kit-hooks/` |
| **OpenAI Codex CLI** | `~/.agents/skills/`, `~/.codex/AGENTS.md` |
| **OpenClaw** | `~/.agents/skills/`, `~/.openclaw/agentic-kit/` |
| **Hermes** | `~/.hermes/skills/`, `~/.hermes/agentic-kit/` |

---

## Step 2: Initialize a Workspace for Your Topic

Create a folder for your workflow and initialize it:

```bash
mkdir my-workflow && cd my-workflow
agentic-kit init .
```
Or pre-fill your topic up front:
```bash
agentic-kit init . --topic "Weekly AI Engineering Newsletter"
```

This creates:
- `.agentic-kit/` — canonical workspace state (`context/`, `memory/`, `skills/`, `agents/`, `hooks/`)
- `inputs/` — drop reference docs, SOPs, templates, or sample outputs here before Step 3
- `outputs/` — where finished deliverables are written and audited
- `templates/` — reusable templates for your workflow
- `AGENTS.md`, `CLAUDE.md`, and the 5 meta-skills synced into `.agents/skills/` and `.claude/skills/`

---

## Step 3: Build Your Custom Framework in Your AI Harness (`create-framework`)

Open the initialized workspace in your AI harness. The `create-framework` skill will:
1. Search the web for proven workflows, failure modes, and quality rubrics for your topic (saved to `.agentic-kit/context/RESEARCH_BRIEF.md`).
2. Ask **5-8 tailored follow-up questions** grounded in that research (saved to `.agentic-kit/context/USER_PROFILE.json`).
3. Propose a concise blueprint (3-5 specialist roles, 2-4 custom skills, deliverables, checkpoints, and quality rubric).
4. Once you approve, write `.agentic-kit/framework.json` and run `agentic-kit scaffold`, `agentic-kit sync`, and `agentic-kit doctor`.

### Copy-Paste Prompts

**Minimal prompt (let the AI interview you from scratch):**
> `Use the create-framework skill. Ask me for my topic, research best practices online, ask me tailored follow-up questions, propose a simple blueprint, and once I approve it, scaffold and sync my framework.`

**Detailed prompt (when you already know your audience, constraints, and checkpoints):**
> `Use the create-framework skill to build a workflow for a weekly AI engineering newsletter for senior developers. Audience: busy engineers. Length: under 1,200 words. Pause after the outline for my approval before drafting, and never use hype language. Research best practices first, then ask me any remaining questions before proposing the blueprint.`

### How to Launch in Each Harness

- **Antigravity**: Open your workspace folder in Antigravity (auto-loads `AGENTS.md`, `.agents/skills/`, `.agents/agents/roster.json`, and `.agents/plugins/agentic-kit/` hooks) and paste either prompt above.
- **Claude Code**: Start an interactive session inside the workspace (`claude`) and paste the prompt, or run headless:
  ```bash
  claude -p "Use create-framework to build an agentic workflow for competitive market research."
  ```
- **OpenAI Codex CLI**: Run `codex` inside the workspace and paste the prompt, or pass it directly:
  ```bash
  codex "Use create-framework to build my workflow."
  ```
- **OpenClaw & Hermes**: Point the agent at your workspace folder (reads `AGENTS.md`, `.agents/skills/`, plus `.agentic-kit/agents/openclaw-agents.json` / `.agentic-kit/agents/hermes-agents.yaml`) and send the prompt.

---

## Step 4: Run Your Workflow & Quality Gate (`run-process` + `review-output`)

For each cycle, drop any new source files or briefs into `inputs/` and/or include this run's details in your prompt.

### Run the Full Pipeline (`run-process`)
> `Use run-process for this week's issue. Focus on: [topic / links / inputs/notes.md]. Follow every stage, pause at my checkpoints for review, and pass review-output before marking the deliverable final.`

- Any stage marked `"checkpoint": true` in `.agentic-kit/framework.json` pauses and presents intermediate output for your feedback before continuing.
- Before finishing, the agent runs `review-output` to check your deliverable against `qualityRubric`, `guardrails`, and learned rules.

### Run Only the Quality Gate (`review-output`)
Prompt in your harness:
> `Use review-output to audit outputs/my-draft.md against my quality rubric, guardrails, and learned rules, fix any Blockers or Majors, and confirm agentic-kit review passes.`

Or run the automated check directly from your terminal:
```bash
agentic-kit review . --target outputs/my-draft.md
```
This checks deliverable existence/non-emptiness, unresolved placeholders (`TODO:`, `TBD`, `FIXME`, `[INSERT...`), leaked secrets, and rubric/rule context, writing the result to `.agentic-kit/context/last-review.json`.

---

## Step 5: Teach It From Your Feedback (`learn-feedback` & `memory-curator`)

Whenever you want edits or notice a recurring preference, turn your feedback into durable rules:

### Capture Feedback & Propose Rules (`learn-feedback`)
> `Use learn-feedback on outputs/my-draft.md. Feedback: cut the intro to 2 sentences, always link primary sources instead of summaries, and avoid buzzwords. Apply these edits now, propose durable rules for future runs, and wait for my approval before saving and syncing.`

What happens:
1. The AI fixes `outputs/my-draft.md` right away.
2. It separates one-off edits from reusable preferences.
3. It presents proposed rules (title, category, stages, tags, tier) and waits for your explicit approval.
4. Once approved, it runs `agentic-kit memory add` and `agentic-kit sync .` so every harness receives the updated rules.

### Periodic Memory Cleanup & Global Promotion (`memory-curator`)
Once you accumulate 15+ rules or want to promote a local rule (`LR-xxx`) to **all** your workspaces as a global rule (`GR-xxx`):
> `Use memory-curator to audit .agentic-kit/memory/rules.json, consolidate overlapping rules, check the 24 KB AGENTS.md budget, and suggest any rules ready to promote globally.`

---

## Try It Right Away With Included Examples (Skip the Interview)

To test scaffolding and multi-harness compilation immediately using one of the included non-coding blueprints (`examples/weekly-newsletter.framework.json` or `examples/market-research.framework.json`):

```bash
agentic-kit init /tmp/demo-newsletter
agentic-kit scaffold /tmp/demo-newsletter --from ./examples/weekly-newsletter.framework.json
agentic-kit agents list /tmp/demo-newsletter
agentic-kit doctor /tmp/demo-newsletter
```

---

## Optional: Customize Specialist Models Per Harness

Inspect active roles and capability tiers, then override any role's model per harness:

```bash
agentic-kit agents list .
agentic-kit agents models
agentic-kit agents set-model <role-id> . --harness claude --model opus
agentic-kit agents set-model <role-id> . --harness codex --model gpt-5.3-codex --reasoning-effort high
```

In Codex CLI, you can also invoke a generated role profile directly from `.codex/config.toml`:
```bash
codex --profile <role-id> "Audit outputs/latest.md against the rubric."
```

---

## Complete CLI Reference

| Category | Command | Description |
| :--- | :--- | :--- |
| **Bootstrap & Scaffold** | `agentic-kit init [dir] [--topic "..."]` | Create `.agentic-kit/` skeleton, `inputs/`, `outputs/`, `templates/`, and sync starter meta-skills |
| | `agentic-kit scaffold [dir] --from <blueprint.json> [--force]` | Validate blueprint, generate custom `SKILL.md`s, agent roster, `DOMAIN_BRIEF.md`, folders, starter rules & sync |
| | `agentic-kit sync [dir] [--dry-run]` | Compile `AGENTS.md`, `CLAUDE.md`, agents, skills & harness configs (preserving user notes outside markers) |
| | `agentic-kit install-global [--targets ...] [--home <dir>] [--dry-run]` | Install the 5 meta-skills, hooks & global rules across Antigravity, Claude, Codex, OpenClaw, and Hermes |
| | `agentic-kit doctor [dir]` | Check Node version, harness CLIs, blueprint validity, `AGENTS.md` 24 KB budget, sync freshness & memory stats |
| **Quality Gate** | `agentic-kit review [dir] [--target <file>]` | Scan deliverables for emptiness, placeholders (`TODO`, `TBD`, `[INSERT`), secrets, rubric & rules -> `last-review.json` |
| **Specialist Agents** | `agentic-kit agents list [dir]` | List active roles and resolved models across all 5 harnesses |
| | `agentic-kit agents models` | Show the 4 capability tiers and default harness models |
| | `agentic-kit agents set-model <id> [dir] --harness <h> --model <m> [--reasoning-effort <lvl>]` | Pin any role to a specific harness model and re-sync |
| **Learning Memory** | `agentic-kit memory list [dir] [--global]` | List active learned rules |
| | `agentic-kit memory query [dir] [--stage <s>] [--tags <t,...>] [--paths <p,...>] [--query <text>]` | Retrieve scoped rules relevant to the current stage or output |
| | `agentic-kit memory add [dir] --title "..." --rule "..." [--category <cat>] [--stages "..."] [--tags "..."] [--force] [--workspace\|--global]` | Add a rule with token-overlap duplicate detection |
| | `agentic-kit memory reinforce <id> [dir]` | Increment applied count for an existing rule |
| | `agentic-kit memory deprecate <id> [dir] --reason "..."` | Mark an outdated rule deprecated |
| | `agentic-kit memory promote <LR-id> [dir]` | Promote a local rule into global personal memory (`GR-xxx`) |
| | `agentic-kit memory stats [dir]` | Show active/deprecated counts across Local, Workspace, and Global tiers |

*(Every command supports `--json` for structured machine-readable output. `akit` is an alias for `agentic-kit`.)*

---

## How Each Harness Connects (Workspace Files)

- **Antigravity**: `AGENTS.md`, `.agents/skills/*/SKILL.md`, `.agents/agents/roster.json`, `.agents/plugins/agentic-kit/` (`plugin.json`, `hooks.json`, `antigravity-session-start.mjs`).
- **Claude Code**: `CLAUDE.md`, `.claude/skills/*/SKILL.md`, `.claude/agents/*.md`, `.claude/settings.json` (`SessionStart` hook), `.claude-plugin/plugin.json`.
- **OpenAI Codex CLI**: `AGENTS.md`, `.agents/skills/*/SKILL.md`, `.codex/config.toml` (`# AGENTIC-KIT:BEGIN PROFILES` managed profiles).
- **OpenClaw & Hermes**: `AGENTS.md`, `.agents/skills/*/SKILL.md`, `.agentic-kit/agents/openclaw-agents.json`, `.agentic-kit/agents/hermes-agents.yaml`.

---

## Repository Layout

```text
agentic-kit/
├── REQUIREMENTS.md                     # Product & architecture requirements doc
├── README.md
├── docs/HOW_TO_RUN.md                  # Day-1 to Day-N prompts across all 5 harnesses
├── examples/                           # Ready-to-run non-coding framework blueprints
│   ├── weekly-newsletter.framework.json
│   └── market-research.framework.json
├── install.sh / install.ps1            # One-line cross-platform installers
├── package.json / tsconfig.json        # Zero runtime deps; strict erasable TypeScript
├── bin/
│   ├── agentic-kit.ts                  # TypeScript CLI entrypoint
│   └── agentic-kit.mjs                 # Node ESM shim
├── src/
│   ├── cli.ts                          # Command router & flag parser
│   └── lib/
│       ├── types.ts                    # Shared strict TypeScript interfaces
│       ├── fs-utils.ts                 # Safe FS, globbing & non-destructive managed blocks
│       ├── init.ts                     # Workspace initializer
│       ├── blueprint.ts                # Blueprint validator, custom SKILL.md & folder scaffolder
│       ├── agents.ts                   # Role archetypes, tier routing & 5-harness compilers
│       ├── memory.ts                   # 3-tier memory (LR/WR/GR), dedupe, 24 KB budget compiler
│       ├── review.ts                   # Deliverable quality gate & last-review.json writer
│       ├── sync.ts                     # Multi-harness non-destructive compiler
│       ├── install-global.ts           # Global installer for all 5 harness home directories
│       └── doctor.ts                   # Environment, blueprint, budget & memory diagnostics
├── core/
│   ├── agents/                         # 6 reusable generic archetypes & harness tier mappings
│   ├── rules/                          # Canonical operating protocol & learning-loop rules
│   ├── skills/                         # 5 universal meta-skills (create-framework -> memory-curator)
│   └── hooks/                          # Zero-dependency SessionStart hooks (Antigravity & Claude)
├── adapters/                           # Harness template configs
├── memory/rules.json                   # Starter global personal rules (GR-001..GR-004)
└── test/agentic-kit.test.ts            # Native Node test suite (`node --test`)
```

---

## Additional Documentation

- [docs/HOW_TO_RUN.md](docs/HOW_TO_RUN.md) — Day-1 to Day-N prompts and harness quick commands
- [REQUIREMENTS.md](REQUIREMENTS.md) — Architecture, design principles, and functional requirements

---

## Development & Verification

```bash
npm install
npm run typecheck    # tsc --noEmit
npm test             # node --test test/*.test.ts
npm run build        # tsc -> dist/
node ./bin/agentic-kit.mjs doctor .
```
