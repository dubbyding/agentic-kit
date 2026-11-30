import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadHarnessModels,
  resolveAgentRoster,
  setAgentModelOverride,
  SUPPORTED_HARNESSES
} from "./lib/agents.ts";
import { scaffoldFromBlueprint } from "./lib/blueprint.ts";
import { runDoctor } from "./lib/doctor.ts";
import { initWorkspace } from "./lib/init.ts";
import { installGlobal } from "./lib/install-global.ts";
import {
  addLearnedRule,
  deprecateRule,
  getMemoryStats,
  promoteRule,
  queryRules,
  reinforceRule
} from "./lib/memory.ts";
import { runQualityReview } from "./lib/review.ts";
import { syncProject } from "./lib/sync.ts";
import type { HarnessName, MemoryTier } from "./lib/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const TOOLKIT_ROOT = path.resolve(__dirname, "..");

export type FlagValue = string | boolean;

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, FlagValue>;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, FlagValue> = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (token === "-h") {
      flags.help = true;
    } else if (token === "-v") {
      flags.version = true;
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function strFlag(flags: Record<string, FlagValue>, key: string): string | undefined {
  const v = flags[key];
  return typeof v === "string" ? v : undefined;
}

function boolFlag(flags: Record<string, FlagValue>, key: string): boolean {
  return flags[key] === true || flags[key] === "true";
}

function csvFlag(flags: Record<string, FlagValue>, key: string): string[] | undefined {
  const v = strFlag(flags, key);
  if (!v) return undefined;
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function printOutput(data: unknown, asJson: boolean, humanLines: string[]): void {
  if (asJson) {
    process.stdout.write(JSON.stringify(data, null, 2) + "\n");
  } else {
    process.stdout.write(humanLines.join("\n") + "\n");
  }
}

function usageText(): string {
  return [
    "agentic-kit — Topic-to-Agentic-Framework builder & cross-harness workflow toolkit",
    "",
    "Usage:",
    "  agentic-kit <command> [args] [flags]",
    "",
    "Commands:",
    "  init [dir] [--topic \"...\"]               Initialize .agentic-kit/ workspace & meta-skills",
    "  scaffold [dir] --from <file> [--force]    Validate blueprint, generate custom skills/roles & sync",
    "  sync [dir] [--dry-run]                    Compile AGENTS.md, CLAUDE.md, skills & 5 harness configs",
    "  review [dir] [--target <file>]            Run deliverable Quality Gate -> last-review.json",
    "  memory <list|query|add|reinforce|deprecate|promote|stats> [dir]",
    "  agents <list|models|set-model> [dir]",
    "  install-global [--targets ...] [--home <dir>] [--dry-run]",
    "  doctor [dir]                              Check environment, blueprint, budget & sync health",
    "",
    "Global flags:",
    "  --json                                    Output structured JSON",
    "  --help, -h                                Show help"
  ].join("\n");
}

export async function runCli(argv: string[]): Promise<number> {
  const { positionals, flags } = parseArgs(argv);
  const asJson = boolFlag(flags, "json");

  if (boolFlag(flags, "version")) {
    printOutput({ version: "1.0.0" }, asJson, ["agentic-kit v1.0.0"]);
    return 0;
  }

  const cmd = positionals[0];
  if (!cmd || cmd === "help" || boolFlag(flags, "help")) {
    process.stdout.write(usageText() + "\n");
    return 0;
  }

  if (cmd === "init") {
    const dir = positionals[1] || ".";
    const res = initWorkspace(dir, TOOLKIT_ROOT, { topic: strFlag(flags, "topic") });
    printOutput(res, asJson, [
      `Initialized Agentic Kit workspace at ${res.projectDir}`,
      `Meta-skills synced: ${res.metaSkillsSynced} | AGENTS.md: ${res.agentsMdBytes} bytes`,
      res.topic
        ? `Topic recorded: "${res.topic}". Open in your AI harness and run \`create-framework\`.`
        : "Next: Open this folder in your AI harness and run the `create-framework` skill."
    ]);
    return 0;
  }

  if (cmd === "scaffold") {
    const dir = positionals[1] || ".";
    const fromFile = strFlag(flags, "from") || ".agentic-kit/framework.json";
    const res = scaffoldFromBlueprint(dir, TOOLKIT_ROOT, {
      fromFile,
      force: boolFlag(flags, "force")
    });
    if (!res.ok) {
      printOutput(res, asJson, [
        "Blueprint validation failed:",
        ...res.errors.map((e) => `  - ${e}`)
      ]);
      return 1;
    }
    printOutput(res, asJson, [
      `Scaffolded framework "${res.topic}" at ${res.projectDir}`,
      `Custom skills generated (${res.generatedSkills.length}): ${res.generatedSkills.join(", ") || "none"}`,
      `Starter rules added: ${res.starterRulesAdded}`,
      ...res.warnings.map((w) => `Warning: ${w}`)
    ]);
    return 0;
  }

  if (cmd === "sync") {
    const dir = positionals[1] || ".";
    const res = syncProject(dir, TOOLKIT_ROOT, { dryRun: boolFlag(flags, "dryRun") || boolFlag(flags, "dry-run") });
    printOutput(res, asJson, [
      `${res.dryRun ? "[dry-run] " : ""}Synced ${res.projectDir}`,
      `AGENTS.md: ${res.agentsMdBytes} bytes | Meta-skills: ${res.metaSkillsCount} | Custom skills: ${res.customSkillsCount} | Active rules: ${res.activeRulesCount}`
    ]);
    return 0;
  }

  if (cmd === "review") {
    const dir = positionals[1] || ".";
    const res = runQualityReview(dir, TOOLKIT_ROOT, { target: strFlag(flags, "target") });
    printOutput(res, asJson, [
      `Quality Review: ${res.ok ? "PASS" : "FAIL"} (${res.blockers.length} blockers, ${res.warnings.length} warnings)`,
      ...res.blockers.map((b) => `  [BLOCKER] ${b.code}: ${b.message}`),
      ...res.warnings.map((w) => `  [WARN]    ${w.code}: ${w.message}`),
      `Applicable learned rules: ${res.applicableRules.length}`
    ]);
    return res.ok ? 0 : 1;
  }

  if (cmd === "install-global") {
    const res = installGlobal(TOOLKIT_ROOT, {
      homeDir: strFlag(flags, "home"),
      dryRun: boolFlag(flags, "dryRun") || boolFlag(flags, "dry-run"),
      targets: csvFlag(flags, "targets")
    });
    printOutput(res, asJson, [
      `${res.dryRun ? "[dry-run] " : ""}Installed Agentic Kit globally under ${res.homeDir}`,
      `Targets: ${res.targets.join(", ")} | Global rules: ${res.globalRuleCount}`
    ]);
    return 0;
  }

  if (cmd === "doctor") {
    const dir = positionals[1] || ".";
    const res = runDoctor(dir, TOOLKIT_ROOT);
    printOutput(res, asJson, [
      `Agentic Kit Doctor (${res.projectDir}): ${res.ok ? "HEALTHY" : "ISSUES FOUND"}`,
      ...res.checks.map(
        (c) => `  ${c.ok ? (c.warning ? "[WARN]" : "[OK]  ") : "[FAIL]"} ${c.name}: ${c.detail}`
      ),
      `Memory: local=${res.memory.local.active} active, workspace=${res.memory.workspace.active} active, global=${res.memory.global.active} active`
    ]);
    return res.ok ? 0 : 1;
  }

  if (cmd === "memory") {
    const sub = positionals[1];
    if (sub === "list" || sub === "query") {
      const dir = positionals[2] || ".";
      const rules = queryRules(dir, TOOLKIT_ROOT, {
        stage: strFlag(flags, "stage"),
        tags: csvFlag(flags, "tags"),
        paths: csvFlag(flags, "paths"),
        category: strFlag(flags, "category"),
        query: strFlag(flags, "query"),
        includeDeprecated: boolFlag(flags, "all")
      }).filter((r) => (boolFlag(flags, "global") ? r.tier === "global" : true));
      printOutput({ count: rules.length, rules }, asJson, [
        `Found ${rules.length} rule(s):`,
        ...rules.map((r) => `  ${r.id} [${r.tier}/${r.category}] ${r.title}: ${r.rule}`)
      ]);
      return 0;
    }

    if (sub === "add") {
      const dir = positionals[2] || ".";
      const title = strFlag(flags, "title");
      const rule = strFlag(flags, "rule");
      if (!title || !rule) {
        printOutput(
          { added: false, error: "Both --title and --rule are required." },
          asJson,
          ["Error: both --title and --rule are required."]
        );
        return 1;
      }
      const tier: MemoryTier = boolFlag(flags, "global")
        ? "global"
        : boolFlag(flags, "workspace")
          ? "workspace"
          : "local";
      const res = addLearnedRule(
        dir,
        TOOLKIT_ROOT,
        {
          title,
          rule,
          category: strFlag(flags, "category"),
          stages: csvFlag(flags, "stages"),
          tags: csvFlag(flags, "tags"),
          scope: strFlag(flags, "scope"),
          rationale: strFlag(flags, "rationale"),
          source: strFlag(flags, "source")
        },
        { tier, force: boolFlag(flags, "force") }
      );
      printOutput(
        res,
        asJson,
        res.added
          ? [`Added ${res.rule?.id} [${tier}]: ${res.rule?.title}`]
          : [`Blocked (${res.reason}): similar rule(s) exist — pass --force to add anyway.`]
      );
      return res.added ? 0 : 1;
    }

    if (sub === "reinforce") {
      const id = positionals[2];
      const dir = positionals[3] || ".";
      if (!id) return 1;
      const res = reinforceRule(dir, TOOLKIT_ROOT, id);
      printOutput(res, asJson, [
        res.updated ? `Reinforced ${res.rule?.id} (appliedCount=${res.rule?.appliedCount})` : `Rule ${id} not found.`
      ]);
      return res.updated ? 0 : 1;
    }

    if (sub === "deprecate") {
      const id = positionals[2];
      const dir = positionals[3] || ".";
      const reason = strFlag(flags, "reason") || "Superseded";
      if (!id) return 1;
      const res = deprecateRule(dir, TOOLKIT_ROOT, id, reason);
      printOutput(res, asJson, [
        res.updated ? `Deprecated ${res.rule?.id}: ${reason}` : `Rule ${id} not found.`
      ]);
      return res.updated ? 0 : 1;
    }

    if (sub === "promote") {
      const id = positionals[2];
      const dir = positionals[3] || ".";
      if (!id) return 1;
      const res = promoteRule(dir, TOOLKIT_ROOT, id, boolFlag(flags, "force"));
      printOutput(
        res,
        asJson,
        res.added
          ? [`Promoted ${res.sourceId} -> global ${res.rule?.id}`]
          : [`Failed to promote ${id}: ${res.reason}`]
      );
      return res.added ? 0 : 1;
    }

    if (sub === "stats") {
      const dir = positionals[2] || ".";
      const stats = getMemoryStats(dir, TOOLKIT_ROOT);
      printOutput(stats, asJson, [
        `Memory stats for ${path.resolve(dir)}:`,
        `  local:     ${stats.local.active} active / ${stats.local.total} total (${stats.local.applications} applications)`,
        `  workspace: ${stats.workspace.active} active / ${stats.workspace.total} total`,
        `  global:    ${stats.global.active} active / ${stats.global.total} total`
      ]);
      return 0;
    }
  }

  if (cmd === "agents") {
    const sub = positionals[1] || "list";
    if (sub === "models") {
      const models = loadHarnessModels(TOOLKIT_ROOT);
      printOutput(models, asJson, [
        "Capability tiers:",
        ...Object.entries(models.tiers).map(([k, v]) => `  - ${k}: ${v}`)
      ]);
      return 0;
    }

    if (sub === "list") {
      const dir = positionals[2] || ".";
      const roles = resolveAgentRoster(dir, TOOLKIT_ROOT);
      printOutput({ roles }, asJson, [
        `Agent roles (${roles.length}):`,
        ...roles.map(
          (r) =>
            `  - ${r.id} (${r.tier}): antigravity=${r.resolvedModels.antigravity}, claude=${r.resolvedModels.claude}, codex=${r.resolvedModels.codex.model}(${r.resolvedModels.codex.reasoningEffort})`
        )
      ]);
      return 0;
    }

    if (sub === "set-model") {
      const agentId = positionals[2];
      const dir = positionals[3] || ".";
      const harness = strFlag(flags, "harness") as HarnessName | undefined;
      const model = strFlag(flags, "model");
      const reasoningEffort = strFlag(flags, "reasoning-effort") as
        | "low"
        | "medium"
        | "high"
        | undefined;
      if (!agentId || !harness || !SUPPORTED_HARNESSES.includes(harness) || (!model && !reasoningEffort)) {
        printOutput(
          { updated: false, error: "Usage: agents set-model <id> [dir] --harness <h> --model <m>" },
          asJson,
          ["Usage: agentic-kit agents set-model <id> [dir] --harness <antigravity|claude|codex|openclaw|hermes> --model <m>"]
        );
        return 1;
      }
      const manifest = setAgentModelOverride(dir, agentId, harness, { model, reasoningEffort });
      syncProject(dir, TOOLKIT_ROOT);
      printOutput({ updated: true, agentId, harness, manifest }, asJson, [
        `Updated ${agentId} on ${harness} and synced workspace.`
      ]);
      return 0;
    }
  }

  process.stderr.write(`Unknown command: ${cmd}\n\n${usageText()}\n`);
  return 1;
}
