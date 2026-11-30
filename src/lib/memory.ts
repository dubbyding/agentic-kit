import fs from "node:fs";
import path from "node:path";
import { appendJsonl, matchGlob, readJson, writeJson } from "./fs-utils.ts";
import type { LearnedRule, MemoryStore, MemoryTier } from "./types.ts";

export interface MemoryPaths {
  dir: string;
  rulesFile: string;
  logFile: string;
}

export const CONTEXT_BUDGET_BYTES = 24_000;

export function getLocalMemoryPaths(projectDir: string): MemoryPaths {
  const dir = path.join(path.resolve(projectDir), ".agentic-kit", "memory");
  return {
    dir,
    rulesFile: path.join(dir, "rules.json"),
    logFile: path.join(dir, "review-log.jsonl")
  };
}

export function getGlobalMemoryPaths(toolkitRoot: string): MemoryPaths {
  const dir = path.join(path.resolve(toolkitRoot), "memory");
  return {
    dir,
    rulesFile: path.join(dir, "rules.json"),
    logFile: path.join(dir, "review-log.jsonl")
  };
}

export function findParentWorkspaceMemoryPaths(projectDir: string): MemoryPaths | null {
  const resolved = path.resolve(projectDir);
  let cursor = path.dirname(resolved);
  for (let i = 0; i < 3; i += 1) {
    if (!cursor || cursor === path.dirname(cursor)) break;
    const candidateRules = path.join(cursor, ".agentic-kit", "memory", "rules.json");
    if (fs.existsSync(candidateRules)) {
      return {
        dir: path.join(cursor, ".agentic-kit", "memory"),
        rulesFile: candidateRules,
        logFile: path.join(cursor, ".agentic-kit", "memory", "review-log.jsonl")
      };
    }
    cursor = path.dirname(cursor);
  }
  return null;
}

function normalizeRule(raw: Partial<LearnedRule>, defaultTier: MemoryTier): LearnedRule {
  return {
    id: String(raw.id || "LR-000"),
    title: String(raw.title || "Untitled rule"),
    category: String(raw.category || "general").toLowerCase(),
    stages: Array.isArray(raw.stages) ? raw.stages.map((s) => String(s).toLowerCase()) : [],
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).toLowerCase()) : [],
    scope: String(raw.scope || "**/*"),
    rule: String(raw.rule || ""),
    rationale: raw.rationale ? String(raw.rationale) : undefined,
    source: raw.source ? String(raw.source) : undefined,
    tier: raw.tier || defaultTier,
    status: raw.status === "deprecated" ? "deprecated" : "active",
    deprecatedReason: raw.deprecatedReason,
    deprecatedAt: raw.deprecatedAt,
    appliedCount: typeof raw.appliedCount === "number" ? raw.appliedCount : 0,
    createdAt: raw.createdAt || new Date().toISOString()
  };
}

export function loadMemoryStore(rulesFile: string, defaultTier: MemoryTier = "local"): MemoryStore {
  const raw = readJson<Partial<MemoryStore>>(rulesFile, { version: "1.0.0", rules: [] });
  const rules = Array.isArray(raw.rules)
    ? raw.rules.map((r) => normalizeRule(r, defaultTier))
    : [];
  return {
    version: raw.version || "1.0.0",
    rules
  };
}

export function saveMemoryStore(rulesFile: string, store: MemoryStore): void {
  writeJson(rulesFile, store);
}

