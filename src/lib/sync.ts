import fs from "node:fs";
import path from "node:path";
import {
  renderAgentsTableMarkdown,
  resolveAgentRoster,
  writeAntigravityRoster,
  writeClaudeAgents,
  writeCodexProfiles,
  writeHermesAgents,
  writeOpenClawAgents
} from "./agents.ts";
import {
  copyDirRecursive,
  readJson,
  readText,
  upsertManagedBlock,
  writeJson,
  writeText
} from "./fs-utils.ts";
import {
  CONTEXT_BUDGET_BYTES,
  compileLearnedRulesMarkdown,
  loadCascadingRules
} from "./memory.ts";
import type { FrameworkBlueprint } from "./types.ts";

export interface SyncProjectResult {
  projectDir: string;
  dryRun: boolean;
  agentsMdBytes: number;
  customSkillsCount: number;
  metaSkillsCount: number;
  activeRulesCount: number;
  filesWritten: string[];
}

function buildFrameworkOverviewSection(framework: FrameworkBlueprint | null, domainBrief: string): string {
  if (!framework) {
    return [
      "## Active Workflow",
      "",
      "_No custom framework scaffolded yet. Run the `create-framework` skill (topic -> AI web search -> custom questions -> blueprint approval) or run `agentic-kit scaffold --from <blueprint.json>`._"
    ].join("\n");
  }

  const lines: string[] = [
    `## Active Workflow — ${framework.topic}`,
    ""
  ];
  if (framework.description) lines.push(framework.description, "");
  if (framework.cadence || framework.autonomyMode) {
    lines.push(
      `- **Cadence**: ${framework.cadence || "on-demand"} | **Autonomy**: ${framework.autonomyMode || "approve-checkpoints"}`
    );
  }
  if (framework.deliverables.length > 0) {
    lines.push(
      `- **Deliverables**: ${framework.deliverables.map((d) => `${d.name} (\`${d.pathPattern}\`)`).join(", ")}`
    );
  }

  lines.push("", "### Pipeline Stages", "");
  lines.push("| Order | Stage | Assigned Role | Skill | Human Checkpoint |");
  lines.push("| :---: | :--- | :--- | :--- | :---: |");
  framework.pipeline.forEach((step, idx) => {
    lines.push(
      `| ${idx + 1} | \`${step.stage}\` | \`${step.agent}\` | \`${step.skill}\` | ${step.checkpoint ? "Yes (Pause)" : "No"} |`
    );
  });

  if (framework.qualityRubric && framework.qualityRubric.length > 0) {
    lines.push("", "### Quality Gate Rubric", "");
    for (const item of framework.qualityRubric) {
      lines.push(`- ${item}`);
    }
  }

  if (framework.guardrails && framework.guardrails.length > 0) {
    lines.push("", "### Guardrails", "");
    for (const item of framework.guardrails) {
      lines.push(`- ${item}`);
    }
  }

  if (domainBrief.trim()) {
    lines.push("", "_Full domain context: `.agentic-kit/context/DOMAIN_BRIEF.md`_");
  }

  return lines.join("\n");
}

function syncSkillFolder(srcDir: string, destDir: string, dryRun: boolean): number {
  if (!fs.existsSync(srcDir)) return 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const files = copyDirRecursive(
      path.join(srcDir, entry.name),
      path.join(destDir, entry.name),
      { dryRun }
    );
    if (files.length > 0) count += 1;
  }
  return count;
}

