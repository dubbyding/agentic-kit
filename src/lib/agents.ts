import path from "node:path";
import { readJson, readText, upsertHashManagedBlock, writeJson, writeText } from "./fs-utils.ts";
import type {
  AgentModelOverride,
  AgentRoleSpec,
  AgentsManifest,
  ArchetypesFile,
  CapabilityTier,
  CodexTierDefault,
  HarnessModelsFile,
  HarnessName,
  ProjectRosterFile,
  ResolvedAgentRole
} from "./types.ts";

export const SUPPORTED_HARNESSES: readonly HarnessName[] = [
  "antigravity",
  "claude",
  "codex",
  "openclaw",
  "hermes"
] as const;

export function loadArchetypes(toolkitRoot: string): ArchetypesFile {
  return readJson<ArchetypesFile>(
    path.join(toolkitRoot, "core", "agents", "archetypes.json"),
    { version: "1.0.0", pipeline: [], archetypes: [] }
  );
}

export function loadHarnessModels(toolkitRoot: string): HarnessModelsFile {
  return readJson<HarnessModelsFile>(
    path.join(toolkitRoot, "core", "agents", "harness-models.json"),
    {
      version: "1.0.0",
      tiers: {
        "reasoning-heavy": "Reasoning & review",
        "primary-worker": "Primary execution",
        "fast-research": "Fast scouting",
        "fast-worker": "Fast verification"
      },
      harnesses: {
        antigravity: {
          label: "Antigravity",
          supportedModels: ["pro", "inherit", "flash", "flash_lite"],
          tierDefaults: {
            "reasoning-heavy": "pro",
            "primary-worker": "inherit",
            "fast-research": "flash",
            "fast-worker": "flash"
          }
        },
        claude: {
          label: "Claude Code",
          supportedModels: ["opus", "sonnet", "haiku", "inherit"],
          tierDefaults: {
            "reasoning-heavy": "opus",
            "primary-worker": "sonnet",
            "fast-research": "haiku",
            "fast-worker": "sonnet"
          }
        },
        codex: {
          label: "OpenAI Codex CLI",
          supportedModels: ["gpt-5.3-codex", "gpt-5.2-codex", "gpt-5.1-codex-mini", "inherit"],
          tierDefaults: {
            "reasoning-heavy": { model: "inherit", reasoningEffort: "high" },
            "primary-worker": { model: "inherit", reasoningEffort: "medium" },
            "fast-research": { model: "inherit", reasoningEffort: "low" },
            "fast-worker": { model: "inherit", reasoningEffort: "low" }
          }
        },
        openclaw: {
          label: "OpenClaw",
          supportedModels: ["primary-reasoning", "primary-coding", "fast-default", "inherit"],
          tierDefaults: {
            "reasoning-heavy": "primary-reasoning",
            "primary-worker": "primary-coding",
            "fast-research": "fast-default",
            "fast-worker": "fast-default"
          }
        },
        hermes: {
          label: "Hermes Agent",
          supportedModels: ["reasoning", "coding", "fast", "inherit"],
          tierDefaults: {
            "reasoning-heavy": "reasoning",
            "primary-worker": "coding",
            "fast-research": "fast",
            "fast-worker": "fast"
          }
        }
      }
    }
  );
}

export function getProjectRosterPath(projectDir: string): string {
  return path.join(path.resolve(projectDir), ".agentic-kit", "agents", "roster.json");
}

export function loadProjectRoster(projectDir: string, toolkitRoot: string): ProjectRosterFile {
  const localRoster = readJson<ProjectRosterFile | null>(getProjectRosterPath(projectDir), null);
  if (localRoster && Array.isArray(localRoster.agents) && localRoster.agents.length > 0) {
    return localRoster;
  }
  const archetypes = loadArchetypes(toolkitRoot);
  return {
    version: archetypes.version,
    description: "Default Agentic Kit role roster (customize via create-framework / scaffold).",
    pipeline: archetypes.pipeline,
    agents: archetypes.archetypes
  };
}

export function getAgentsManifestPath(projectDir: string): string {
  return path.join(path.resolve(projectDir), ".agentic-kit", "agents.manifest.json");
}

