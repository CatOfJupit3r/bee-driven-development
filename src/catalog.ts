import type { TemplateDescriptor } from "./types.ts";

export const PACKAGE_NAME = "bee-driven-development";
export const PACKAGE_VERSION = "0.1.0";
export const LOCKFILE_NAME = ".bee-driven-development.json";
export const ROADMAP_LOCKFILE_NAME = ".koneko-roadmap-standard.json";
export const AGENTS_FILE_PATH = "AGENTS.md";
export const CODEX_CONFIG_PATH = ".codex/config.toml";
export const AGENTS_TEMPLATE_PATH = "agents-block.md.hbs";

export const TEMPLATE_DESCRIPTORS = [
  {
    templatePath: "skills/hive-orchestration/SKILL.md.hbs",
    targetPath: ".agents/skills/hive-orchestration/SKILL.md",
  },
  {
    templatePath: "skills/hive-orchestration/references/bee-packet.md.hbs",
    targetPath: ".agents/skills/hive-orchestration/references/bee-packet.md",
  },
  {
    templatePath: "skills/hive-orchestration/agents/openai.yaml.hbs",
    targetPath: ".agents/skills/hive-orchestration/agents/openai.yaml",
  },
  {
    templatePath: "skills/lone-bee/SKILL.md.hbs",
    targetPath: ".agents/skills/lone-bee/SKILL.md",
  },
  {
    templatePath: "skills/lone-bee/agents/openai.yaml.hbs",
    targetPath: ".agents/skills/lone-bee/agents/openai.yaml",
  },
  {
    templatePath: "skills/task-slicing/SKILL.md.hbs",
    targetPath: ".agents/skills/task-slicing/SKILL.md",
  },
  {
    templatePath: "skills/agent-implementation-proof/SKILL.md.hbs",
    targetPath: ".agents/skills/agent-implementation-proof/SKILL.md",
  },
  {
    templatePath: "skills/diff-verification/SKILL.md.hbs",
    targetPath: ".agents/skills/diff-verification/SKILL.md",
  },
  {
    templatePath: "skills/feature-implementation-workflow/SKILL.md.hbs",
    targetPath: ".agents/skills/feature-implementation-workflow/SKILL.md",
  },
  {
    templatePath: "skills/implementation-audit/SKILL.md.hbs",
    targetPath: ".agents/skills/implementation-audit/SKILL.md",
  },
  {
    templatePath: "codex/agents/guard-bee.toml.hbs",
    targetPath: ".codex/agents/guard-bee.toml",
    guardOnly: true,
  },
] satisfies readonly TemplateDescriptor[];
