// Creates the throwaway development vault in ./dev-vault.
//   node scripts/setup-vault.mjs          → create what is missing, keep the rest
//   node scripts/setup-vault.mjs --reset  → wipe the vault and start over
//
// The vault is meant to be broken. Notes you want to keep across resets
// (test cases, sample templates...) go in ./vault-seed, which is versioned.
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const VAULT = "dev-vault";
const SEED = "vault-seed";
const HOT_RELOAD = "https://github.com/pjeby/hot-reload/releases/latest/download";

const { id } = JSON.parse(await readFile("manifest.json", "utf8"));
const config = path.join(VAULT, ".obsidian");
const plugins = path.join(config, "plugins");

if (process.argv.includes("--reset") && existsSync(VAULT)) {
	await rm(VAULT, { recursive: true, force: true });
	console.log(`Removed ${VAULT}/`);
}

await mkdir(path.join(plugins, id), { recursive: true });
await writeFile(path.join(plugins, id, ".hotreload"), "");

await writeJsonIfMissing(path.join(config, "app.json"), {});
await writeJsonIfMissing(path.join(config, "community-plugins.json"), ["hot-reload", id]);

const hotReloadDir = path.join(plugins, "hot-reload");
if (!existsSync(path.join(hotReloadDir, "main.js"))) {
	await mkdir(hotReloadDir, { recursive: true });
	try {
		for (const file of ["main.js", "manifest.json"]) {
			const res = await fetch(`${HOT_RELOAD}/${file}`);
			if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
			await writeFile(path.join(hotReloadDir, file), Buffer.from(await res.arrayBuffer()));
		}
		console.log("Installed Hot Reload");
	} catch (err) {
		console.warn(`Could not download Hot Reload (${err.message}).`);
		console.warn(
			"Install it from Community plugins inside the vault, or run `pnpm vault:setup` again.",
		);
	}
}

if (existsSync(SEED)) {
	// Don't overwrite notes that already changed inside the vault.
	await cp(SEED, VAULT, { recursive: true, force: false, errorOnExist: false });
}

console.log(`Dev vault ready: ${path.resolve(VAULT)}`);

async function writeJsonIfMissing(file, data) {
	if (!existsSync(file)) await writeFile(file, `${JSON.stringify(data, null, "\t")}\n`);
}
