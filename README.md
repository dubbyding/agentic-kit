# Agentic Kit (`agentic-kit`)

A zero-dependency, cross-harness **Topic-to-Agentic-Framework builder** for **Antigravity**, **Claude Code**, **OpenAI Codex CLI**, **OpenClaw**, and **Hermes Agent**.

Name any topic or recurring process -> the AI **searches the web** for proven best practices -> asks **5-8 tailored questions** about your workflow -> generates a **simple, self-improving agentic framework** (3-5 specialist roles, 2-4 custom skills, quality gate, 3-tier memory, and native configs for all 5 harnesses).

---

## How the Full System Works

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

## Quick Start

### Requirements
- **Node.js `>= 22.18`** (strict TypeScript with erasable syntax — Node executes `.ts` natively with zero runtime dependencies).

### Install Locally from Clone
```bash
npm install          # devDependencies only (typescript, @types/node)
npm link             # exposes `agentic-kit` and `akit` globally
agentic-kit install-global
agentic-kit doctor
```

Or run directly without linking:
```bash
node ./bin/agentic-kit.mjs <command>
```

### Bootstrap Any New Topic Workspace
```bash
mkdir my-newsletter && cd my-newsletter
agentic-kit init . --topic "Weekly AI Engineering Newsletter"
```
Then open the folder in **Antigravity**, **Claude Code**, **Codex CLI**, **OpenClaw**, or **Hermes** and say:
> `Use the create-framework skill to research my topic, ask me tailored questions, and scaffold my agentic workflow.`

Or test scaffolding immediately with one of the included examples:
```bash
agentic-kit init /tmp/demo-newsletter
agentic-kit scaffold /tmp/demo-newsletter --from ./examples/weekly-newsletter.framework.json
agentic-kit doctor /tmp/demo-newsletter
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
| | `agentic-kit agents set-model <id> --harness <h> --model <m> [--reasoning-effort <lvl>]` | Pin any role to a specific harness model and re-sync |
| **Learning Memory** | `agentic-kit memory list [dir] [--global]` | List active learned rules |
| | `agentic-kit memory query [dir] [--stage <s>] [--tags <t,...>] [--paths <p,...>] [--query <text>]` | Retrieve scoped rules relevant to the current stage or output |
| | `agentic-kit memory add [dir] --title "..." --rule "..." [--category <cat>] [--stages "..."] [--tags "..."] [--force] [--workspace\|--global]` | Add a rule with token-overlap duplicate detection |
| | `agentic-kit memory reinforce <id> [dir]` | Increment applied count for an existing rule |
| | `agentic-kit memory deprecate <id> [dir] --reason "..."` | Mark an outdated rule deprecated |
| | `agentic-kit memory promote <LR-id> [dir]` | Promote a local rule into global personal memory (`GR-xxx`) |
| | `agentic-kit memory stats [dir]` | Show active/deprecated counts across Local, Workspace, and Global tiers |

*(Every command supports `--json` for structured machine-readable output. `akit` is an alias for `agentic-kit`.)*

---

## How Each Harness Connects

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

## Development & Verification

```bash
npm install
npm run typecheck    # tsc --noEmit
npm test             # node --test test/*.test.ts
npm run build        # tsc -> dist/
node ./bin/agentic-kit.mjs doctor .
```