export function loadOrBuildAgentsManifest(projectDir: string): AgentsManifest {
  const manifestPath = getAgentsManifestPath(projectDir);
  const existing = readJson<Partial<AgentsManifest> | null>(manifestPath, null);
  return {
    version: existing?.version || "1.0.0",
    overrides: existing?.overrides || {}
  };
}

export function saveAgentsManifest(projectDir: string, manifest: AgentsManifest): void {
  writeJson(getAgentsManifestPath(projectDir), manifest);
}

export function setAgentModelOverride(
  projectDir: string,
  agentId: string,
  harness: HarnessName,
  override: AgentModelOverride
): AgentsManifest {
  const manifest = loadOrBuildAgentsManifest(projectDir);
  manifest.overrides[agentId] = manifest.overrides[agentId] || {};
  manifest.overrides[agentId][harness] = {
    ...(manifest.overrides[agentId][harness] || {}),
    ...override
  };
  saveAgentsManifest(projectDir, manifest);
  return manifest;
}

function resolveSimpleModel(
  modelsFile: HarnessModelsFile,
  harness: Exclude<HarnessName, "codex">,
  tier: CapabilityTier,
  override?: AgentModelOverride
): string {
  if (override?.model) return override.model;
  const spec = modelsFile.harnesses[harness]?.tierDefaults?.[tier];
  return typeof spec === "string" ? spec : "inherit";
}

function resolveCodexModel(
  modelsFile: HarnessModelsFile,
  tier: CapabilityTier,
  override?: AgentModelOverride
): CodexTierDefault {
  const spec = modelsFile.harnesses.codex?.tierDefaults?.[tier];
  const base: CodexTierDefault =
    typeof spec === "object" && spec !== null
      ? spec
      : { model: "inherit", reasoningEffort: "medium" };
  return {
    model: override?.model || base.model,
    reasoningEffort: override?.reasoningEffort || base.reasoningEffort
  };
}

export function resolveAgentRoster(
  projectDir: string,
  toolkitRoot: string
): ResolvedAgentRole[] {
  const roster = loadProjectRoster(projectDir, toolkitRoot);
  const modelsFile = loadHarnessModels(toolkitRoot);
  const manifest = loadOrBuildAgentsManifest(projectDir);

  return roster.agents.map((agent) => {
    const ov = manifest.overrides[agent.id] || {};
    return {
      ...agent,
      resolvedModels: {
        antigravity: resolveSimpleModel(modelsFile, "antigravity", agent.tier, ov.antigravity),
        claude: resolveSimpleModel(modelsFile, "claude", agent.tier, ov.claude),
        codex: resolveCodexModel(modelsFile, agent.tier, ov.codex),
        openclaw: resolveSimpleModel(modelsFile, "openclaw", agent.tier, ov.openclaw),
        hermes: resolveSimpleModel(modelsFile, "hermes", agent.tier, ov.hermes)
      }
    };
  });
}

export function inferClaudeTools(agent: AgentRoleSpec): string {
  if (agent.tools?.claude) return agent.tools.claude;
  return agent.writeAccess
    ? "Read, Edit, Write, MultiEdit, Grep, Glob, Bash"
    : "Read, Grep, Glob, WebSearch, WebFetch";
}

export function writeClaudeAgents(
  destDir: string,
  roles: ResolvedAgentRole[],
  dryRun = false
): string[] {
  const written: string[] = [];
  for (const r of roles) {
    const filePath = path.join(destDir, `${r.id}.md`);
    const lines = [
      "---",
      `name: ${r.id}`,
      `description: ${r.whenToUse.replace(/\s+/g, " ").trim()}`,
      `tools: ${inferClaudeTools(r)}`,
      `model: ${r.resolvedModels.claude}`,
      "---",
      "",
      `# ${r.role}`,
      "",
      ...(r.instructions || []).map((step) => `- ${step}`),
      ""
    ];
    if (!dryRun) writeText(filePath, lines.join("\n"));
    written.push(filePath);
  }
  return written;
}

