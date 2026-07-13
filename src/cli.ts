#!/usr/bin/env node

import path from "node:path";
import { parseArgs } from "node:util";

import { outro, spinner } from "@clack/prompts";

import { PACKAGE_NAME, PACKAGE_VERSION, TEMPLATE_DESCRIPTORS } from "./catalog.ts";
import { DriftError, install, verifyInstallation } from "./installer.ts";
import { readInstallLock } from "./lockfile.ts";
import {
  UserCancelledError,
  promptForForce,
  promptForInstall,
  type PromptResult,
} from "./prompts.ts";
import type { InstallOptions, InstallResult, IntegrationMode, VerificationResult } from "./types.ts";

interface CliValues {
  path?: string;
  mode?: string;
  yes?: boolean;
  force?: boolean;
  "dry-run"?: boolean;
  "skip-guard-profile"?: boolean;
  json?: boolean;
  help?: boolean;
  version?: boolean;
}

const HELP = `
${PACKAGE_NAME} ${PACKAGE_VERSION}

Usage:
  bee-driven-development [init] [options]
  bee-driven-development verify [options]
  bee-driven-development list

Init options:
  --path <dir>               Target repository (default: current directory)
  --mode <standalone|roadmap>
  --yes                      Skip prompts and accept defaults
  --skip-guard-profile       Do not install Codex guard profile/settings
  --force                    Replace drifted managed content
  --dry-run                  Preview without writing
  --json                     Emit JSON output

Other options:
  --help
  --version
`;

function normalizeMode(value: string | undefined): IntegrationMode | undefined {
  if (value === undefined) return undefined;
  if (value === "standalone") return "standalone";
  if (value === "roadmap" || value === "koneko") return "roadmap";
  throw new Error(`Invalid --mode value: ${value}. Use standalone or roadmap.`);
}

function printInstallResult(result: InstallResult): void {
  const label = result.dryRun ? "Dry-run plan" : "Installation complete";
  console.log(`\n${label}`);
  console.log(`Target: ${result.root}`);
  console.log(`Mode: ${result.integrationMode}`);
  console.log(`Guard profile: ${result.guardProfile ? "enabled" : "skipped"}`);

  const groups: Array<[string, string[]]> = [
    ["Created", result.created],
    ["Updated", result.updated],
    ["Deleted", result.deleted],
    ["Unchanged", result.unchanged],
  ];

  for (const [name, files] of groups) {
    if (files.length === 0) continue;
    console.log(`\n${name}:`);
    for (const file of files) console.log(`  - ${file}`);
  }
}

function printVerification(result: VerificationResult): void {
  console.log(`Verification: ${result.isValid ? "PASS" : "FAIL"}`);
  console.log(`Target: ${result.root}`);
  for (const item of result.items) {
    const marker = item.status === "ok" ? "✓" : item.status === "missing" ? "?" : "!";
    const details = item.details ? ` — ${item.details}` : "";
    console.log(`${marker} ${item.path}: ${item.status}${details}`);
  }
}

async function runInit(values: CliValues, isInteractive: boolean): Promise<void> {
  const initialTarget = values.path ?? ".";
  const existingLock = await readInstallLock(path.resolve(initialTarget));
  const requestedMode = normalizeMode(values.mode);
  const skipGuard = values["skip-guard-profile"] === true;

  let options: PromptResult;
  if (isInteractive) {
    options = await promptForInstall({
      targetPath: values.path,
      integrationMode: requestedMode ?? existingLock?.integrationMode,
      guardProfile: skipGuard ? false : existingLock?.guardProfile,
      force: values.force === true,
      dryRun: values["dry-run"] === true,
    });
  } else {
    if (values.yes !== true && values.json !== true) {
      throw new Error("Non-interactive installation requires --yes.");
    }

    options = {
      targetPath: initialTarget,
      integrationMode: requestedMode ?? existingLock?.integrationMode ?? "standalone",
      guardProfile: skipGuard ? false : existingLock?.guardProfile ?? true,
      force: values.force === true,
      dryRun: values["dry-run"] === true,
    };
  }

  const run = async (force: boolean): Promise<InstallResult> => {
    const installOptions: InstallOptions = { ...options, force };
    return install(installOptions);
  };

  const progress = isInteractive ? spinner() : null;
  progress?.start(options.dryRun ? "Building installation plan" : "Installing bee workflows");

  let result: InstallResult;
  try {
    result = await run(options.force);
  } catch (error) {
    progress?.stop("Installation paused");
    if (error instanceof DriftError && isInteractive && !options.force) {
      const shouldForce = await promptForForce(error.conflicts);
      if (!shouldForce) throw new UserCancelledError();
      progress?.start("Replacing confirmed managed content");
      result = await run(true);
    } else if (error instanceof DriftError) {
      throw new Error(`${error.message}. Re-run with --force to replace it.`);
    } else {
      throw error;
    }
  }

  progress?.stop(options.dryRun ? "Plan ready" : "Bee workflows installed");

  if (values.json === true) console.log(JSON.stringify(result, null, 2));
  else printInstallResult(result);

  if (isInteractive) outro(options.dryRun ? "No files were written." : "The hive is ready. 🐝");
}

async function main(): Promise<void> {
  const parsed = parseArgs({
    allowPositionals: true,
    options: {
      path: { type: "string" },
      mode: { type: "string" },
      yes: { type: "boolean" },
      force: { type: "boolean" },
      "dry-run": { type: "boolean" },
      "skip-guard-profile": { type: "boolean" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  const values = parsed.values as CliValues;
  const positionals = parsed.positionals;

  if (values.help) {
    console.log(HELP.trim());
    return;
  }
  if (values.version) {
    console.log(PACKAGE_VERSION);
    return;
  }

  const command = positionals[0] ?? "init";
  const isInteractive =
    command === "init" &&
    values.yes !== true &&
    values.json !== true &&
    Boolean(process.stdin.isTTY && process.stdout.isTTY);

  if (command === "init") {
    await runInit(values, isInteractive);
    return;
  }

  if (command === "verify") {
    const result = await verifyInstallation(values.path ?? ".");
    if (values.json) console.log(JSON.stringify(result, null, 2));
    else printVerification(result);
    if (!result.isValid) process.exitCode = 1;
    return;
  }

  if (command === "list") {
    const files = TEMPLATE_DESCRIPTORS.map((descriptor) => descriptor.targetPath);
    const output = {
      package: PACKAGE_NAME,
      version: PACKAGE_VERSION,
      modes: ["standalone", "roadmap"],
      files,
      managed: ["AGENTS.md managed block", ".codex/config.toml missing agent settings"],
    };
    if (values.json) console.log(JSON.stringify(output, null, 2));
    else {
      console.log(`${PACKAGE_NAME} installs:`);
      for (const file of files) console.log(`  - ${file}`);
      console.log("  - AGENTS.md managed block");
      console.log("  - missing [agents] settings in .codex/config.toml");
    }
    return;
  }

  throw new Error(`Unknown command: ${command}\n\n${HELP.trim()}`);
}

main().catch((error: unknown) => {
  if (error instanceof UserCancelledError) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
