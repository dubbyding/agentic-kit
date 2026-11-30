export type CapabilityTier =
  | "reasoning-heavy"
  | "primary-worker"
  | "fast-research"
  | "fast-worker";

export type HarnessName = "antigravity" | "claude" | "codex" | "openclaw" | "hermes";

export type MemoryTier = "local" | "workspace" | "global";

export interface DeliverableSpec {
  name: string;
  format: string;
  pathPattern: string;
  description?: string;
}

export interface PipelineStageSpec {
  stage: string;
  agent: string;
  skill: string;
  checkpoint: boolean;
  description?: string;
}

export interface CustomSkillSpec {
  name: string;
  stage: string;
  description: string;
  steps: string[];
  outputs?: string[];
}

export interface AgentRoleToolsSpec {
  claude?: string;
  antigravity?: {
    enableWriteTools?: boolean;
    enableMCPTools?: boolean;
  };
}

export interface AgentRoleSpec {
  id: string;
  role: string;
  tier: CapabilityTier;
  writeAccess: boolean;
  whenToUse: string;
  tools?: AgentRoleToolsSpec;
  instructions: string[];
}

export interface StarterRuleSpec {
  title: string;
  category: string;
  stages?: string[];
  tags?: string[];
  scope?: string;
  rule: string;
  rationale?: string;
}

export interface FrameworkBlueprint {
  version: string;
  topic: string;
  slug: string;
  description?: string;
  autonomyMode?: string;
  cadence?: string;
  deliverables: DeliverableSpec[];
  roles: AgentRoleSpec[];
  pipeline: PipelineStageSpec[];
  customSkills?: CustomSkillSpec[];
  qualityRubric?: string[];
  recommendedTools?: string[];
  guardrails?: string[];
  starterRules?: StarterRuleSpec[];
}

export interface UserProfile {
  version: string;
  topic: string;
  updatedAt: string;
  answers: Record<string, unknown>;
}

export interface LearnedRule {
  id: string;
  title: string;
  category: string;
  stages: string[];
  tags: string[];
  scope: string;
  rule: string;
  rationale?: string;
  source?: string;
  tier?: MemoryTier;
  status: "active" | "deprecated";
  deprecatedReason?: string;
  deprecatedAt?: string;
  appliedCount: number;
  createdAt: string;
}

export interface MemoryStore {
  version: string;
  rules: LearnedRule[];
}

export interface CodexTierDefault {
  model: string;
  reasoningEffort: "low" | "medium" | "high";
}

export interface HarnessSpec {
  label: string;
  supportedModels: string[];
  tierDefaults: Record<CapabilityTier, string | CodexTierDefault>;
}

export interface HarnessModelsFile {
  version: string;
  description?: string;
  tiers: Record<CapabilityTier, string>;
  harnesses: Record<HarnessName, HarnessSpec>;
}

export interface ArchetypesFile {
  version: string;
  description?: string;
  pipeline: string[];
  archetypes: AgentRoleSpec[];
}

export interface ProjectRosterFile {
  version: string;
  description?: string;
  pipeline: string[];
  agents: AgentRoleSpec[];
}

export interface AgentModelOverride {
  model?: string;
  reasoningEffort?: "low" | "medium" | "high";
}

export interface AgentsManifest {
  version: string;
  overrides: Record<string, Partial<Record<HarnessName, AgentModelOverride>>>;
}

export interface ResolvedAgentRole extends AgentRoleSpec {
  resolvedModels: {
    antigravity: string;
    claude: string;
    codex: CodexTierDefault;
    openclaw: string;
    hermes: string;
  };
}

export interface ReviewFinding {
  severity: "blocker" | "warning" | "info";
  code: string;
  message: string;
  file?: string;
}

export interface QualityReviewReport {
  ok: boolean;
  projectDir: string;
  checkedAt: string;
  topic: string | null;
  targets: string[];
  blockers: ReviewFinding[];
  warnings: ReviewFinding[];
  qualityRubric: string[];
  guardrails: string[];
  applicableRules: Array<{
    id: string;
    title: string;
    category: string;
    stages: string[];
    rule: string;
    tier: MemoryTier;
  }>;
}
