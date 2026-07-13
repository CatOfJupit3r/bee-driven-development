# Bee-Driven Development

Bee-driven development is a portable workflow for delegating software work to focused subagents without giving up ownership, verification, or cost control in the root thread.

It installs a small set of agent skills, packet contracts, and an optional Codex guard profile into an existing repository. The default experience is interactive: the CLI asks where to install, whether the repository uses `koneko-roadmap-standard`, and whether to configure the guard profile.

## Distribution policy: GitHub only

This project is intentionally **not published to npm**.

- `package.json` is marked `private`.
- `prepublishOnly` exits with an error as a second publication guard.
- `npx bee-driven-development` through the npm registry is not a supported installation path.
- The CLI source should come from a local GitHub checkout, a Git submodule, or a GitHub Git URL.

The CLI does require a one-time local dependency install because the interactive interface uses `@clack/prompts` and template rendering uses Handlebars. npm is used only as a dependency manager and optional local command linker; the `bee-driven-development` package itself never needs to be published to the npm registry.

## Recommended local setup

Keep one checkout in a tools directory and invoke its TypeScript entry point directly.

### macOS and Linux

```bash
export BDD_HOME="$HOME/.local/share/bee-driven-development"

git clone https://github.com/CatOfJupit3r/bee-driven-development.git "$BDD_HOME"
npm --prefix "$BDD_HOME" install

cd /path/to/target-repository
node "$BDD_HOME/src/cli.ts"
```

Because the command is run from the target repository, the interactive prompt defaults to that repository.

### Windows PowerShell

```powershell
$BddHome = Join-Path $env:LOCALAPPDATA "bee-driven-development"

git clone https://github.com/CatOfJupit3r/bee-driven-development.git $BddHome
npm --prefix $BddHome install

Set-Location C:\path\to\target-repository
node "$BddHome\src\cli.ts"
```

## Other GitHub-only usage patterns

All of the following approaches avoid publishing this project to npm.

### Link the local checkout as a command

`npm link` creates a local executable symlink from the checked-out repository. It does not publish anything.

```bash
git clone https://github.com/CatOfJupit3r/bee-driven-development.git /path/to/bee-driven-development
cd /path/to/bee-driven-development
npm install
npm link

cd /path/to/target-repository
bee-driven-development
```

Remove the linked command later with:

```bash
npm unlink --global bee-driven-development
```

### Keep it inside a repository as a Git submodule

This is useful when a team wants the installer revision pinned beside the repository that consumes it.

```bash
cd /path/to/target-repository
git submodule add https://github.com/CatOfJupit3r/bee-driven-development.git .tools/bee-driven-development
npm --prefix .tools/bee-driven-development install
node .tools/bee-driven-development/src/cli.ts --path .
```

Clone a repository containing the submodule with:

```bash
git clone --recurse-submodules <target-repository-url>
npm --prefix .tools/bee-driven-development install
```

### Install a command directly from the GitHub Git URL

This still uses npm to install dependencies and create the executable, but the CLI package itself is fetched from GitHub rather than the npm registry.

```bash
npm install --global git+https://github.com/CatOfJupit3r/bee-driven-development.git#main
bee-driven-development --path /path/to/target-repository
```

For reproducible automation, replace `main` with a release tag or full commit SHA.

### Install globally from an existing local checkout

```bash
git clone https://github.com/CatOfJupit3r/bee-driven-development.git /path/to/bee-driven-development
npm --prefix /path/to/bee-driven-development install
npm install --global /path/to/bee-driven-development

bee-driven-development --path /path/to/target-repository
```

This copies or links only from the local checkout and does not resolve the CLI package from the npm registry.

## Updating or pinning a local checkout

Update a dedicated checkout:

```bash
git -C "$BDD_HOME" pull --ff-only
npm --prefix "$BDD_HOME" install
```

Pin it to a known revision:

```bash
git -C "$BDD_HOME" fetch --tags
git -C "$BDD_HOME" checkout <tag-or-full-commit-sha>
npm --prefix "$BDD_HOME" install
```

For a submodule, commit the selected submodule revision in the consuming repository.

## Core idea

The root agent remains the orchestrator. It owns task boundaries, architecture, file ownership, integration decisions, and final verification. Bees receive bounded packets instead of broad instructions.

The workflow defines four hive roles:

| Role | Responsibility | Write access |
| --- | --- | --- |
| `scout_bee` | Map current code, symbols, tests, and repository evidence | Read-only |
| `research_bee` | Gather version-sensitive primary-source evidence | Read-only |
| `builder_bee` | Implement one bounded packet with explicit file ownership | Scoped writes |
| `guard_bee` | Independently review a completed diff for defects and missing proof | Read-only |

It also includes a two-agent alternative:

- `lone_worker`: one strong worker implements a single bounded task.
- `lone_guard`: one inexpensive, independent reviewer audits the resulting diff.

Use the hive when work genuinely decomposes into independent slices. Use lone-bee when the task has one owner and one file surface but still benefits from delegated implementation and independent review.

## What gets installed

The complete installation includes:

```text
.agents/skills/
  hive-orchestration/
    SKILL.md
    agents/openai.yaml
    references/bee-packet.md
  lone-bee/
    SKILL.md
    agents/openai.yaml
  task-slicing/SKILL.md
  agent-implementation-proof/SKILL.md
  diff-verification/SKILL.md
  feature-implementation-workflow/SKILL.md
  implementation-audit/SKILL.md

.codex/agents/
  guard-bee.toml
```

