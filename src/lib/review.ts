import fs from "node:fs";
import path from "node:path";
import { readJson, readText, toPosixPath, writeJson } from "./fs-utils.ts";
import { CONTEXT_BUDGET_BYTES, getLocalMemoryPaths, queryRules } from "./memory.ts";
import type { FrameworkBlueprint, QualityReviewReport, ReviewFinding } from "./types.ts";

const PLACEHOLDER_PATTERNS: Array<{ code: string; regex: RegExp; label: string }> = [
  { code: "PLACEHOLDER_TODO", regex: /\b(TODO|FIXME|TBD)\s*:/, label: "Unresolved TODO/TBD/FIXME marker" },
  { code: "PLACEHOLDER_INSERT", regex: /\[INSERT[^\]]*\]/i, label: "Unresolved [INSERT ...] placeholder" },
  { code: "MERGE_MARKER", regex: /^(<{7}|={7}|>{7})/m, label: "Unresolved merge conflict marker" }
];

const SECRET_PATTERNS: Array<{ code: string; regex: RegExp; label: string }> = [
  { code: "SECRET_PRIVATE_KEY", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, label: "Private key material detected" },
  { code: "SECRET_AWS_KEY", regex: /\bAKIA[0-9A-Z]{16}\b/, label: "AWS access key ID pattern detected" },
  { code: "SECRET_GITHUB_TOKEN", regex: /\b(ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/, label: "GitHub token pattern detected" },
  { code: "SECRET_API_KEY", regex: /\bsk-[A-Za-z0-9_-]{20,}\b/, label: "Secret API key pattern (`sk-...`) detected" }
];

function collectOutputFiles(dirPath: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dirPath)) return results;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectOutputFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

export interface ReviewOptions {
  target?: string;
}

export function runQualityReview(
  projectDir: string,
  toolkitRoot: string,
  options: ReviewOptions = {}
): QualityReviewReport {
  const resolved = path.resolve(projectDir);
  const frameworkPath = path.join(resolved, ".agentic-kit", "framework.json");
  const framework = readJson<FrameworkBlueprint | null>(frameworkPath, null);

  const blockers: ReviewFinding[] = [];
  const warnings: ReviewFinding[] = [];

  if (!framework) {
    warnings.push({
      severity: "warning",
      code: "NO_FRAMEWORK",
      message: "No `.agentic-kit/framework.json` found yet. Run `create-framework` or `agentic-kit scaffold`."
    });
  }

  const researchBriefPath = path.join(resolved, ".agentic-kit", "context", "RESEARCH_BRIEF.md");
  if (!fs.existsSync(researchBriefPath)) {
    warnings.push({
      severity: "warning",
      code: "NO_RESEARCH_BRIEF",
      message: "Missing `.agentic-kit/context/RESEARCH_BRIEF.md`."
    });
  }

  let targetFiles: string[] = [];
  if (options.target) {
    const absTarget = path.isAbsolute(options.target)
      ? options.target
      : path.join(resolved, options.target);
    if (!fs.existsSync(absTarget)) {
      blockers.push({
        severity: "blocker",
        code: "TARGET_MISSING",
        message: `Target deliverable does not exist: ${options.target}`,
        file: options.target
      });
    } else {
      targetFiles = [absTarget];
    }
  } else {
    targetFiles = collectOutputFiles(path.join(resolved, "outputs"));
    if (targetFiles.length === 0) {
      warnings.push({
        severity: "warning",
        code: "NO_OUTPUTS_FOUND",
        message: "No files found in `outputs/` to review (pass `--target <file>` to check a specific deliverable)."
      });
    }
  }

  for (const absFile of targetFiles) {
    const rel = toPosixPath(path.relative(resolved, absFile));
    const content = readText(absFile, "");
    if (!content.trim()) {
      blockers.push({
        severity: "blocker",
        code: "EMPTY_DELIVERABLE",
        message: `Deliverable is empty: ${rel}`,
        file: rel
      });
      continue;
    }

    for (const p of PLACEHOLDER_PATTERNS) {
      if (p.regex.test(content)) {
        blockers.push({
          severity: "blocker",
          code: p.code,
          message: `${p.label} in ${rel}`,
          file: rel
        });
      }
    }

    for (const s of SECRET_PATTERNS) {
      if (s.regex.test(content)) {
        blockers.push({
          severity: "blocker",
          code: s.code,
          message: `${s.label} in ${rel}`,
          file: rel
        });
      }
    }
  }

  // Context budget & sync freshness checks
  const agentsMdPath = path.join(resolved, "AGENTS.md");
  if (fs.existsSync(agentsMdPath)) {
    const bytes = fs.statSync(agentsMdPath).size;
    if (bytes > CONTEXT_BUDGET_BYTES) {
      warnings.push({
        severity: "warning",
        code: "CONTEXT_BUDGET_EXCEEDED",
        message: `AGENTS.md is ${bytes} bytes (exceeds ${CONTEXT_BUDGET_BYTES} byte limit). Run \`agentic-kit sync\` or curate rules.`,
        file: "AGENTS.md"
      });
    }
    const localMem = getLocalMemoryPaths(resolved);
    if (fs.existsSync(localMem.rulesFile)) {
      const rulesMtime = fs.statSync(localMem.rulesFile).mtimeMs;
      const agentsMtime = fs.statSync(agentsMdPath).mtimeMs;
      if (rulesMtime > agentsMtime + 500) {
        warnings.push({
          severity: "warning",
          code: "STALE_SYNC",
          message: "`.agentic-kit/memory/rules.json` is newer than `AGENTS.md`. Run `agentic-kit sync`.",
          file: ".agentic-kit/memory/rules.json"
        });
      }
    }
  }

  const relTargets = targetFiles.map((f) => toPosixPath(path.relative(resolved, f)));
  const applicableRules = queryRules(resolved, toolkitRoot, {
    paths: relTargets.length > 0 ? relTargets : undefined
  }).map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    stages: r.stages,
    rule: r.rule,
    tier: r.tier || "local"
  }));

  const report: QualityReviewReport = {
    ok: blockers.length === 0,
    projectDir: resolved,
    checkedAt: new Date().toISOString(),
    topic: framework?.topic || null,
    targets: relTargets,
    blockers,
    warnings,
    qualityRubric: framework?.qualityRubric || [],
    guardrails: framework?.guardrails || [],
    applicableRules
  };

  writeJson(path.join(resolved, ".agentic-kit", "context", "last-review.json"), report);
  return report;
}
