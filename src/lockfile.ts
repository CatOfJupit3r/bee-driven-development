import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { LOCKFILE_NAME } from "./catalog.ts";
import type { InstallLock } from "./types.ts";

export function getLockfilePath(root: string): string {
  return path.join(root, LOCKFILE_NAME);
}

export async function readInstallLock(root: string): Promise<InstallLock | null> {
  try {
    const content = await readFile(getLockfilePath(root), "utf8");
    const value = JSON.parse(content) as Partial<InstallLock>;

    if (value.schemaVersion !== 1 || !Array.isArray(value.files)) {
      throw new Error(`Unsupported ${LOCKFILE_NAME} schema.`);
    }

    return value as InstallLock;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return null;
    throw error;
  }
}

export async function writeInstallLock(root: string, lock: InstallLock): Promise<void> {
  const content = `${JSON.stringify(lock, null, 2)}\n`;
  await writeFile(getLockfilePath(root), content, "utf8");
}