The installer also adds or updates a managed section in `AGENTS.md`. Unrelated repository instructions are preserved.

When the guard profile is enabled, the CLI adds missing Codex agent concurrency settings without replacing existing values:

```toml
[agents]
max_threads = 6
max_depth = 1
```

## Interactive installation

From a local checkout, run:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts
```

After `npm link` or a GitHub-backed global install, the equivalent command is:

```bash
bee-driven-development
```

The prompts ask:

1. Which repository path should receive the files?
2. Should the generated guidance integrate with `koneko-roadmap-standard`, or remain standalone?
3. Should the Codex guard profile and recommended agent settings be installed?
4. Should the displayed plan be applied?

### Standalone mode

Standalone mode treats an issue, specification, task brief, or user request as the source of truth. Generated skills contain no roadmap paths, roadmap checkbox rules, or roadmap archive guidance.

### `koneko-roadmap-standard` mode

This mode adds conditional guidance for:

- reading the roadmap router and the smallest relevant standard modules;
- slicing roadmap phases into bee packets;
- mapping acceptance criteria and checkboxes to implementation evidence;
- recording validation before marking work complete;
- auditing and archiving roadmap work through the installed standard.

The CLI does not silently install or update the roadmap standard. If its lockfile is not detected, the interactive flow explains that the standard should be installed separately.

## Non-interactive use

The CLI remains automation-friendly even though prompts are the primary interface. The examples below invoke a local checkout directly.

Install standalone guidance:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts \
  init \
  --yes \
  --mode standalone \
  --path /path/to/target-repository
```

Install roadmap-integrated guidance:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts \
  init \
  --yes \
  --path /path/to/target-repository \
  --mode roadmap
```

Skip the Codex guard profile:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts \
  init \
  --yes \
  --mode standalone \
  --skip-guard-profile \
  --path /path/to/target-repository
```

Preview without writing:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts \
  init \
  --yes \
  --mode roadmap \
  --dry-run \
  --path /path/to/target-repository
```

Overwrite managed content that has intentionally drifted:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts \
  init \
  --yes \
  --mode roadmap \
  --force \
  --path /path/to/target-repository
```

Machine-readable output:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts init --yes --mode standalone --json --path /path/to/target-repository
node /absolute/path/to/bee-driven-development/src/cli.ts verify --json --path /path/to/target-repository
```

## Commands

### `init`

Installs or updates the complete workflow. This is the default command, so invoking the CLI with no command is equivalent to `init`.

Options:

| Option | Meaning |
| --- | --- |
| `--path <dir>` | Target repository; defaults to the current directory |
| `--mode standalone\|roadmap` | Select standalone or `koneko-roadmap-standard` guidance |
| `--yes` | Skip prompts and accept defaults |
| `--skip-guard-profile` | Do not install the Codex guard profile or settings |
| `--force` | Replace drifted managed content |
| `--dry-run` | Print the plan without writing |
| `--json` | Emit JSON output |

### `verify`

Checks installed files and managed blocks against `.bee-driven-development.json`:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts verify --path /path/to/target-repository
```

### `list`

Lists the files and workflows included in the local checkout:

```bash
node /absolute/path/to/bee-driven-development/src/cli.ts list
```

## Templating model

Templates use Handlebars. A single template tree produces both modes through a small context:

```ts
{
  roadmapIntegration: true | false,
  standalone: true | false,
  packageName: "bee-driven-development"
}
```

Conditional sections use normal Handlebars blocks:

```handlebars
{{#if roadmapIntegration}}
Load the roadmap verification module before changing completion state.
{{else}}
Use the issue, specification, or task brief as the acceptance contract.
{{/if}}
```

This keeps the shared orchestration rules in one place while ensuring standalone installations do not inherit roadmap-only instructions.

## Safe updates and drift protection

The installer writes `.bee-driven-development.json` with the selected mode and SHA-256 checksums for every managed file and block.

On a later run it:

1. verifies each managed destination before replacing it;
2. refuses to overwrite changed content unless `--force` is supplied or the user confirms interactively;
3. preserves unrelated `AGENTS.md` content;
4. preserves existing Codex settings and adds only missing values;
5. removes files only when the previous lockfile identifies them as managed;
6. supports `verify` for CI or manual audits.

## Workflow guarantees

The installed guidance enforces several invariants:

- one writer owns a file at a time;
- broad work is sliced before delegation;
- packets contain exact scope, acceptance criteria, validation, and non-goals;
- bee context remains flat instead of accumulating every prior phase;
- model, effort, and worker-role metadata are explicit;
- slow workers are not replaced merely because validation takes time;
- implementation proof is separate from independent review;
- a guard receives the diff and acceptance contract, not the builder's confidence;
- the root performs final verification and decides completion.

## Development

Node.js 22.18.0 or newer is required because the project runs TypeScript directly through Node's native type stripping.

```bash
git clone https://github.com/CatOfJupit3r/bee-driven-development.git
cd bee-driven-development
npm install
npm run typecheck
npm test
npm run check
```

Run the local CLI during development with:

```bash
npm start -- --path /path/to/target-repository
```

The test suite covers:

- standalone versus roadmap-integrated rendering;
- managed `AGENTS.md` and Codex configuration updates;
- install, verify, drift refusal, and forced restoration;
- absence of direct source-repository references in distributed files;
- enforcement of GitHub-only distribution metadata and documentation.

## License

MIT
