# ⚒ Obsidian Smithy

One command to start an Obsidian plugin project, with a disposable dev vault
that already has [Hot Reload](https://github.com/pjeby/hot-reload) installed and enabled.

```bash
pnpm dlx github:DenisVargas/Obsidian-Smithy
```

It asks for the plugin name and creates the project in a folder named after the plugin id
(pass a directory as first argument to choose another).

Pin a version to skip pnpm's dlx cache (it can serve a stale copy for up to a day):

```bash
pnpm dlx github:DenisVargas/Obsidian-Smithy#v0.2.0
```

Requires Node 20+ and pnpm. Nothing is published to npm: pnpm fetches this repo and runs
the prebuilt `dist/cli.js`.

## What you get

```
my-plugin/
├── src/                  main.ts, settings.ts, styles.css
├── dev-vault/            throwaway vault (gitignored): Hot Reload + your plugin, enabled
├── vault-seed/           notes copied into the vault on every setup/reset (versioned)
├── devlogs/              personal notes (gitignored)
├── scripts/              dev.mjs, setup-vault.mjs, version-bump.mjs
├── esbuild.config.mjs    dev builds go straight into the vault, release builds to the root
├── biome.json            lint + format
├── my-plugin.code-workspace
└── .github/workflows/release.yml
```

Then:

```bash
cd my-plugin
pnpm dev
```

`pnpm dev` opens the VS Code workspace, starts a separate Obsidian instance (own profile in
`.obsidian-profile/`, your vault list stays untouched) on the dev vault, and rebuilds on every
save while Hot Reload reloads the plugin. The first time, trust the vault's plugins in Obsidian.

| Command                    | What it does                                                                 |
| -------------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`                 | Watch build into the dev vault                                               |
| `pnpm build`               | Type-check + minified release build                                          |
| `pnpm check` / `pnpm lint` | Biome check / auto-fix                                                       |
| `pnpm vault:reset`         | Wipe the dev vault and recreate it from `vault-seed/`                        |
| `pnpm version patch`       | Bump package.json, manifest.json and versions.json together, tag without `v` |

## Options

```
-y, --yes            Accept defaults for every question
    --name <name>    Plugin display name
    --id <id>        Plugin id
    --no-install     Only copy files (no pnpm install, vault or build)
    --no-git         Skip git init
```

## AI agent skill (Claude Code, OpenCode)

The `obsidian-plugin` skill teaches an agent to scaffold projects with Smithy (non-interactively,
with every flag) and to work inside one: commands, dev vault, releases, and Obsidian API
patterns and review rules. It lives in `plugins/obsidian-smithy/skills/obsidian-plugin/`.

**Claude Code** (this repo is also a plugin marketplace):

```bash
claude plugin install obsidian-smithy --marketplace DenisVargas/Obsidian-Smithy
# or inside a session: /plugin install obsidian-smithy --marketplace DenisVargas/Obsidian-Smithy
```

On claude.ai: Customize → Plugins → Add marketplace → `DenisVargas/Obsidian-Smithy`.

**OpenCode** loads it as a remote skill catalog. Add to `~/.config/opencode/opencode.json`
(or a project's `opencode.json`):

```json
{
	"$schema": "https://opencode.ai/config.json",
	"skills": [
		"https://raw.githubusercontent.com/DenisVargas/Obsidian-Smithy/main/plugins/obsidian-smithy/skills/"
	]
}
```

**Any agent that reads `~/.claude/skills` or `~/.agents/skills`** (OpenCode does both): copy or
symlink the `obsidian-plugin` folder there.

When the skill changes, bump `version` in `plugins/obsidian-smithy/skills/index.json` (OpenCode
caches by it) and in `plugins/obsidian-smithy/.claude-plugin/plugin.json`.

## Developing Smithy

```bash
pnpm install
pnpm dev     # rebuilds dist/cli.js on change
node dist/cli.js /tmp/test-plugin
```

`dist/` is committed on purpose. Run `pnpm build` before pushing; CI fails if it is stale.
The template lives in `templates/plugin/`. Files named `_something` are written as
`.something`, and `{{id}}`, `{{name}}`, `{{className}}`… tokens are replaced on copy.
