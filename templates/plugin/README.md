# {{name}}

{{description}}

## Development

```bash
pnpm install
pnpm vault:setup   # creates ./dev-vault with Hot Reload installed and enabled
pnpm dev           # rebuilds into the dev vault on every save
```

Open `dev-vault/` in Obsidian (**Open folder as vault**) and trust its plugins.
Every save rebuilds the plugin and Hot Reload reloads it.

| Command | What it does |
|---|---|
| `pnpm dev` | Watch mode: builds into `dev-vault/.obsidian/plugins/{{id}}` |
| `pnpm build` | Type-checks and builds `main.js` + `styles.css` for release |
| `pnpm check` / `pnpm lint` | Biome lint + format check / auto-fix |
| `pnpm vault:reset` | Wipes the dev vault and rebuilds it from `vault-seed/` |
| `pnpm version patch` | Bumps package.json, manifest.json and versions.json together |

## Releasing

`pnpm version patch && git push --follow-tags` creates a draft GitHub release
with `main.js`, `manifest.json` and `styles.css` attached.
