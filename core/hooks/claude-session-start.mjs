#!/usr/bin/env node
/**
 * Claude Code SessionStart Hook for Agentic Kit
 * Prints active topic framework & learned rules summary to stdout.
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

  const cwd = payload.cwd || process.cwd();
  const frameworkFile = path.join(cwd, ".agentic-kit", "framework.json");
  const rulesFile = path.join(cwd, ".agentic-kit", "memory", "rules.json");

  let header = "Agentic Kit active";
  if (fs.existsSync(frameworkFile)) {
    try {
      const fw = JSON.parse(fs.readFileSync(frameworkFile, "utf8"));
      if (fw.topic) {
        const stages = Array.isArray(fw.pipeline)
          ? fw.pipeline.map((s) => s.stage).join(" -> ")
          : "";
        header = `Agentic Kit active — Topic: ${fw.topic}${stages ? ` (${stages})` : ""}`;
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  if (!fs.existsSync(rulesFile)) {
    process.stdout.write(
      `${header}. Use create-framework to interview and scaffold a workflow, or run-process + review-output to execute.\n`
    );
    return;
  }

  try {
    const store = JSON.parse(fs.readFileSync(rulesFile, "utf8"));
    const active = (store.rules || []).filter((r) => r.status !== "deprecated");
    const preview = active
      .slice(0, 6)
      .map((r) => `- ${r.id} [${r.category}]: ${r.title}`)
      .join("\n");
    process.stdout.write(
      `${header} (${active.length} active local rules).\n${preview}\nRemember: pass review-output before finalizing and confirm with the user before adding new learned rules.\n`
    );
  } catch {
    process.stdout.write(`${header}. Follow AGENTS.md / CLAUDE.md.\n`);
  }
}

main();
