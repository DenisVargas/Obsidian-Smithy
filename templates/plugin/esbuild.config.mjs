// Builds the plugin.
//   node esbuild.config.mjs               → one dev build into the dev vault
//   node esbuild.config.mjs --watch       → same, rebuilding on every change (Hot Reload picks it up)
//   node esbuild.config.mjs --production  → minified main.js + styles.css at the project root, for releases

import { watch as watchFile } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import path from "node:path";
import esbuild from "esbuild";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

const { id } = JSON.parse(await readFile("manifest.json", "utf8"));
const outdir = production ? "." : path.join("dev-vault", ".obsidian", "plugins", id);

/** Copies manifest.json next to the build and marks the folder for Hot Reload. */
async function syncPluginFolder() {
	await mkdir(outdir, { recursive: true });
	await copyFile("manifest.json", path.join(outdir, "manifest.json"));
	await writeFile(path.join(outdir, ".hotreload"), "");
}

const devVaultSync = {
	name: "dev-vault-sync",
	setup(build) {
		build.onEnd(async (result) => {
			if (result.errors.length === 0) await syncPluginFolder();
		});
	},
};

const ctx = await esbuild.context({
	// styles.css is an entry point too, so it is watched and can @import partials.
	entryPoints: { main: "src/main.ts", styles: "src/styles.css" },
	outdir,
	bundle: true,
	format: "cjs",
	target: "es2022",
	platform: "browser",
	external: [
		"obsidian",
		"electron",
		"@codemirror/*",
		"@lezer/*",
		...builtinModules,
		...builtinModules.map((m) => `node:${m}`),
	],
	sourcemap: production ? false : "inline",
	minify: production,
	treeShaking: true,
	logLevel: "info",
	plugins: production ? [] : [devVaultSync],
});

if (watch) {
	await ctx.watch();
	// esbuild only watches imported files; keep the vault's manifest.json in step too.
	watchFile("manifest.json", () => syncPluginFolder().catch(console.error));
} else {
	await ctx.rebuild();
	await ctx.dispose();
}