export function writeAntigravityRoster(
  destFile: string,
  roles: ResolvedAgentRole[],
  dryRun = false
): void {
  const payload = {
    version: "1.0.0",
    generatedBy: "agentic-kit",
    agents: roles.map((r) => ({
      typeName: r.id,
      role: r.role,
      tier: r.tier,
      model: r.resolvedModels.antigravity,
      enableWriteTools: r.tools?.antigravity?.enableWriteTools ?? r.writeAccess,
      enableMCPTools: r.tools?.antigravity?.enableMCPTools ?? true,
      whenToUse: r.whenToUse,
      systemPrompt: [`You are ${r.role}.`, ...r.instructions].join("\n")
    }))
  };
  if (!dryRun) writeJson(destFile, payload);
}

export function writeCodexProfiles(
  configTomlPath: string,
  toolkitRoot: string,
  roles: ResolvedAgentRole[],
  dryRun = false
): void {
  const templatePath = path.join(toolkitRoot, "adapters", "codex", "config.template.toml");
  const defaultHeader = readText(templatePath, "# Generated by Agentic Kit for OpenAI Codex CLI");
  const existing = readText(configTomlPath, "");

  const blocks = roles.map((r) => {
    const sandbox = r.writeAccess ? "workspace-write" : "read-only";
    const lines = [
      `[profiles.${r.id}]`,
      `sandbox_mode = "${sandbox}"`,
      `model_reasoning_effort = "${r.resolvedModels.codex.reasoningEffort}"`
    ];
    if (r.resolvedModels.codex.model && r.resolvedModels.codex.model !== "inherit") {
      lines.push(`model = "${r.resolvedModels.codex.model}"`);
    }
    return lines.join("\n");
  });

  const updated = upsertHashManagedBlock(existing, "PROFILES", blocks.join("\n\n"), {
    defaultHeader
  });
  if (!dryRun) writeText(configTomlPath, updated);
}

export function writeOpenClawAgents(
  destFile: string,
  roles: ResolvedAgentRole[],
  dryRun = false
): void {
  const payload = {
    version: "1.0.0",
    generatedBy: "agentic-kit",
    agents: roles.map((r) => ({
      id: r.id,
      role: r.role,
      tier: r.tier,
      model: r.resolvedModels.openclaw,
      writeAccess: r.writeAccess,
      instructions: r.instructions
    }))
  };
  if (!dryRun) writeJson(destFile, payload);
}

export function writeHermesAgents(
  destFile: string,
  roles: ResolvedAgentRole[],
  dryRun = false
): void {
  const lines: string[] = [
    "# Generated by Agentic Kit for Hermes Agent",
    "version: '1.0.0'",
    "agents:"
  ];
  for (const r of roles) {
    lines.push(`  ${r.id}:`);
    lines.push(`    role: "${r.role.replace(/"/g, '\\"')}"`);
    lines.push(`    tier: ${r.tier}`);
    lines.push(`    model: ${r.resolvedModels.hermes}`);
    lines.push(`    write_access: ${r.writeAccess}`);
  }
  if (!dryRun) writeText(destFile, lines.join("\n") + "\n");
}

export function renderAgentsTableMarkdown(roles: ResolvedAgentRole[]): string {
  const rows = [
    "| Role ID | Responsibility | Write | Antigravity | Claude | Codex | OpenClaw / Hermes |",
    "| :--- | :--- | :---: | :--- | :--- | :--- | :--- |"
  ];
  for (const r of roles) {
    const codexLabel =
      r.resolvedModels.codex.model === "inherit"
        ? `inherit (${r.resolvedModels.codex.reasoningEffort})`
        : `${r.resolvedModels.codex.model} (${r.resolvedModels.codex.reasoningEffort})`;
    rows.push(
      `| \`${r.id}\` | ${r.role} | ${r.writeAccess ? "Yes" : "No"} | \`${r.resolvedModels.antigravity}\` | \`${r.resolvedModels.claude}\` | \`${codexLabel}\` | \`${r.resolvedModels.openclaw}\` / \`${r.resolvedModels.hermes}\` |`
    );
  }
  return rows.join("\n");
}
