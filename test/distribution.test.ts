import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

test("npm publication is disabled", async () => {
  const packageJson: unknown = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

  assert.equal(typeof packageJson, "object");
  assert.notEqual(packageJson, null);
  assert.equal(Reflect.get(packageJson as object, "private"), true);

  const scripts: unknown = Reflect.get(packageJson as object, "scripts");
  assert.equal(typeof scripts, "object");
  assert.notEqual(scripts, null);

  const prepublishOnly = Reflect.get(scripts as object, "prepublishOnly");
  assert.equal(typeof prepublishOnly, "string");
  assert.match(prepublishOnly, /process\.exit\(1\)/);
});

test("README documents GitHub-only local invocation paths", async () => {
  const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

  assert.doesNotMatch(readme, /\bnpx\s+bee-driven-development\b/);
  assert.match(readme, /git clone https:\/\/github\.com\/CatOfJupit3r\/bee-driven-development\.git/);
  assert.match(readme, /npm link/);
  assert.match(readme, /git submodule add/);
  assert.match(readme, /npm install --global git\+https:\/\/github\.com\/CatOfJupit3r\/bee-driven-development\.git/);
  assert.match(readme, /node ".*src\/cli\.ts"|node \/absolute\/path\/to\/bee-driven-development\/src\/cli\.ts/);
});

void ROOT;
