import os from "node:os";
import path from "node:path";
import { resolveAgentRoster } from "./agents.ts";
import {
  copyDirRecursive,
  readJson,
  readText,
  upsertManagedBlock,
  writeJson,
  writeText
} from "./fs-utils.ts";
import {
  compileLearnedRulesMarkdown,
  getGlobalMemoryPaths,
  loadMemoryStore
} from "./memory.ts";

const ALL_TARGETS = ["antigravity", "claude", "codex", "openclaw", "hermes"] as const;

export interface InstallGlobalResult {
  homeDir: string;
  dryRun: boolean;
  targets: string[];
  globalRuleCount: number;
  installed: Array<{ target: string; destination: string; fileCount: number }>;
}

export function installGlobal(
  toolkitRoot: string,
  options: { homeDir?: string; dryRun?: boolean; targets?: string[] } = {}
): InstallGlobalResult {
  const homeDir = options.homeDir ? path.resolve(options.homeDir) : os.homedir();
  const dryRun = Boolean(options.dryRun);
  const requestedTargets =
    Array.isArray(options.targets) && options.targets.length > 0
      ? options.targets.map((t) => t.toLowerCase())
      : [...ALL_TARGETS];

  const srcSkillsDir = path.join(toolkitRoot, "core", "skills");
  const srcHooksDir = path.join(toolkitRoot, "core", "hooks");
  const coreProtocol = readText(path.join(toolkitRoot, "core", "rules", "core-protocol.md"));
  const learningLoop = readText(path.join(toolkitRoot, "core", "rules", "learning-loop.md"));

  const globalMemPaths = getGlobalMemoryPaths(toolkitRoot);
  const globalStore = loadMemoryStore(globalMemPaths.rulesFile, "global");
  const compiledGlobal = compileLearnedRulesMarkdown(globalStore.rules, {
    heading: "## Global Agentic Kit Rules"
  });

  const sharedGlobalInstructions = [
    coreProtocol.trim(),
    learningLoop.trim(),
    compiledGlobal.trim(),
    `Agentic Kit Path: \`${path.resolve(toolkitRoot)}\``
  ].join("\n\n");

  const installed: Array<{ target: string; destination: string; fileCount: number }> = [];

  const doCopy = (src: string, dest: string, label: string): void => {
    const files = copyDirRecursive(src, dest, { dryRun });
    installed.push({ target: label, destination: dest, fileCount: files.length });
  };

  const doUpsertMd = (
    filePath: string,
    blockId: string,
    header: string,
    label: string
  ): void => {
    const existing = readText(filePath, "");
    const next = upsertManagedBlock(existing, blockId, sharedGlobalInstructions, {
      defaultHeader: header
    });
    if (!dryRun) writeText(filePath, next);
    installed.push({ target: label, destination: filePath, fileCount: 1 });
  };

  if (requestedTargets.includes("antigravity")) {
    const agySkills = path.join(homeDir, ".gemini", "config", "skills");
    const agyPluginDir = path.join(homeDir, ".gemini", "config", "plugins", "agentic-kit");
    doCopy(srcSkillsDir, agySkills, "antigravity:skills");
    doCopy(srcHooksDir, path.join(agyPluginDir, "hooks"), "antigravity:plugin-hooks");
    if (!dryRun) {
      writeJson(
        path.join(agyPluginDir, "plugin.json"),
        readJson<Record<string, unknown>>(
          path.join(toolkitRoot, "adapters", "antigravity", "plugin.template.json"),
          { name: "agentic-kit" }
        )
      );
      writeJson(path.join(agyPluginDir, "hooks.json"), {
        "agentic-kit": {
          SessionStart: [
            {
              type: "command",
              command: "node ./hooks/antigravity-session-start.mjs",
              timeout: 10
            }
          ]
        }
      });
    }
    doUpsertMd(
      path.join(agyPluginDir, "rules", "AGENTS.md"),
      "GLOBAL-CORE",
      "# Agentic Kit Global Rules (Antigravity)",
      "antigravity:plugin-rules"
    );
  }

  if (requestedTargets.includes("claude")) {
    doCopy(srcSkillsDir, path.join(homeDir, ".claude", "skills"), "claude:skills");
    doCopy(srcHooksDir, path.join(homeDir, ".claude", "agentic-kit-hooks"), "claude:hooks");
    doUpsertMd(
      path.join(homeDir, ".claude", "CLAUDE.md"),
      "GLOBAL-CORE",
      "# Agentic Kit Global Rules (Claude Code)",
      "claude:CLAUDE.md"
    );
    const roles = resolveAgentRoster(toolkitRoot, toolkitRoot);
    const agentsDir = path.join(homeDir, ".claude", "agents");
    if (!dryRun) {
      for (const r of roles) {
        const md = [
          "---",
          `name: ${r.id}`,
          `description: ${r.whenToUse.replace(/\s+/g, " ").trim()}`,
          `model: ${r.resolvedModels.claude}`,
          "---",
          "",
          `# ${r.role}`,
          "",
          ...r.instructions.map((s) => `- ${s}`),
          ""
        ].join("\n");
        writeText(path.join(agentsDir, `${r.id}.md`), md);
      }
    }
    installed.push({ target: "claude:agents", destination: agentsDir, fileCount: roles.length });
  }

  if (requestedTargets.includes("codex")) {
    doCopy(srcSkillsDir, path.join(homeDir, ".agents", "skills"), "codex:skills");
    doUpsertMd(
      path.join(homeDir, ".codex", "AGENTS.md"),
      "GLOBAL-CORE",
      "# Agentic Kit Global Rules (Codex CLI)",
      "codex:AGENTS.md"
    );
  }

  if (requestedTargets.includes("openclaw")) {
    doCopy(srcSkillsDir, path.join(homeDir, ".agents", "skills"), "openclaw:skills");
    const dest = path.join(homeDir, ".openclaw", "agentic-kit");
    doCopy(path.join(toolkitRoot, "adapters", "openclaw"), dest, "openclaw:adapter");
  }

  if (requestedTargets.includes("hermes")) {
    doCopy(srcSkillsDir, path.join(homeDir, ".hermes", "skills"), "hermes:skills");
    const dest = path.join(homeDir, ".hermes", "agentic-kit");
    doCopy(path.join(toolkitRoot, "adapters", "hermes"), dest, "hermes:adapter");
  }

  return {
    homeDir,
    dryRun,
    targets: requestedTargets,
    globalRuleCount: globalStore.rules.filter((r) => r.status !== "deprecated").length,
    installed
  };
}
