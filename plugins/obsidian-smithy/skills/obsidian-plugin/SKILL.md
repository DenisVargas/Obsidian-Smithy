---
name: obsidian-plugin
description: Create and develop Obsidian plugins (community plugins / extensions / addons for Obsidian.md) with Obsidian Smithy. Use this skill whenever the user wants to start, scaffold, bootstrap or set up a new Obsidian plugin, or asks for an Obsidian plugin dev environment, dev vault or hot reload setup. Also use it whenever working inside an existing Obsidian plugin project, especially one with dev-vault/, vault-seed/ or scripts/dev.mjs: adding commands, settings, views or styles, building, linting, resetting the dev vault, bumping versions or releasing, even if Smithy is not mentioned.
---

# Obsidian plugins with Obsidian Smithy

[Obsidian Smithy](https://github.com/DenisVargas/Obsidian-Smithy) generates an Obsidian plugin
project in one command: TypeScript + esbuild + Biome, a VS Code workspace, a throwaway dev
vault with the Hot Reload plugin installed and enabled, version-sync scripts and a release
workflow. This skill covers two jobs: **creating** a project and **working inside** one.

## Creating a project

### 1. Gather the details

Only the plugin **name** is really needed; take everything else from what the user already
said and do not interrogate them for optional fields.

| Field | Flag | Notes |
| --- | --- | --- |
| Name | `--name` | Display name, e.g. "Daily Quotes" |
| Id | `--id` | Derived from the name if omitted. See the id rules below |
| Description | `--description` | One sentence; Obsidian's directory shows it. Draft one from the user's idea if they described what it does |
| Author | `--author` | Defaults to `git config user.name` |
| Author URL | `--author-url` | Optional |
| Desktop only | `--desktop-only` | Only if the plugin needs Node or Electron APIs (fs, child_process, etc.) |

**Id rules** (from Obsidian's submission requirements, checked when publishing, not by
Smithy): lowercase letters, digits and dashes; must not contain `obsidian`; should not end in
`plugin`. If the name would produce such an id (e.g. "Obsidian Tasks Plugin"), pick a clean
id like `tasks-helper` and tell the user why. The project folder is named after the id.

### 2. Check prerequisites

Smithy needs Node 20+, pnpm and git (`node -v`, `pnpm -v`, `git --version`). If pnpm is
missing, suggest `npm install -g pnpm` (or `corepack enable pnpm`) rather than installing it
yourself.

### 3. Run Smithy

Run it from the folder that should contain the project, always non-interactively:

```bash
pnpm dlx github:DenisVargas/Obsidian-Smithy#v0.3.0 --yes \
  --name "Daily Quotes" \
  --description "Shows a random quote at the top of each daily note." \
  --author "Jane Doe"
```

- `--yes` matters: your shell is not a terminal the user types into, so a prompt would hang
  or silently fall back to defaults.
- Keep the `#v0.3.0` tag (or a newer tag if the user names one): `pnpm dlx` caches git
  packages, and an unpinned ref can serve a stale copy for up to a day.
- An explicit directory can be passed as the first argument, e.g. `... --yes ./plugins/quotes`.
  The target folder must not exist or must be empty.
- Smithy installs dependencies, creates `dev-vault/` (downloading Hot Reload from GitHub),
  runs a first build and formats with Biome. It takes ~10–30 s and needs network access.

### 4. Hand over

Verify with `pnpm typecheck && pnpm check` inside the project, then tell the user:

```bash
cd <id>
pnpm dev
```

`pnpm dev` opens the VS Code workspace, launches a **separate Obsidian instance** (own
profile in `.obsidian-profile/`, so their real vault list stays untouched) directly on the
dev vault, and rebuilds on every save while Hot Reload reloads the plugin. The first time,
Obsidian asks whether to trust the vault's plugins: they must accept.

Do not run `pnpm dev` yourself unless the user asks: it opens GUI windows on their desktop
and never exits. If it does run, it starts a detached Obsidian you did not open yourself, so
leave closing it to the user.

## Working inside a Smithy project

You can recognise one by `scripts/dev.mjs`, `scripts/setup-vault.mjs`, `vault-seed/` and an
`esbuild.config.mjs` that writes into `dev-vault/.obsidian/plugins/<id>/`.

### Layout

```
src/main.ts           plugin class (default export), entry point
src/settings.ts       settings interface, defaults, settings tab
src/styles.css        bundled to styles.css; can @import partials
manifest.json         id, name, version, minAppVersion, isDesktopOnly
versions.json         plugin version → minimum Obsidian version
dev-vault/            throwaway vault (gitignored), Hot Reload + the plugin enabled
vault-seed/           versioned notes copied into the vault on setup/reset
devlogs/              the user's personal notes (gitignored): read if useful, don't commit
.obsidian-profile/    Obsidian profile used by pnpm dev (gitignored)
```

### Commands

| Command | Use it for |
| --- | --- |
| `pnpm typecheck` | Type errors. Run after every code change |
| `pnpm check` / `pnpm lint` | Biome lint + format check / auto-fix |
| `pnpm build:vault` | One dev build into the dev vault (Hot Reload picks it up if Obsidian is open) |
| `pnpm watch` | Watch build only, no apps opened. Run it in the background if you need continuous rebuilds |
| `pnpm build` | Type-check + minified `main.js` / `styles.css` at the root, for releases |
| `pnpm vault:reset` | Wipe `dev-vault/` and recreate it from `vault-seed/`, then rebuild |
| `pnpm version patch\|minor\|major` | Bump package.json, manifest.json and versions.json together, commit and tag |

Your verification loop after a change is `pnpm typecheck && pnpm check && pnpm build:vault`.
You cannot see Obsidian, so say what the user should click or look at to confirm behaviour.

### The dev vault

The vault is meant to be broken. When a feature needs sample notes (test cases, templates,
frontmatter examples), put them in **`vault-seed/`** so they survive `pnpm vault:reset`, then
copy them in with `pnpm vault:setup` (it never overwrites notes that already exist in the
vault). Don't store anything important only in `dev-vault/`.

Run `pnpm vault:reset` only when the user wants a clean slate: it deletes everything in the
vault, including notes they created by hand while testing.

### Releasing

1. Make sure `manifest.json` → `minAppVersion` is right (Smithy sets it to the `obsidian`
   typings version it installed).
2. `pnpm version patch` (or minor/major). The tag has no `v` prefix (`1.2.3`), which Obsidian
   requires; `.npmrc` sets this up.
3. `git push --follow-tags`. The Release workflow builds and creates a **draft** GitHub release
   with `main.js`, `manifest.json` and `styles.css`. The user publishes the draft.

Never edit the version fields by hand: they drift apart, and that breaks updates for users.
Pushing and tagging publish things, so confirm with the user before doing either.

### Writing plugin code

Read `references/obsidian-api.md` before adding features. It covers lifecycle and cleanup,
commands, settings, views, events, vault/file access, DOM and CSS rules, and the review
guidelines Obsidian applies to community plugins. The two mistakes that matter most:

- Code that reads the vault (files, folders, metadata) must run inside
  `this.app.workspace.onLayoutReady(...)`: during `onload` the vault index may still be
  incomplete, and things that "work on reload" fail on a cold start.
- Everything you register must be cleaned up on unload; use the `register*` helpers so Hot
  Reload (and users disabling the plugin) don't leave duplicate listeners behind.
