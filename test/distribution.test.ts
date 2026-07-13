import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

function getProperty(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) {
    assert.fail(`Expected an object before reading ${key}`);
  }

  return Reflect.get(value, key);
}

test("npm publication is disabled", async () => {
  const packageJson: unknown = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));

  assert.equal(getProperty(packageJson, "private"), true);

  const scripts = getProperty(packageJson, "scripts");
  const prepublishOnly = getProperty(scripts, "prepublishOnly");
  if (typeof prepublishOnly !== "string") {
    assert.fail("Expected scripts.prepublishOnly to be a string");
  }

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
