import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { DriftError, install, verifyInstallation } from "../src/installer.ts";

function installOptions(
  root: string,
  overrides: Partial<Parameters<typeof install>[0]> = {},
): Parameters<typeof install>[0] {
  return {
    targetPath: root,
    integrationMode: "standalone",
    guardProfile: true,
    force: false,
    dryRun: false,
    ...overrides,
  };
}

test("install, verify, drift protection, mode switch, and managed cleanup", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "bee-driven-development-"));
  t.after(async () => rm(root, { recursive: true, force: true }));

  await writeFile(path.join(root, "AGENTS.md"), "# Existing repository rules\n", "utf8");

  const standalone = await install(installOptions(root));
  assert.ok(standalone.created.includes(".agents/skills/hive-orchestration/SKILL.md"));
  assert.ok(standalone.created.includes(".codex/agents/guard-bee.toml"));

  const standaloneAgents = await readFile(path.join(root, "AGENTS.md"), "utf8");
  assert.match(standaloneAgents, /^# Existing repository rules/m);
  assert.doesNotMatch(standaloneAgents, /koneko-roadmap-standard|docs\/roadmaps\//i);

  const initialVerification = await verifyInstallation(root);
  assert.equal(initialVerification.isValid, true);

  const hivePath = path.join(root, ".agents/skills/hive-orchestration/SKILL.md");
  await writeFile(hivePath, `${await readFile(hivePath, "utf8")}\nlocal edit\n`, "utf8");

  await assert.rejects(
    () => install(installOptions(root)),
    (error: unknown) => {
      assert.ok(error instanceof DriftError);
      assert.ok(error.conflicts.includes(".agents/skills/hive-orchestration/SKILL.md"));
      return true;
    },
  );

  await install(installOptions(root, { force: true }));
  assert.equal((await verifyInstallation(root)).isValid, true);

  await install(installOptions(root, { integrationMode: "roadmap" }));
  const roadmapAgents = await readFile(path.join(root, "AGENTS.md"), "utf8");
  assert.match(roadmapAgents, /koneko-roadmap-standard/);
  assert.match(roadmapAgents, /docs\/roadmaps\/standard\.md/);

  const cleanup = await install(
    installOptions(root, {
      integrationMode: "standalone",
      guardProfile: false,
    }),
  );
  assert.ok(cleanup.deleted.includes(".codex/agents/guard-bee.toml"));
  assert.ok(cleanup.deleted.includes(".codex/config.toml"));
  assert.equal((await verifyInstallation(root)).isValid, true);
});
