import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SKIP_DIRECTORIES = new Set([".git", "node_modules", "coverage"]);

async function collectFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (SKIP_DIRECTORIES.has(entry.name)) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(absolutePath));
    else if (entry.isFile()) files.push(absolutePath);
  }

  return files;
}

test("distributed files do not contain direct source-project references", async () => {
  const owner = ["Cat", "Of", "Jupit3r"].join("");
  const sourceProject = ["ko", "ne", "ko"].join("");
  const forbidden = [
    {
      label: "source repository URL",
      pattern: new RegExp(`github\\.com/${owner}/${sourceProject}(?:[/?#]|$)`, "i"),
    },
    {
      label: "source repository slug",
      pattern: new RegExp(`${owner}/${sourceProject}(?:[/?#]|$)`, "i"),
    },
    {
      label: "source package namespace",
      pattern: new RegExp(`@${sourceProject}/`, "i"),
    },
    {
      label: "source workspace title",
      pattern: new RegExp(`${sourceProject}\\s+Workspace\\s+Guide`, "i"),
    },
    {
      label: "source local checkout path",
      pattern: new RegExp(`Coding[\\\\/]${sourceProject}(?:[\\\\/]|$)`, "i"),
    },
  ];

  for (const filePath of await collectFiles(ROOT)) {
    const content = await readFile(filePath, "utf8");
    const relativePath = path.relative(ROOT, filePath);

    for (const rule of forbidden) {
      assert.doesNotMatch(content, rule.pattern, `${relativePath} contains ${rule.label}`);
    }
  }
});