export function syncProject(
  projectDir: string,
  toolkitRoot: string,
  options: { dryRun?: boolean } = {}
): SyncProjectResult {
  const resolved = path.resolve(projectDir);
  const dryRun = Boolean(options.dryRun);
  const filesWritten: string[] = [];

  const framework = readJson<FrameworkBlueprint | null>(
    path.join(resolved, ".agentic-kit", "framework.json"),
    null
  );
  const domainBrief = readText(path.join(resolved, ".agentic-kit", "context", "DOMAIN_BRIEF.md"), "");
  const coreProtocol = readText(path.join(toolkitRoot, "core", "rules", "core-protocol.md"), "");
  const learningLoop = readText(path.join(toolkitRoot, "core", "rules", "learning-loop.md"), "");

  const roles = resolveAgentRoster(resolved, toolkitRoot);
  const { all: allRules } = loadCascadingRules(resolved, toolkitRoot);

  const staticSections = [
    coreProtocol.trim(),
    learningLoop.trim(),
    buildFrameworkOverviewSection(framework, domainBrief),
    "## Specialist Role Roster\n\n" + renderAgentsTableMarkdown(roles)
  ]
    .filter(Boolean)
    .join("\n\n");

  const existingAgentsMd = readText(path.join(resolved, "AGENTS.md"), "");
  const staticBytes = Buffer.byteLength(staticSections, "utf8");
  const ruleBudget = Math.max(2_500, CONTEXT_BUDGET_BYTES - staticBytes - 1_500);

  const compiledRules = compileLearnedRulesMarkdown(allRules, {
    heading: "## Learned Rules (Active Preferences & Guardrails)",
    maxBytes: ruleBudget
  });

  const innerContent = `${staticSections}\n\n${compiledRules.trim()}`;
  const defaultHeader = framework
    ? `# ${framework.topic} — Agentic Workspace\n\nAdd your personal notes outside the \`AGENTIC-KIT:BEGIN\` / \`AGENTIC-KIT:END\` markers; \`agentic-kit sync\` preserves them.`
    : `# Agentic Kit Workspace\n\nAdd your personal notes outside the \`AGENTIC-KIT:BEGIN\` / \`AGENTIC-KIT:END\` markers; \`agentic-kit sync\` preserves them.`;

  const nextAgentsMd = upsertManagedBlock(existingAgentsMd, "CORE-AND-MEMORY", innerContent, {
    defaultHeader
  });
  const agentsMdBytes = Buffer.byteLength(nextAgentsMd, "utf8");

  if (!dryRun) writeText(path.join(resolved, "AGENTS.md"), nextAgentsMd);
  filesWritten.push("AGENTS.md");

  const existingClaudeMd = readText(path.join(resolved, "CLAUDE.md"), "");
  const nextClaudeMd = upsertManagedBlock(existingClaudeMd, "CORE-AND-MEMORY", innerContent, {
    defaultHeader: defaultHeader.replace("Agentic Workspace", "Claude Code Workspace")
  });
  if (!dryRun) writeText(path.join(resolved, "CLAUDE.md"), nextClaudeMd);
  filesWritten.push("CLAUDE.md");

  // Sync canonical meta-skills + custom domain skills into .agents/skills and .claude/skills
  const metaSkillsDir = path.join(toolkitRoot, "core", "skills");
  const customSkillsDir = path.join(resolved, ".agentic-kit", "skills");
  const agySkillsDest = path.join(resolved, ".agents", "skills");
  const claudeSkillsDest = path.join(resolved, ".claude", "skills");

  const metaSkillsCount = syncSkillFolder(metaSkillsDir, agySkillsDest, dryRun);
  syncSkillFolder(metaSkillsDir, claudeSkillsDest, dryRun);
  const customSkillsCount = syncSkillFolder(customSkillsDir, agySkillsDest, dryRun);
  syncSkillFolder(customSkillsDir, claudeSkillsDest, dryRun);
  filesWritten.push(".agents/skills/", ".claude/skills/");

  // Antigravity roster & plugin hooks
  writeAntigravityRoster(path.join(resolved, ".agents", "agents", "roster.json"), roles, dryRun);
  const agyPluginDir = path.join(resolved, ".agents", "plugins", "agentic-kit");
  copyDirRecursive(path.join(toolkitRoot, "core", "hooks"), path.join(resolved, ".agentic-kit", "hooks"), { dryRun });
  if (!dryRun) {
    writeJson(
      path.join(agyPluginDir, "plugin.json"),
      readJson(path.join(toolkitRoot, "adapters", "antigravity", "plugin.template.json"), {
        name: "agentic-kit"
      })
    );
    writeJson(path.join(agyPluginDir, "hooks.json"), {
      "agentic-kit": {
        SessionStart: [
          {
            type: "command",
            command: "node .agentic-kit/hooks/antigravity-session-start.mjs",
            timeout: 10
          }
        ]
      }
    });
  }
  filesWritten.push(".agents/agents/roster.json", ".agents/plugins/agentic-kit/");

  // Claude agents, plugin & settings.json
  writeClaudeAgents(path.join(resolved, ".claude", "agents"), roles, dryRun);
  if (!dryRun) {
    writeJson(
      path.join(resolved, ".claude-plugin", "plugin.json"),
      readJson(path.join(toolkitRoot, "adapters", "claude", "plugin.template.json"), {
        name: "agentic-kit"
      })
    );
    const claudeSettingsPath = path.join(resolved, ".claude", "settings.json");
    const existingSettings = readJson<Record<string, unknown>>(claudeSettingsPath, {});
    const templateSettings = readJson<{ hooks?: Record<string, unknown> }>(
      path.join(toolkitRoot, "adapters", "claude", "settings.template.json"),
      {}
    );
    const existingHooks = (existingSettings.hooks as Record<string, unknown>) || {};
    writeJson(claudeSettingsPath, {
      ...existingSettings,
      hooks: {
        ...existingHooks,
        ...(templateSettings.hooks || {})
      }
    });
  }
  filesWritten.push(".claude/agents/", ".claude/settings.json", ".claude-plugin/plugin.json");

  // Codex profiles
  writeCodexProfiles(path.join(resolved, ".codex", "config.toml"), toolkitRoot, roles, dryRun);
  filesWritten.push(".codex/config.toml");

  // OpenClaw & Hermes configs
  writeOpenClawAgents(
    path.join(resolved, ".agentic-kit", "agents", "openclaw-agents.json"),
    roles,
    dryRun
  );
  writeHermesAgents(
    path.join(resolved, ".agentic-kit", "agents", "hermes-agents.yaml"),
    roles,
    dryRun
  );
  filesWritten.push(
    ".agentic-kit/agents/openclaw-agents.json",
    ".agentic-kit/agents/hermes-agents.yaml"
  );

  return {
    projectDir: resolved,
    dryRun,
    agentsMdBytes,
    customSkillsCount,
    metaSkillsCount,
    activeRulesCount: allRules.filter((r) => r.status !== "deprecated").length,
    filesWritten
  };
}
