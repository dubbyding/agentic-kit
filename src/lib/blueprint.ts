import fs from "node:fs";
import path from "node:path";
import { ensureDir, readJson, slugify, writeJson, writeText } from "./fs-utils.ts";
import { addLearnedRule } from "./memory.ts";
import { syncProject } from "./sync.ts";
import type {
  AgentRoleSpec,
  CustomSkillSpec,
  FrameworkBlueprint,
  ProjectRosterFile
} from "./types.ts";

export interface BlueprintValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  blueprint?: FrameworkBlueprint;
}

export function validateBlueprint(raw: unknown): BlueprintValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== "object") {
    return { valid: false, errors: ["Blueprint must be a JSON object."], warnings };
  }

  const obj = raw as Partial<FrameworkBlueprint>;
  if (!obj.topic || typeof obj.topic !== "string" || !obj.topic.trim()) {
    errors.push("Missing required non-empty string field: `topic`.");
  }
  if (!Array.isArray(obj.roles) || obj.roles.length === 0) {
    errors.push("Missing required non-empty array: `roles`.");
  }
  if (!Array.isArray(obj.pipeline) || obj.pipeline.length === 0) {
    errors.push("Missing required non-empty array: `pipeline`.");
  }

  const roleIds = new Set<string>();
  if (Array.isArray(obj.roles)) {
    for (const r of obj.roles) {
      if (!r || typeof r !== "object" || !r.id || !r.role) {
        errors.push("Every role in `roles` must include `id` and `role`.");
        continue;
      }
      if (roleIds.has(r.id)) {
        errors.push(`Duplicate role id: \`${r.id}\`.`);
      }
      roleIds.add(r.id);
    }
    if (obj.roles.length > 6) {
      warnings.push(
        `Blueprint defines ${obj.roles.length} roles; simplicity guideline (GR-002) recommends 3-5.`
      );
    }
  }

  if (Array.isArray(obj.pipeline)) {
    for (const step of obj.pipeline) {
      if (!step || typeof step !== "object" || !step.stage || !step.agent || !step.skill) {
        errors.push("Every item in `pipeline` must include `stage`, `agent`, and `skill`.");
        continue;
      }
      if (roleIds.size > 0 && !roleIds.has(step.agent)) {
        errors.push(
          `Pipeline stage \`${step.stage}\` references unknown agent \`${step.agent}\`.`
        );
      }
    }
  }

  if (Array.isArray(obj.customSkills) && obj.customSkills.length > 6) {
    warnings.push(
      `Blueprint defines ${obj.customSkills.length} custom skills; simplicity guideline (GR-002) recommends 2-4.`
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  const normalized: FrameworkBlueprint = {
    version: obj.version || "1.0.0",
    topic: obj.topic!.trim(),
    slug: obj.slug ? slugify(obj.slug) : slugify(obj.topic!),
    description: obj.description,
    autonomyMode: obj.autonomyMode || "approve-checkpoints",
    cadence: obj.cadence || "on-demand",
    deliverables:
      Array.isArray(obj.deliverables) && obj.deliverables.length > 0
        ? obj.deliverables
        : [
            {
              name: "Primary Deliverable",
              format: "markdown",
              pathPattern: "outputs/deliverable.md"
            }
          ],
    roles: obj.roles!,
    pipeline: obj.pipeline!,
    customSkills: obj.customSkills || [],
    qualityRubric: obj.qualityRubric || [],
    recommendedTools: obj.recommendedTools || [],
    guardrails: obj.guardrails || [],
    starterRules: obj.starterRules || []
  };

  return { valid: true, errors, warnings, blueprint: normalized };
}

export function generateCustomSkillMarkdown(
  skill: CustomSkillSpec,
  blueprint: FrameworkBlueprint,
  stageAgent?: AgentRoleSpec
): string {
  const lines: string[] = [
    "---",
    `name: ${skill.name}`,
    `description: ${skill.description.replace(/\s+/g, " ").trim()}`,
    "---",
    "",
    `# ${skill.name} (${blueprint.topic})`,
    "",
    `- **Pipeline Stage:** \`${skill.stage}\``,
    `- **Assigned Role:** ${stageAgent ? `${stageAgent.role} (\`${stageAgent.id}\`)` : "Configured stage role"}`,
    "",
    "## 1. Check Context & Learned Rules First",
    "```bash",
    `agentic-kit memory query . --stage ${skill.stage}`,
    "```",
    "",
    "## 2. Execution Steps",
    ...skill.steps.map((s, idx) => `${idx + 1}. ${s}`)
  ];

  if (skill.outputs && skill.outputs.length > 0) {
    lines.push("", "## 3. Expected Outputs", ...skill.outputs.map((o) => `- \`${o}\``));
  }

  if (blueprint.guardrails && blueprint.guardrails.length > 0) {
    lines.push("", "## 4. Guardrails", ...blueprint.guardrails.map((g) => `- ${g}`));
  }

  return lines.join("\n") + "\n";
}

export function generateDomainBriefMarkdown(blueprint: FrameworkBlueprint): string {
  const lines: string[] = [
    `# Domain Brief — ${blueprint.topic}`,
    "",
    blueprint.description || "_Custom agentic workflow scaffolded by Agentic Kit._",
    "",
    `- **Slug:** \`${blueprint.slug}\``,
    `- **Cadence:** ${blueprint.cadence || "on-demand"}`,
    `- **Autonomy Mode:** ${blueprint.autonomyMode || "approve-checkpoints"}`,
    "",
    "## Deliverables",
    ...blueprint.deliverables.map(
      (d) =>
        `- **${d.name}** (${d.format}) -> \`${d.pathPattern}\`${d.description ? ` — ${d.description}` : ""}`
    ),
    "",
    "## Pipeline",
    ...blueprint.pipeline.map(
      (p, i) =>
        `${i + 1}. **${p.stage}** (\`${p.agent}\` via \`${p.skill}\`)${p.checkpoint ? " — _Human Checkpoint_" : ""}${p.description ? `: ${p.description}` : ""}`
    )
  ];

  if (blueprint.qualityRubric && blueprint.qualityRubric.length > 0) {
    lines.push("", "## Quality Rubric", ...blueprint.qualityRubric.map((q) => `- ${q}`));
  }
  if (blueprint.guardrails && blueprint.guardrails.length > 0) {
    lines.push("", "## Guardrails", ...blueprint.guardrails.map((g) => `- ${g}`));
  }

  return lines.join("\n") + "\n";
}

function resolveDeliverableDirectories(projectDir: string, blueprint: FrameworkBlueprint): string[] {
  const dirs = new Set<string>(["inputs", "outputs", "templates"]);
  for (const d of blueprint.deliverables) {
    const clean = d.pathPattern.replace(/\\/g, "/");
    const dirPart = path.posix.dirname(clean);
    if (dirPart && dirPart !== "." && !dirPart.includes("*")) {
      dirs.add(dirPart);
    }
  }
  return [...dirs].map((d) => path.join(projectDir, d));
}

export interface ScaffoldResult {
  ok: boolean;
  projectDir: string;
  topic?: string;
  errors: string[];
  warnings: string[];
  generatedSkills: string[];
  starterRulesAdded: number;
  directoriesCreated: string[];
}

export function scaffoldFromBlueprint(
  projectDir: string,
  toolkitRoot: string,
  options: { fromFile?: string; blueprint?: FrameworkBlueprint; force?: boolean } = {}
): ScaffoldResult {
  const resolved = path.resolve(projectDir);
  let raw: unknown = options.blueprint;

  if (!raw && options.fromFile) {
    const absSource = path.isAbsolute(options.fromFile)
      ? options.fromFile
      : path.join(resolved, options.fromFile);
    if (!fs.existsSync(absSource)) {
      return {
        ok: false,
        projectDir: resolved,
        errors: [`Blueprint file not found: ${options.fromFile}`],
        warnings: [],
        generatedSkills: [],
        starterRulesAdded: 0,
        directoriesCreated: []
      };
    }
    raw = readJson<unknown>(absSource, null);
  }

  const validation = validateBlueprint(raw);
  if (!validation.valid || !validation.blueprint) {
    return {
      ok: false,
      projectDir: resolved,
      errors: validation.errors,
      warnings: validation.warnings,
      generatedSkills: [],
      starterRulesAdded: 0,
      directoriesCreated: []
    };
  }

  const bp = validation.blueprint;

  // Create workspace folders
  const dirs = [
    path.join(resolved, ".agentic-kit", "context"),
    path.join(resolved, ".agentic-kit", "memory"),
    path.join(resolved, ".agentic-kit", "skills"),
    path.join(resolved, ".agentic-kit", "agents"),
    ...resolveDeliverableDirectories(resolved, bp)
  ];
  for (const dir of dirs) ensureDir(dir);

  // Persist canonical framework.json
  writeJson(path.join(resolved, ".agentic-kit", "framework.json"), bp);

  // Persist custom roster.json
  const roster: ProjectRosterFile = {
    version: bp.version,
    description: `Role roster for ${bp.topic}`,
    pipeline: bp.pipeline.map((p) => p.agent),
    agents: bp.roles
  };
  writeJson(path.join(resolved, ".agentic-kit", "agents", "roster.json"), roster);

  // Generate custom skills (never overwrite reserved meta-skills)
  const reservedMetaSkills = new Set([
    "create-framework",
    "run-process",
    "review-output",
    "learn-feedback",
    "memory-curator"
  ]);
  const generatedSkills: string[] = [];
  for (const skill of bp.customSkills || []) {
    if (reservedMetaSkills.has(skill.name)) continue;
    const stageEntry = bp.pipeline.find((p) => p.skill === skill.name || p.stage === skill.stage);
    const stageAgent = stageEntry
      ? bp.roles.find((r) => r.id === stageEntry.agent)
      : undefined;
    const skillPath = path.join(resolved, ".agentic-kit", "skills", skill.name, "SKILL.md");
    writeText(skillPath, generateCustomSkillMarkdown(skill, bp, stageAgent));
    generatedSkills.push(skill.name);
  }

  // Write DOMAIN_BRIEF.md
  const domainBriefPath = path.join(resolved, ".agentic-kit", "context", "DOMAIN_BRIEF.md");
  if (!fs.existsSync(domainBriefPath) || options.force) {
    writeText(domainBriefPath, generateDomainBriefMarkdown(bp));
  }

  // Seed starter rules idempotently
  let starterRulesAdded = 0;
  for (const rule of bp.starterRules || []) {
    const res = addLearnedRule(resolved, toolkitRoot, {
      title: rule.title,
      category: rule.category,
      stages: rule.stages,
      tags: rule.tags,
      scope: rule.scope || "**/*",
      rule: rule.rule,
      rationale: rule.rationale,
      source: `blueprint:${bp.slug}`
    });
    if (res.added) starterRulesAdded += 1;
  }

  syncProject(resolved, toolkitRoot);

  return {
    ok: true,
    projectDir: resolved,
    topic: bp.topic,
    errors: [],
    warnings: validation.warnings,
    generatedSkills,
    starterRulesAdded,
    directoriesCreated: dirs.map((d) => path.relative(resolved, d) || ".")
  };
}
