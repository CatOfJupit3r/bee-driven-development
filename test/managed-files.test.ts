import assert from "node:assert/strict";
import test from "node:test";

import {
  AGENTS_BLOCK_END,
  AGENTS_BLOCK_START,
  CODEX_BLOCK_END,
  CODEX_BLOCK_START,
  extractManagedBlock,
  mergeAgentsFile,
  mergeCodexConfig,
  removeCodexManagedBlock,
} from "../src/managed-files.ts";

test("AGENTS managed block preserves unrelated content and is idempotent", () => {
  const block = [
    AGENTS_BLOCK_START,
    "## Bee instructions",
    AGENTS_BLOCK_END,
  ].join("\n");

  const first = mergeAgentsFile("# Existing instructions\n", block);
  const second = mergeAgentsFile(first, block);

  assert.match(first, /^# Existing instructions/m);
  assert.equal(extractManagedBlock(first, AGENTS_BLOCK_START, AGENTS_BLOCK_END), block);
  assert.equal(second, first);
});

test("Codex merge handles an agents header with no trailing newline", () => {
  const result = mergeCodexConfig("[agents]");

  assert.equal(
    result.content,
    [
      "[agents]",
      CODEX_BLOCK_START,
      "max_threads = 6",
      "max_depth = 1",
      CODEX_BLOCK_END,
      "",
    ].join("\n"),
  );
  assert.ok(result.managedBlock);
});

test("Codex merge preserves existing agent settings and adds only missing values", () => {
  const source = [
    "[agents]",
    "max_threads = 12",
    "",
    "[features]",
    "example = true",
    "",
  ].join("\n");
  const result = mergeCodexConfig(source);

  assert.match(result.content, /max_threads = 12/);
  assert.doesNotMatch(result.content, /max_threads = 6/);
  assert.match(result.content, /max_depth = 1/);
  assert.match(result.content, /\[features\]\nexample = true/);
  assert.equal(removeCodexManagedBlock(result.content), source);
});
