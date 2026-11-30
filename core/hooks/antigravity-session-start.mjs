#!/usr/bin/env node
/**
 * Antigravity SessionStart Hook for Agentic Kit
 * Injects a concise reminder of the active topic framework and learned rules.
 */
import fs from "node:fs";
import path from "node:path";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function main() {
  const raw = readStdin().trim();
  let payload = {};
  try {
    if (raw) payload = JSON.parse(raw);
  } catch {
    payload = {};
  }

  const workspace =
    payload.cwd ||
    (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) ||
    process.cwd();

  const frameworkFile = path.join(workspace, ".agentic-kit", "framework.json");
  const rulesFile = path.join(workspace, ".agentic-kit", "memory", "rules.json");

  let topicLabel = "";
  let pipelineLabel = "";
  if (fs.existsSync(frameworkFile)) {
    try {
      const fw = JSON.parse(fs.readFileSync(frameworkFile, "utf8"));
      if (fw.topic) topicLabel = `Topic: "${fw.topic}". `;
      if (Array.isArray(fw.pipeline) && fw.pipeline.length > 0) {
        pipelineLabel = `Pipeline: ${fw.pipeline.map((s) => s.stage).join(" -> ")}. `;
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  let activeCount = 0;
  let topIds = [];
  if (fs.existsSync(rulesFile)) {
    try {
      const store = JSON.parse(fs.readFileSync(rulesFile, "utf8"));
      const active = (store.rules || []).filter((r) => r.status !== "deprecated");
      activeCount = active.length;
      topIds = active.slice(0, 6).map((r) => `${r.id}: ${r.title}`);
    } catch {
      activeCount = 0;
    }
  }

  const summary =
    activeCount > 0
      ? `Agentic Kit active. ${topicLabel}${pipelineLabel}${activeCount} local learned rules (${topIds.join("; ")}). Query rules before each stage and get user approval before saving new rules.`
      : `Agentic Kit active. ${topicLabel}${pipelineLabel}Use create-framework to build a workflow or run-process + review-output to execute it.`;

  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: summary
          }
        }
      ]
    }) + "\n"
  );
}

main();
