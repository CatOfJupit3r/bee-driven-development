import path from "node:path";

import { confirm, intro, isCancel, note, select, text } from "@clack/prompts";

import { hasRoadmapStandardLock } from "./installer.ts";
import type { IntegrationMode } from "./types.ts";

export class UserCancelledError extends Error {
  constructor() {
    super("Operation cancelled.");
    this.name = "UserCancelledError";
  }
}

export interface PromptSeed {
  targetPath?: string;
  integrationMode?: IntegrationMode;
  guardProfile?: boolean;
  force: boolean;
  dryRun: boolean;
}

export interface PromptResult {
  targetPath: string;
  integrationMode: IntegrationMode;
  guardProfile: boolean;
  force: boolean;
  dryRun: boolean;
}

function unwrap<T>(value: T | symbol): T {
  if (isCancel(value)) throw new UserCancelledError();
  return value as T;
}

export async function promptForInstall(seed: PromptSeed): Promise<PromptResult> {
  intro("🐝 Bee-driven development");

  const targetResponse = seed.targetPath ?? unwrap(
    await text({
      message: "Repository path",
      placeholder: ".",
      defaultValue: ".",
      validate: (value) => String(value ?? "").trim().length === 0
        ? "Enter a repository path."
        : undefined,
    }),
  );
  const targetPath = String(targetResponse);

  const modeResponse = seed.integrationMode ?? unwrap(
    await select({
      message: "How should the workflow be installed?",
      initialValue: "standalone",
      options: [
        {
          value: "roadmap",
          label: "Use koneko-roadmap-standard guidance",
          hint: "Adds roadmap creation, phase, verification, checkbox, and archive instructions",
        },
        {
          value: "standalone",
          label: "Install as a standalone workflow",
          hint: "Uses an issue, specification, or task brief as the acceptance contract",
        },
      ],
    }),
  );
  const integrationMode: IntegrationMode = modeResponse === "roadmap"
    ? "roadmap"
    : "standalone";

  if (integrationMode === "roadmap") {
    const isInstalled = await hasRoadmapStandardLock(path.resolve(targetPath));
    if (!isInstalled) {
      note(
        "Roadmap-integrated guidance will be generated, but .koneko-roadmap-standard.json was not detected. Install the roadmap standard separately before using roadmap-specific flows.",
        "Roadmap standard not detected",
      );
    }
  }

  const guardResponse = seed.guardProfile ?? unwrap(
    await confirm({
      message: "Install the Codex guard-bee profile and missing agent concurrency settings?",
      initialValue: true,
    }),
  );
  const guardProfile = Boolean(guardResponse);

  const targetLabel = path.resolve(targetPath);
  note(
    [
      `Target: ${targetLabel}`,
      `Mode: ${integrationMode === "roadmap" ? "koneko-roadmap-standard" : "standalone"}`,
      `Guard profile: ${guardProfile ? "enabled" : "skipped"}`,
      `Operation: ${seed.dryRun ? "dry run" : "write files"}`,
    ].join("\n"),
    "Installation plan",
  );

  const shouldContinue = Boolean(unwrap(
    await confirm({
      message: seed.dryRun ? "Generate this dry-run plan?" : "Apply this installation?",
      initialValue: true,
    }),
  ));
  if (!shouldContinue) throw new UserCancelledError();

  return {
    targetPath,
    integrationMode,
    guardProfile,
    force: seed.force,
    dryRun: seed.dryRun,
  };
}

export async function promptForForce(conflicts: string[]): Promise<boolean> {
  note(conflicts.map((item) => `- ${item}`).join("\n"), "Managed content has changed");
  return Boolean(unwrap(
    await confirm({
      message: "Replace the changed managed content?",
      initialValue: false,
    }),
  ));
}
