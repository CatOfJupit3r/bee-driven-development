import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  AGENTS_FILE_PATH,
  AGENTS_TEMPLATE_PATH,
  CODEX_CONFIG_PATH,
  LOCKFILE_NAME,
  PACKAGE_NAME,
  PACKAGE_VERSION,
  ROADMAP_LOCKFILE_NAME,
  TEMPLATE_DESCRIPTORS,
} from "./catalog.ts";
import { checksum } from "./checksum.ts";
import { readInstallLock, writeInstallLock } from "./lockfile.ts";
import {
  AGENTS_BLOCK_END,
  AGENTS_BLOCK_START,
  CODEX_BLOCK_END,
  CODEX_BLOCK_START,
  extractManagedBlock,
  mergeAgentsFile,
  mergeCodexConfig,
  removeCodexManagedBlock,
} from "./managed-files.ts";
import { renderTemplate } from "./template-engine.ts";
import type {
  InstallLock,
  InstallOptions,
  InstallResult,
  ManagedFileRecord,
  TemplateContext,
  VerificationItem,
  VerificationResult,
} from "./types.ts";

interface WriteOperation {
  kind: "write";
  relativePath: string;
  absolutePath: string;
  content: string;
  status: "created" | "updated";
}

interface DeleteOperation {
  kind: "delete";
  relativePath: string;
  absolutePath: string;
}

type FileOperation = WriteOperation | DeleteOperation;

export class DriftError extends Error {
  readonly conflicts: string[];

  constructor(conflicts: string[]) {
    super(`Managed content has drifted: ${conflicts.join(", ")}`);
    this.name = "DriftError";
    this.conflicts = conflicts;
  }
}

async function readTextIfExists(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    throw error;
  }
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function createContext(options: InstallOptions): TemplateContext {
  return {
    packageName: PACKAGE_NAME,
    roadmapIntegration: options.integrationMode === "roadmap",
    standalone: options.integrationMode === "standalone",
  };
}

function mapRecords(records: ManagedFileRecord[] | undefined): Map<string, ManagedFileRecord> {
  return new Map((records ?? []).map((record) => [record.path, record]));
}

function addConflict(conflicts: Set<string>, relativePath: string): void {
  conflicts.add(relativePath);
}

function classifyWrite(
  operations: FileOperation[],
  unchanged: Set<string>,
  relativePath: string,
  absolutePath: string,
  existing: string | null,
  content: string,
): void {
  if (existing === content) {
    unchanged.add(relativePath);
    return;
  }

  operations.push({
    kind: "write",
    relativePath,
    absolutePath,
    content,
    status: existing === null ? "created" : "updated",
  });
}

async function applyOperations(operations: FileOperation[]): Promise<void> {
  for (const operation of operations) {
    if (operation.kind === "delete") {
      await rm(operation.absolutePath, { force: true });
      continue;
    }

    await mkdir(path.dirname(operation.absolutePath), { recursive: true });
    await writeFile(operation.absolutePath, operation.content, "utf8");
  }
}

export async function hasRoadmapStandardLock(targetPath: string): Promise<boolean> {
  return exists(path.join(path.resolve(targetPath), ROADMAP_LOCKFILE_NAME));
}

