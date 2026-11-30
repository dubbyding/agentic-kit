import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { validateBlueprint } from "./blueprint.ts";
import { readJson } from "./fs-utils.ts";
import { CONTEXT_BUDGET_BYTES, getLocalMemoryPaths, getMemoryStats } from "./memory.ts";

export interface DoctorCheck {
  name: string;
  ok: boolean;
  detail: string;
  warning?: boolean;
}

export interface DoctorReport {
  ok: boolean;
  projectDir: string;
  checks: DoctorCheck[];
  memory: ReturnType<typeof getMemoryStats>;
}

function commandExists(cmd: string): boolean {
  const probe = spawnSync("which", [cmd], { stdio: "ignore" });
  return probe.status === 0;
}

export function runDoctor(projectDir: string, toolkitRoot: string): DoctorReport {
  const resolved = path.resolve(projectDir);
  const checks: DoctorCheck[] = [];

  const nodeMajor = Number(process.versions.node.split(".")[0]);
  checks.push({
    name: "node_version",
    ok: nodeMajor >= 22,
    detail: `Node ${process.versions.node} (requires >= 22.18)`
  });

  const harnesses = ["agy", "claude", "codex", "openclaw", "hermes"].filter((c) =>
    commandExists(c)
  );
  checks.push({
    name: "harness_clis",
    ok: true,
    warning: harnesses.length === 0,
    detail:
      harnesses.length > 0
        ? `Detected: ${harnesses.join(", ")}`
        : "No standalone harness CLIs on PATH (IDE / chat skills still work via AGENTS.md & .agents/skills/)"
  });

  const frameworkPath = path.join(resolved, ".agentic-kit", "framework.json");
  if (fs.existsSync(frameworkPath)) {
    const raw = readJson<unknown>(frameworkPath, null);
    const val = validateBlueprint(raw);
    checks.push({
      name: "framework_blueprint",
      ok: val.valid,
      detail: val.valid
        ? `Valid blueprint: "${val.blueprint?.topic}" (${val.blueprint?.roles.length} roles, ${val.blueprint?.pipeline.length} stages)`
        : `Invalid blueprint: ${val.errors.join("; ")}`
    });
  } else {
    checks.push({
      name: "framework_blueprint",
      ok: true,
      warning: true,
      detail: "No .agentic-kit/framework.json yet (run `create-framework` or `agentic-kit scaffold`)."
    });
  }

  const agentsMdPath = path.join(resolved, "AGENTS.md");
  if (fs.existsSync(agentsMdPath)) {
    const bytes = fs.statSync(agentsMdPath).size;
    checks.push({
      name: "agents_md_budget",
      ok: bytes <= CONTEXT_BUDGET_BYTES,
      detail: `AGENTS.md is ${bytes} / ${CONTEXT_BUDGET_BYTES} bytes`
    });

    const localRules = getLocalMemoryPaths(resolved).rulesFile;
    if (fs.existsSync(localRules)) {
      const stale = fs.statSync(localRules).mtimeMs > fs.statSync(agentsMdPath).mtimeMs + 500;
      checks.push({
        name: "sync_freshness",
        ok: !stale,
        warning: stale,
        detail: stale ? "rules.json is newer than AGENTS.md — run `agentic-kit sync`" : "In sync"
      });
    }
  } else {
    checks.push({
      name: "agents_md_budget",
      ok: true,
      warning: true,
      detail: "AGENTS.md not generated yet (run `agentic-kit init` or `agentic-kit sync`)."
    });
  }

  const memory = getMemoryStats(resolved, toolkitRoot);
  const ok = checks.every((c) => c.ok);

  return {
    ok,
    projectDir: resolved,
    checks,
    memory
  };
}
