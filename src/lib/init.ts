import fs from "node:fs";
import path from "node:path";
import { ensureDir, writeJson, writeText } from "./fs-utils.ts";
import { getLocalMemoryPaths, saveMemoryStore } from "./memory.ts";
import { syncProject } from "./sync.ts";
import type { UserProfile } from "./types.ts";

export interface InitOptions {
  topic?: string;
}

export interface InitWorkspaceResult {
  projectDir: string;
  topic: string | null;
  createdDirs: string[];
  agentsMdBytes: number;
  metaSkillsSynced: number;
}

export function initWorkspace(
  projectDir: string,
  toolkitRoot: string,
  options: InitOptions = {}
): InitWorkspaceResult {
  const resolved = path.resolve(projectDir);
  const dirs = [
    path.join(resolved, ".agentic-kit", "context"),
    path.join(resolved, ".agentic-kit", "memory"),
    path.join(resolved, ".agentic-kit", "skills"),
    path.join(resolved, ".agentic-kit", "agents"),
    path.join(resolved, ".agentic-kit", "hooks"),
    path.join(resolved, "inputs"),
    path.join(resolved, "outputs"),
    path.join(resolved, "templates")
  ];

  for (const dir of dirs) ensureDir(dir);

  const memPaths = getLocalMemoryPaths(resolved);
  if (!fs.existsSync(memPaths.rulesFile)) {
    saveMemoryStore(memPaths.rulesFile, { version: "1.0.0", rules: [] });
  }

  const profilePath = path.join(resolved, ".agentic-kit", "context", "USER_PROFILE.json");
  if (!fs.existsSync(profilePath)) {
    const profile: UserProfile = {
      version: "1.0.0",
      topic: options.topic?.trim() || "",
      updatedAt: new Date().toISOString(),
      answers: {}
    };
    writeJson(profilePath, profile);
  }

  const researchBriefPath = path.join(resolved, ".agentic-kit", "context", "RESEARCH_BRIEF.md");
  if (!fs.existsSync(researchBriefPath)) {
    const topicLine = options.topic?.trim()
      ? `Topic: ${options.topic.trim()}`
      : "Topic: _Pending — run `create-framework` to ask the user and research online._";
    writeText(
      researchBriefPath,
      `# Research Brief\n\n${topicLine}\n\n_Run the \`create-framework\` skill to search best practices and populate this brief._\n`
    );
  }

  const syncResult = syncProject(resolved, toolkitRoot);

  return {
    projectDir: resolved,
    topic: options.topic?.trim() || null,
    createdDirs: dirs.map((d) => path.relative(resolved, d)),
    agentsMdBytes: syncResult.agentsMdBytes,
    metaSkillsSynced: syncResult.metaSkillsCount
  };
}