export async function install(options: InstallOptions): Promise<InstallResult> {
  const root = path.resolve(options.targetPath);
  const context = createContext(options);
  const previousLock = await readInstallLock(root);
  const previousFiles = mapRecords(previousLock?.files);
  const conflicts = new Set<string>();
  const operations: FileOperation[] = [];
  const unchanged = new Set<string>();
  const desiredRecords: ManagedFileRecord[] = [];

  const descriptors = TEMPLATE_DESCRIPTORS.filter(
    (descriptor) => !descriptor.guardOnly || options.guardProfile,
  );
  const desiredPaths = new Set(descriptors.map((descriptor) => descriptor.targetPath));

  for (const descriptor of descriptors) {
    const content = await renderTemplate(descriptor.templatePath, context);
    const relativePath = descriptor.targetPath;
    const absolutePath = path.join(root, relativePath);
    const existing = await readTextIfExists(absolutePath);
    const expectedChecksum = checksum(content);
    const previous = previousFiles.get(relativePath);

    desiredRecords.push({ path: relativePath, checksum: expectedChecksum });

    if (existing !== null) {
      const currentChecksum = checksum(existing);
      if (previous) {
        if (currentChecksum !== previous.checksum && currentChecksum !== expectedChecksum) {
          addConflict(conflicts, relativePath);
        }
      } else if (currentChecksum !== expectedChecksum) {
        addConflict(conflicts, relativePath);
      }
    }

    classifyWrite(operations, unchanged, relativePath, absolutePath, existing, content);
  }

  for (const previous of previousFiles.values()) {
    if (desiredPaths.has(previous.path)) continue;

    const absolutePath = path.join(root, previous.path);
    const existing = await readTextIfExists(absolutePath);
    if (existing === null) continue;

    if (checksum(existing) !== previous.checksum) addConflict(conflicts, previous.path);
    operations.push({ kind: "delete", relativePath: previous.path, absolutePath });
  }

  const agentsBlock = await renderTemplate(AGENTS_TEMPLATE_PATH, context);
  const agentsPath = path.join(root, AGENTS_FILE_PATH);
  const existingAgents = await readTextIfExists(agentsPath);
  const currentAgentsBlock = extractManagedBlock(
    existingAgents ?? "",
    AGENTS_BLOCK_START,
    AGENTS_BLOCK_END,
  );
  const agentsBlockChecksum = checksum(agentsBlock.trimEnd());

  if (currentAgentsBlock) {
    const currentChecksum = checksum(currentAgentsBlock);
    const previousChecksum = previousLock?.agentsBlockChecksum;
    if (previousChecksum) {
      if (currentChecksum !== previousChecksum && currentChecksum !== agentsBlockChecksum) {
        addConflict(conflicts, AGENTS_FILE_PATH);
      }
    } else if (currentChecksum !== agentsBlockChecksum) {
      addConflict(conflicts, AGENTS_FILE_PATH);
    }
  }

  const mergedAgents = mergeAgentsFile(existingAgents ?? "", agentsBlock);
  classifyWrite(
    operations,
    unchanged,
    AGENTS_FILE_PATH,
    agentsPath,
    existingAgents,
    mergedAgents,
  );

  let codexBlockChecksum: string | undefined;
  const codexConfigPath = path.join(root, CODEX_CONFIG_PATH);
  const existingCodexConfig = await readTextIfExists(codexConfigPath);
  const currentCodexBlock = extractManagedBlock(
    existingCodexConfig ?? "",
    CODEX_BLOCK_START,
    CODEX_BLOCK_END,
  );

  if (previousLock?.codexBlockChecksum && currentCodexBlock) {
    const currentChecksum = checksum(currentCodexBlock);
    if (
      currentChecksum !== previousLock.codexBlockChecksum &&
      !options.force
    ) {
      addConflict(conflicts, CODEX_CONFIG_PATH);
    }
  }

  if (options.guardProfile) {
    const merged = mergeCodexConfig(existingCodexConfig ?? "");
    if (merged.managedBlock) codexBlockChecksum = checksum(merged.managedBlock);
    classifyWrite(
      operations,
      unchanged,
      CODEX_CONFIG_PATH,
      codexConfigPath,
      existingCodexConfig,
      merged.content,
    );
  } else if (previousLock?.codexBlockChecksum && existingCodexConfig !== null) {
    const cleaned = removeCodexManagedBlock(existingCodexConfig);
    if (cleaned.trim().length === 0) {
      operations.push({
        kind: "delete",
        relativePath: CODEX_CONFIG_PATH,
        absolutePath: codexConfigPath,
      });
    } else {
      classifyWrite(
        operations,
        unchanged,
        CODEX_CONFIG_PATH,
        codexConfigPath,
        existingCodexConfig,
        cleaned,
      );
    }
  }

  if (conflicts.size > 0 && !options.force) {
    throw new DriftError([...conflicts].sort());
  }

  const nextLock: InstallLock = {
    schemaVersion: 1,
    packageVersion: PACKAGE_VERSION,
    integrationMode: options.integrationMode,
    guardProfile: options.guardProfile,
    files: desiredRecords.sort((left, right) => left.path.localeCompare(right.path)),
    agentsBlockChecksum,
    ...(codexBlockChecksum ? { codexBlockChecksum } : {}),
  };

  if (!options.dryRun) {
    await mkdir(root, { recursive: true });
    await applyOperations(operations);
    await writeInstallLock(root, nextLock);
  }

  const created = operations
    .filter((operation): operation is WriteOperation => operation.kind === "write")
    .filter((operation) => operation.status === "created")
    .map((operation) => operation.relativePath)
    .sort();
  const updated = operations
    .filter((operation): operation is WriteOperation => operation.kind === "write")
    .filter((operation) => operation.status === "updated")
    .map((operation) => operation.relativePath)
    .sort();
  const deleted = operations
    .filter((operation): operation is DeleteOperation => operation.kind === "delete")
    .map((operation) => operation.relativePath)
    .sort();

  return {
    root,
    integrationMode: options.integrationMode,
    guardProfile: options.guardProfile,
    dryRun: options.dryRun,
    created,
    updated,
    unchanged: [...unchanged].sort(),
    deleted,
  };
}

export async function verifyInstallation(targetPath: string): Promise<VerificationResult> {
  const root = path.resolve(targetPath);
  const lock = await readInstallLock(root);
  const items: VerificationItem[] = [];

  if (!lock) {
    return {
      root,
      isValid: false,
      items: [
        {
          path: LOCKFILE_NAME,
          status: "missing",
          details: "Run the init command before verification.",
        },
      ],
    };
  }

  for (const record of lock.files) {
    const content = await readTextIfExists(path.join(root, record.path));
    if (content === null) {
      items.push({ path: record.path, status: "missing" });
      continue;
    }

    items.push({
      path: record.path,
      status: checksum(content) === record.checksum ? "ok" : "modified",
    });
  }

  const agentsContent = await readTextIfExists(path.join(root, AGENTS_FILE_PATH));
  const agentsBlock = extractManagedBlock(
    agentsContent ?? "",
    AGENTS_BLOCK_START,
    AGENTS_BLOCK_END,
  );
  if (!agentsBlock) {
    items.push({ path: `${AGENTS_FILE_PATH} managed block`, status: "missing" });
  } else {
    items.push({
      path: `${AGENTS_FILE_PATH} managed block`,
      status: checksum(agentsBlock) === lock.agentsBlockChecksum ? "ok" : "modified",
    });
  }

  if (lock.codexBlockChecksum) {
    const codexContent = await readTextIfExists(path.join(root, CODEX_CONFIG_PATH));
    const codexBlock = extractManagedBlock(
      codexContent ?? "",
      CODEX_BLOCK_START,
      CODEX_BLOCK_END,
    );
    if (!codexBlock) {
      items.push({ path: `${CODEX_CONFIG_PATH} managed block`, status: "missing" });
    } else {
      items.push({
        path: `${CODEX_CONFIG_PATH} managed block`,
        status: checksum(codexBlock) === lock.codexBlockChecksum ? "ok" : "modified",
      });
    }
  }

  return {
    root,
    isValid: items.every((item) => item.status === "ok"),
    items,
  };
}
