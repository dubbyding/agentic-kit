import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { runCli } from "../src/cli.ts";
import { resolveAgentRoster, setAgentModelOverride } from "../src/lib/agents.ts";
import { scaffoldFromBlueprint, validateBlueprint } from "../src/lib/blueprint.ts";
import { runDoctor } from "../src/lib/doctor.ts";
import { copyDirRecursive, readJson, readText, writeText } from "../src/lib/fs-utils.ts";
import { initWorkspace } from "../src/lib/init.ts";
import { installGlobal } from "../src/lib/install-global.ts";
import {
  addLearnedRule,
  compileLearnedRulesMarkdown,
  CONTEXT_BUDGET_BYTES,
  deprecateRule,
  promoteRule,
  queryRules,
  reinforceRule
} from "../src/lib/memory.ts";
import { runQualityReview } from "../src/lib/review.ts";
import { syncProject } from "../src/lib/sync.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `agentic-kit-${prefix}-`));
  tempDirs.push(dir);
  return dir;
}

function makeTempToolkitCopy(): string {
  const dir = makeTempDir("toolkit");
  copyDirRecursive(path.join(REPO_ROOT, "core"), path.join(dir, "core"));
  copyDirRecursive(path.join(REPO_ROOT, "adapters"), path.join(dir, "adapters"));
  copyDirRecursive(path.join(REPO_ROOT, "memory"), path.join(dir, "memory"));
  return dir;
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Agentic Kit Core Suite", () => {
  it("1. init creates .agentic-kit skeleton, AGENTS.md, CLAUDE.md, and all 5 meta-skills", () => {
    const work = makeTempDir("init");
    const res = initWorkspace(work, REPO_ROOT, { topic: "AI Podcast Production" });

    assert.equal(res.metaSkillsSynced, 5);
    assert.ok(fs.existsSync(path.join(work, "AGENTS.md")));
    assert.ok(fs.existsSync(path.join(work, "CLAUDE.md")));
    assert.ok(fs.existsSync(path.join(work, ".agentic-kit", "context", "RESEARCH_BRIEF.md")));
    assert.ok(fs.existsSync(path.join(work, ".agentic-kit", "context", "USER_PROFILE.json")));
    assert.ok(fs.existsSync(path.join(work, "inputs")));
    assert.ok(fs.existsSync(path.join(work, "outputs")));
    assert.ok(fs.existsSync(path.join(work, "templates")));

    const metaSkills = [
      "create-framework",
      "run-process",
      "review-output",
      "learn-feedback",
      "memory-curator"
    ];
    for (const skill of metaSkills) {
      assert.ok(
        fs.existsSync(path.join(work, ".agents", "skills", skill, "SKILL.md")),
        `Missing .agents/skills/${skill}/SKILL.md`
      );
      assert.ok(
        fs.existsSync(path.join(work, ".claude", "skills", skill, "SKILL.md")),
        `Missing .claude/skills/${skill}/SKILL.md`
      );
    }

    const brief = readText(path.join(work, ".agentic-kit", "context", "RESEARCH_BRIEF.md"));
    assert.match(brief, /AI Podcast Production/);
  });

  it("2. scaffold with weekly-newsletter example generates custom skills, 5-harness outputs, and starter rules", () => {
    const work = makeTempDir("newsletter");
    initWorkspace(work, REPO_ROOT);
    const bpPath = path.join(REPO_ROOT, "examples", "weekly-newsletter.framework.json");
    const res = scaffoldFromBlueprint(work, REPO_ROOT, { fromFile: bpPath });

    assert.equal(res.ok, true);
    assert.equal(res.topic, "Weekly AI Engineering Newsletter");
    assert.deepEqual(res.generatedSkills, [
      "scout-weekly-signals",
      "plan-issue-angle",
      "draft-newsletter-issue"
    ]);
    assert.equal(res.starterRulesAdded, 2);
    assert.ok(fs.existsSync(path.join(work, "outputs", "issues")));
    assert.ok(fs.existsSync(path.join(work, ".agentic-kit", "context", "DOMAIN_BRIEF.md")));
    assert.ok(fs.existsSync(path.join(work, ".agents", "skills", "draft-newsletter-issue", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(work, ".claude", "agents", "newsletter-writer.md")));
    assert.ok(fs.existsSync(path.join(work, ".agents", "agents", "roster.json")));
    assert.ok(fs.existsSync(path.join(work, ".codex", "config.toml")));
    assert.ok(fs.existsSync(path.join(work, ".agentic-kit", "agents", "openclaw-agents.json")));
    assert.ok(fs.existsSync(path.join(work, ".agentic-kit", "agents", "hermes-agents.yaml")));
  });

  it("3. scaffold with market-research example produces distinct domain roles, skills, and rubric", () => {
    const work = makeTempDir("market");
    initWorkspace(work, REPO_ROOT);
    const bpPath = path.join(REPO_ROOT, "examples", "market-research.framework.json");
    const res = scaffoldFromBlueprint(work, REPO_ROOT, { fromFile: bpPath });

    assert.equal(res.ok, true);
    assert.equal(res.topic, "Competitive & Market Research Desk");
    assert.ok(fs.existsSync(path.join(work, "outputs", "reports")));
    assert.ok(fs.existsSync(path.join(work, ".claude", "agents", "market-scout.md")));
    assert.ok(
      fs.existsSync(path.join(work, ".agents", "skills", "collect-competitor-evidence", "SKILL.md"))
    );

    const agentsMd = readText(path.join(work, "AGENTS.md"));
    assert.match(agentsMd, /Competitive & Market Research Desk/);
    assert.match(agentsMd, /market-scout/);
  });

  it("4. validateBlueprint catches missing topic, empty pipeline, and unknown agent references", () => {
    const invalid = validateBlueprint({
      topic: "",
      roles: [{ id: "writer", role: "Writer", tier: "primary-worker", writeAccess: true, whenToUse: "Write", instructions: [] }],
      pipeline: [{ stage: "draft", agent: "nonexistent-agent", skill: "write" }]
    });

    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.some((e) => e.includes("topic")));
    assert.ok(invalid.errors.some((e) => e.includes("nonexistent-agent")));

    const emptyPipe = validateBlueprint({ topic: "Test", roles: [], pipeline: [] });
    assert.equal(emptyPipe.valid, false);
    assert.ok(emptyPipe.errors.some((e) => e.includes("roles")));
    assert.ok(emptyPipe.errors.some((e) => e.includes("pipeline")));
  });

  it("5. sync preserves custom user notes outside AGENTIC-KIT managed markers", () => {
    const work = makeTempDir("sync-preserve");
    initWorkspace(work, REPO_ROOT);
    const agentsPath = path.join(work, "AGENTS.md");
    const initial = readText(agentsPath);
    const customTop = "<!-- USER CUSTOM HEADER -->\nMy personal notes above the block.\n\n";
    const customBottom = "\n\n## My Custom Appendix\nDo not delete this section.\n";
    writeText(agentsPath, customTop + initial + customBottom);

    syncProject(work, REPO_ROOT);
    syncProject(work, REPO_ROOT);

    const afterSync = readText(agentsPath);
    assert.ok(afterSync.includes("My personal notes above the block."));
    assert.ok(afterSync.includes("Do not delete this section."));
    assert.ok(afterSync.includes("<!-- AGENTIC-KIT:BEGIN CORE-AND-MEMORY -->"));
  });

  it("6. memory add, duplicate guard, stage/tag query, reinforce, deprecate, promote, and 24KB overflow", () => {
    const toolkit = makeTempToolkitCopy();
    const work = makeTempDir("memory");
    initWorkspace(work, toolkit);

    const first = addLearnedRule(work, toolkit, {
      title: "Keep subject lines under 50 characters",
      category: "style",
      stages: ["draft", "review"],
      tags: ["email", "concise"],
      rule: "Always keep newsletter subject lines under 50 characters for mobile readability."
    });
    assert.equal(first.added, true);
    assert.equal(first.rule?.id, "LR-001");

    const dup = addLearnedRule(work, toolkit, {
      title: "Keep subject lines under 50 characters",
      category: "style",
      rule: "Always keep newsletter subject lines under 50 characters for mobile readability."
    });
    assert.equal(dup.added, false);
    assert.equal(dup.reason, "duplicate_detected");

    const forced = addLearnedRule(
      work,
      toolkit,
      {
        title: "Keep subject lines under 50 characters",
        category: "style",
        rule: "Always keep newsletter subject lines under 50 characters for mobile readability."
      },
      { force: true }
    );
    assert.equal(forced.added, true);
    assert.equal(forced.rule?.id, "LR-002");

    const draftRules = queryRules(work, toolkit, { stage: "draft", tags: ["email"] });
    assert.ok(draftRules.some((r) => r.id === "LR-001"));

    const reinforced = reinforceRule(work, toolkit, "LR-001");
    assert.equal(reinforced.updated, true);
    assert.equal(reinforced.rule?.appliedCount, 1);

    const deprecated = deprecateRule(work, toolkit, "LR-002", "Duplicate test rule");
    assert.equal(deprecated.updated, true);
    assert.equal(deprecated.rule?.status, "deprecated");

    const promoted = promoteRule(work, toolkit, "LR-001");
    assert.equal(promoted.added, true);
    assert.match(promoted.rule?.id || "", /^GR-/);

    // 24KB budget overflow test
    for (let i = 0; i < 60; i += 1) {
      addLearnedRule(
        work,
        toolkit,
        {
          title: `Detailed guideline number ${i} for unique workflow step`,
          category: "process",
          rule: `Unique instruction ${i}: always verify item alpha-${i} and document concrete evidence before proceeding to step beta-${i} with thorough verification.`
        },
        { force: true }
      );
    }

    const syncRes = syncProject(work, toolkit);
    assert.ok(
      syncRes.agentsMdBytes <= CONTEXT_BUDGET_BYTES,
      `AGENTS.md (${syncRes.agentsMdBytes}) exceeded ${CONTEXT_BUDGET_BYTES}`
    );

    const compiledOverflow = compileLearnedRulesMarkdown(
      queryRules(work, toolkit),
      { maxBytes: 1500 }
    );
    assert.match(compiledOverflow, /On-Demand Rule Index/);
  });

  it("7. review blocks placeholders & secrets, passes clean deliverables, and writes last-review.json", () => {
    const work = makeTempDir("review");
    initWorkspace(work, REPO_ROOT);
    scaffoldFromBlueprint(work, REPO_ROOT, {
      fromFile: path.join(REPO_ROOT, "examples", "weekly-newsletter.framework.json")
    });

    const badFile = path.join(work, "outputs", "issues", "2026-11-30.md");
    writeText(
      badFile,
      "# Draft Issue\n\nTODO: finish intro\nLeaked token: ghp_1234567890abcdefghij123456\n"
    );

    const failReport = runQualityReview(work, REPO_ROOT, {
      target: "outputs/issues/2026-11-30.md"
    });
    assert.equal(failReport.ok, false);
    assert.ok(failReport.blockers.some((b) => b.code === "PLACEHOLDER_TODO"));
    assert.ok(failReport.blockers.some((b) => b.code === "SECRET_GITHUB_TOKEN"));

    writeText(
      badFile,
      "# Issue #12 — Practical Agent Workflows\n\nEvery claim here links to primary engineering notes and includes concrete takeaways.\n"
    );
    const passReport = runQualityReview(work, REPO_ROOT, {
      target: "outputs/issues/2026-11-30.md"
    });
    assert.equal(passReport.ok, true);
    assert.equal(passReport.blockers.length, 0);

    const saved = readJson<{ ok: boolean; targets: string[] }>(
      path.join(work, ".agentic-kit", "context", "last-review.json"),
      { ok: false, targets: [] }
    );
    assert.equal(saved.ok, true);
    assert.deepEqual(saved.targets, ["outputs/issues/2026-11-30.md"]);
  });

  it("8. agents set-model persists overrides and compiles into Claude, Antigravity, and Codex configs", () => {
    const work = makeTempDir("agents-model");
    initWorkspace(work, REPO_ROOT);
    scaffoldFromBlueprint(work, REPO_ROOT, {
      fromFile: path.join(REPO_ROOT, "examples", "weekly-newsletter.framework.json")
    });

    setAgentModelOverride(work, "newsletter-writer", "claude", { model: "opus" });
    setAgentModelOverride(work, "newsletter-writer", "antigravity", { model: "pro" });
    setAgentModelOverride(work, "newsletter-writer", "codex", {
      model: "gpt-5.3-codex",
      reasoningEffort: "high"
    });
    syncProject(work, REPO_ROOT);

    const roles = resolveAgentRoster(work, REPO_ROOT);
    const writer = roles.find((r) => r.id === "newsletter-writer");
    assert.equal(writer?.resolvedModels.claude, "opus");
    assert.equal(writer?.resolvedModels.antigravity, "pro");
    assert.equal(writer?.resolvedModels.codex.model, "gpt-5.3-codex");

    const claudeMd = readText(path.join(work, ".claude", "agents", "newsletter-writer.md"));
    assert.match(claudeMd, /model: opus/);

    const codexToml = readText(path.join(work, ".codex", "config.toml"));
    assert.match(codexToml, /\[profiles\.newsletter-writer\]/);
    assert.match(codexToml, /model = "gpt-5\.3-codex"/);
  });

  it("9. install-global installs across all 5 harnesses into isolated home without clobbering existing notes", () => {
    const fakeHome = makeTempDir("home");
    const claudeMdPath = path.join(fakeHome, ".claude", "CLAUDE.md");
    writeText(claudeMdPath, "# My Personal Claude Notes\nKeep this intact.\n");

    const res = installGlobal(REPO_ROOT, { homeDir: fakeHome });
    assert.equal(res.targets.length, 5);
    assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "skills", "create-framework", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "plugins", "agentic-kit", "hooks.json")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".claude", "skills", "create-framework", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".agents", "skills", "create-framework", "SKILL.md")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".codex", "AGENTS.md")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".openclaw", "agentic-kit", "openclaw.agentic-kit.json")));
    assert.ok(fs.existsSync(path.join(fakeHome, ".hermes", "agentic-kit", "config.snippet.yaml")));

    const updatedClaudeMd = readText(claudeMdPath);
    assert.ok(updatedClaudeMd.includes("Keep this intact."));
    assert.ok(updatedClaudeMd.includes("<!-- AGENTIC-KIT:BEGIN GLOBAL-CORE -->"));
  });

  it("10. doctor and CLI router report healthy workspace status", async () => {
    const work = makeTempDir("doctor");
    initWorkspace(work, REPO_ROOT);
    scaffoldFromBlueprint(work, REPO_ROOT, {
      fromFile: path.join(REPO_ROOT, "examples", "market-research.framework.json")
    });

    const report = runDoctor(work, REPO_ROOT);
    assert.equal(report.ok, true);
    assert.ok(report.checks.some((c) => c.name === "framework_blueprint" && c.ok));
    assert.ok(report.checks.some((c) => c.name === "agents_md_budget" && c.ok));

    const cliExit = await runCli(["doctor", work, "--json"]);
    assert.equal(cliExit, 0);
  });
});
