# {{name}}

{{description}}

## Development

```bash
pnpm install
pnpm dev
```

`pnpm dev` creates the dev vault if needed, builds the plugin into it, opens the
VS Code workspace and starts Obsidian on `dev-vault/`, then rebuilds on every save
(Hot Reload reloads the plugin). The first time, trust the vault's plugins in Obsidian.

Obsidian runs with a separate profile (`.obsidian-profile/`), so the dev vault stays out
of your personal vault list. Set `OBSIDIAN_PATH` if Obsidian is not found, or
`SMITHY_NO_EDITOR=1` / `SMITHY_NO_OBSIDIAN=1` to skip opening either app.

| Command | What it does |
|---|---|
| `pnpm dev` | Opens VS Code + Obsidian and watches `src/` |
| `pnpm watch` | Only the watcher: builds into `dev-vault/.obsidian/plugins/{{id}}` |
| `pnpm build` | Type-checks and builds `main.js` + `styles.css` for release |
| `pnpm check` / `pnpm lint` | Biome lint + format check / auto-fix |
| `pnpm vault:reset` | Wipes the dev vault and rebuilds it from `vault-seed/` |
| `pnpm version patch` | Bumps package.json, manifest.json and versions.json together |

## Releasing

`pnpm version patch && git push --follow-tags` creates a draft GitHub release
with `main.js`, `manifest.json` and `styles.css` attached.