export function loadCascadingRules(
  projectDir: string,
  toolkitRoot: string
): {
  local: LearnedRule[];
  workspace: LearnedRule[];
  global: LearnedRule[];
  all: LearnedRule[];
} {
  const localPaths = getLocalMemoryPaths(projectDir);
  const workspacePaths = findParentWorkspaceMemoryPaths(projectDir);
  const globalPaths = getGlobalMemoryPaths(toolkitRoot);

  const local = loadMemoryStore(localPaths.rulesFile, "local").rules.map((r) => ({
    ...r,
    tier: "local" as const
  }));
  const workspace = workspacePaths
    ? loadMemoryStore(workspacePaths.rulesFile, "workspace").rules.map((r) => ({
        ...r,
        tier: "workspace" as const
      }))
    : [];
  const global = loadMemoryStore(globalPaths.rulesFile, "global").rules.map((r) => ({
    ...r,
    tier: "global" as const
  }));

  const seenIds = new Set<string>();
  const all: LearnedRule[] = [];
  for (const r of [...local, ...workspace, ...global]) {
    if (seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    all.push(r);
  }
  return { local, workspace, global, all };
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

export function computeTextSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  const denom = Math.min(setA.size, setB.size);
  return denom === 0 ? 0 : overlap / denom;
}

export function findSimilarRules(
  rules: LearnedRule[],
  candidateText: string,
  threshold = 0.72
): Array<{ rule: LearnedRule; similarity: number }> {
  const matches: Array<{ rule: LearnedRule; similarity: number }> = [];
  for (const r of rules) {
    if (r.status === "deprecated") continue;
    const sim = computeTextSimilarity(`${r.title} ${r.rule}`, candidateText);
    if (sim >= threshold) {
      matches.push({ rule: r, similarity: Number(sim.toFixed(2)) });
    }
  }
  return matches.sort((x, y) => y.similarity - x.similarity);
}

function nextRuleId(rules: LearnedRule[], prefix: "LR" | "WR" | "GR"): string {
  let maxNum = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  for (const r of rules) {
    const m = re.exec(r.id);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

export interface AddRuleInput {
  title: string;
  rule: string;
  category?: string;
  stages?: string[];
  tags?: string[];
  scope?: string;
  rationale?: string;
  source?: string;
}

export interface AddRuleOptions {
  tier?: MemoryTier;
  force?: boolean;
}

export interface AddRuleResult {
  added: boolean;
  reason?: string;
  rule?: LearnedRule;
  duplicates?: Array<{ id: string; title: string; similarity: number }>;
}

export function addLearnedRule(
  projectDir: string,
  toolkitRoot: string,
  input: AddRuleInput,
  options: AddRuleOptions = {}
): AddRuleResult {
  const tier: MemoryTier = options.tier || "local";
  const targetPaths =
    tier === "global"
      ? getGlobalMemoryPaths(toolkitRoot)
      : tier === "workspace"
        ? findParentWorkspaceMemoryPaths(projectDir) || getLocalMemoryPaths(projectDir)
        : getLocalMemoryPaths(projectDir);

  const store = loadMemoryStore(targetPaths.rulesFile, tier);
  const similar = findSimilarRules(store.rules, `${input.title} ${input.rule}`);

  if (similar.length > 0 && !options.force) {
    return {
      added: false,
      reason: "duplicate_detected",
      duplicates: similar.map((s) => ({
        id: s.rule.id,
        title: s.rule.title,
        similarity: s.similarity
      }))
    };
  }

  const prefix = tier === "global" ? "GR" : tier === "workspace" ? "WR" : "LR";
  const newRule: LearnedRule = {
    id: nextRuleId(store.rules, prefix),
    title: input.title.trim(),
    category: (input.category || "general").toLowerCase(),
    stages: (input.stages || []).map((s) => s.trim().toLowerCase()).filter(Boolean),
    tags: (input.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
    scope: input.scope || "**/*",
    rule: input.rule.trim(),
    rationale: input.rationale?.trim(),
    source: input.source?.trim(),
    tier,
    status: "active",
    appliedCount: 0,
    createdAt: new Date().toISOString()
  };

  store.rules.push(newRule);
  saveMemoryStore(targetPaths.rulesFile, store);
  appendJsonl(targetPaths.logFile, {
    event: "rule_added",
    timestamp: newRule.createdAt,
    id: newRule.id,
    tier,
    title: newRule.title
  });

  return { added: true, rule: newRule };
}

export function reinforceRule(
  projectDir: string,
  toolkitRoot: string,
  id: string
): { updated: boolean; rule?: LearnedRule } {
  const candidates: Array<{ paths: MemoryPaths; tier: MemoryTier }> = [
    { paths: getLocalMemoryPaths(projectDir), tier: "local" },
    { paths: getGlobalMemoryPaths(toolkitRoot), tier: "global" }
  ];
  const ws = findParentWorkspaceMemoryPaths(projectDir);
  if (ws) candidates.splice(1, 0, { paths: ws, tier: "workspace" });

  for (const c of candidates) {
    const store = loadMemoryStore(c.paths.rulesFile, c.tier);
    const found = store.rules.find((r) => r.id.toUpperCase() === id.toUpperCase());
    if (found) {
      found.appliedCount += 1;
      saveMemoryStore(c.paths.rulesFile, store);
      appendJsonl(c.paths.logFile, {
        event: "rule_reinforced",
        timestamp: new Date().toISOString(),
        id: found.id,
        appliedCount: found.appliedCount
      });
      return { updated: true, rule: found };
    }
  }
  return { updated: false };
}

export function deprecateRule(
  projectDir: string,
  toolkitRoot: string,
  id: string,
  reason: string
): { updated: boolean; rule?: LearnedRule } {
  const candidates: Array<{ paths: MemoryPaths; tier: MemoryTier }> = [
    { paths: getLocalMemoryPaths(projectDir), tier: "local" },
    { paths: getGlobalMemoryPaths(toolkitRoot), tier: "global" }
  ];
  const ws = findParentWorkspaceMemoryPaths(projectDir);
  if (ws) candidates.splice(1, 0, { paths: ws, tier: "workspace" });

  for (const c of candidates) {
    const store = loadMemoryStore(c.paths.rulesFile, c.tier);
    const found = store.rules.find((r) => r.id.toUpperCase() === id.toUpperCase());
    if (found) {
      found.status = "deprecated";
      found.deprecatedReason = reason;
      found.deprecatedAt = new Date().toISOString();
      saveMemoryStore(c.paths.rulesFile, store);
      appendJsonl(c.paths.logFile, {
        event: "rule_deprecated",
        timestamp: found.deprecatedAt,
        id: found.id,
        reason
      });
      return { updated: true, rule: found };
    }
  }
  return { updated: false };
}

export function promoteRule(
  projectDir: string,
  toolkitRoot: string,
  localId: string,
  force = false
): AddRuleResult & { sourceId?: string } {
  const localPaths = getLocalMemoryPaths(projectDir);
  const localStore = loadMemoryStore(localPaths.rulesFile, "local");
  const found = localStore.rules.find((r) => r.id.toUpperCase() === localId.toUpperCase());
  if (!found) {
    return { added: false, reason: `Rule ${localId} not found in local memory.` };
  }

  const res = addLearnedRule(
    projectDir,
    toolkitRoot,
    {
      title: found.title,
      rule: found.rule,
      category: found.category,
      stages: found.stages,
      tags: found.tags,
      scope: found.scope,
      rationale: found.rationale,
      source: `promoted:${found.id}`
    },
    { tier: "global", force }
  );

  return { ...res, sourceId: found.id };
}

export interface QueryRulesOptions {
  stage?: string;
  tags?: string[];
  paths?: string[];
  category?: string;
  query?: string;
  includeDeprecated?: boolean;
}

export function queryRules(
  projectDir: string,
  toolkitRoot: string,
  options: QueryRulesOptions = {}
): LearnedRule[] {
  const { all } = loadCascadingRules(projectDir, toolkitRoot);
  const stageFilter = options.stage?.trim().toLowerCase();
  const tagFilters = (options.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const pathFilters = (options.paths || []).map((p) => p.trim()).filter(Boolean);
  const catFilter = options.category?.trim().toLowerCase();
  const queryText = options.query?.trim().toLowerCase();

  return all.filter((r) => {
    if (!options.includeDeprecated && r.status === "deprecated") return false;
    if (catFilter && r.category !== catFilter) return false;
    if (stageFilter && r.stages.length > 0 && !r.stages.includes(stageFilter)) return false;
    if (
      tagFilters.length > 0 &&
      !tagFilters.some((t) => r.tags.includes(t) || r.category === t)
    ) {
      return false;
    }
    if (pathFilters.length > 0 && !pathFilters.some((p) => matchGlob(r.scope || "**/*", p))) {
      return false;
    }
    if (queryText) {
      const hay = `${r.id} ${r.title} ${r.rule} ${r.tags.join(" ")} ${r.stages.join(" ")}`.toLowerCase();
      const terms = queryText.split(/\s+/).filter(Boolean);
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}

export interface CompileRulesOptions {
  heading?: string;
  maxBytes?: number;
}

export function compileLearnedRulesMarkdown(
  rules: LearnedRule[],
  options: CompileRulesOptions = {}
): string {
  const heading = options.heading || "## Learned Rules";
  const maxBytes = options.maxBytes ?? 14_000;
  const active = rules.filter((r) => r.status !== "deprecated");

  if (active.length === 0) {
    return `${heading}\n\n_No active learned rules yet. Give feedback on deliverables using \`learn-feedback\` to teach this workflow._\n`;
  }

  const lines: string[] = [
    heading,
    "",
    "_Auto-compiled from approved rules. Query stage-specific rules with `agentic-kit memory query . --stage <stage>`._",
    ""
  ];
  const spilled: LearnedRule[] = [];

  for (const r of active) {
    const meta: string[] = [];
    if (r.stages.length > 0) meta.push(`stages: ${r.stages.join(",")}`);
    if (r.tags.length > 0) meta.push(`tags: ${r.tags.join(",")}`);
    const metaSuffix = meta.length > 0 ? ` _(${meta.join(" | ")})_` : "";
    const entry = `- **${r.id} [${r.category}] — ${r.title}**: ${r.rule}${metaSuffix}`;
    const candidate = [...lines, entry].join("\n");
    if (Buffer.byteLength(candidate, "utf8") <= maxBytes) {
      lines.push(entry);
    } else {
      spilled.push(r);
    }
  }

  if (spilled.length > 0) {
    lines.push("");
    lines.push(
      `### On-Demand Rule Index (${spilled.length} additional rules — query with \`agentic-kit memory query\`)`
    );
    for (const r of spilled) {
      lines.push(`- \`${r.id}\`: ${r.title} (${r.category})`);
    }
  }

  return lines.join("\n") + "\n";
}

export function getMemoryStats(projectDir: string, toolkitRoot: string) {
  const { local, workspace, global } = loadCascadingRules(projectDir, toolkitRoot);
  const summarize = (list: LearnedRule[]) => ({
    total: list.length,
    active: list.filter((r) => r.status !== "deprecated").length,
    deprecated: list.filter((r) => r.status === "deprecated").length,
    applications: list.reduce((sum, r) => sum + (r.appliedCount || 0), 0)
  });

  return {
    local: summarize(local),
    workspace: summarize(workspace),
    global: summarize(global)
  };
}
