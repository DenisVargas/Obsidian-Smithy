// `pnpm dev`: one command for a whole dev session.
//   1. creates the dev vault if it is missing (e.g. right after cloning)
//   2. builds the plugin into it
//   3. opens the VS Code workspace (skipped when already inside VS Code)
//   4. launches a separate Obsidian instance on the dev vault
//   5. watches and rebuilds on every save; Hot Reload reloads the plugin
//
// Obsidian runs with its own profile in ./.obsidian-profile, so the dev vault never
// shows up in your personal vault list and your usual Obsidian keeps running untouched.
//
// Env vars: OBSIDIAN_PATH (custom Obsidian executable), SMITHY_NO_EDITOR=1, SMITHY_NO_OBSIDIAN=1
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const VAULT = path.resolve("dev-vault");
const PROFILE = path.resolve(".obsidian-profile");

if (!existsSync(VAULT)) runNode("scripts/setup-vault.mjs");
runNode("esbuild.config.mjs");

await openEditor();
await openObsidian();

const watcher = spawn(process.execPath, ["esbuild.config.mjs", "--watch"], { stdio: "inherit" });
watcher.on("exit", (code) => process.exit(code ?? 0));

function runNode(script) {
	const { status } = spawnSync(process.execPath, [script], { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}

async function openEditor() {
	if (process.env.SMITHY_NO_EDITOR || process.env.TERM_PROGRAM === "vscode") return;
	const workspace = readdirSync(".").find((file) => file.endsWith(".code-workspace"));
	if (!workspace) return;
	const opened = await launch("code", [workspace], { shell: process.platform === "win32" });
	if (!opened) console.warn("VS Code (`code`) not found in PATH, skipping the workspace.");
}

async function openObsidian() {
	if (process.env.SMITHY_NO_OBSIDIAN) return;
	const obsidian = findObsidian();
	if (!obsidian) {
		console.warn("Obsidian not found. Set OBSIDIAN_PATH, or open dev-vault/ as a vault by hand.");
		return;
	}

	// Register the dev vault in the profile as the open vault, so Obsidian starts straight in it.
	await mkdir(PROFILE, { recursive: true });
	const configFile = path.join(PROFILE, "obsidian.json");
	const config = existsSync(configFile) ? JSON.parse(await readFile(configFile, "utf8")) : {};
	const id = createHash("sha256").update(VAULT).digest("hex").slice(0, 16);
	config.vaults = { [id]: { path: VAULT, ts: Date.now(), open: true } };
	await writeFile(configFile, JSON.stringify(config));

	// If this profile is already running, Obsidian just focuses the existing window.
	const opened = await launch(obsidian.command, [...obsidian.args, `--user-data-dir=${PROFILE}`]);
	if (!opened) console.warn(`Could not start Obsidian (${obsidian.command}).`);
}

function findObsidian() {
	if (process.env.OBSIDIAN_PATH) return { command: process.env.OBSIDIAN_PATH, args: [] };
	const home = os.homedir();
	const candidates = {
		darwin: [
			"/Applications/Obsidian.app/Contents/MacOS/Obsidian",
			path.join(home, "Applications/Obsidian.app/Contents/MacOS/Obsidian"),
		],
		win32: [
			path.join(process.env.LOCALAPPDATA ?? "", "Programs", "Obsidian", "Obsidian.exe"),
			path.join(process.env.ProgramFiles ?? "", "Obsidian", "Obsidian.exe"),
		],
		linux: [
			"/snap/bin/obsidian",
			"/usr/bin/obsidian",
			"/opt/Obsidian/obsidian",
			"/var/lib/flatpak/exports/bin/md.obsidian.Obsidian",
			path.join(home, ".local/share/flatpak/exports/bin/md.obsidian.Obsidian"),
		],
	}[process.platform];
	const found = candidates?.find((file) => existsSync(file));
	if (found) return { command: found, args: [] };

	// AppImage downloads (Linux)
	for (const dir of [path.join(home, "Applications"), path.join(home, "Downloads")]) {
		if (!existsSync(dir)) continue;
		const image = readdirSync(dir).find((file) => /^obsidian.*\.appimage$/i.test(file));
		if (image) return { command: path.join(dir, image), args: [] };
	}
	return undefined;
}

/** Starts a GUI app detached from this terminal. Resolves false if it could not start. */
function launch(command, args, options = {}) {
	return new Promise((resolve) => {
		const child = spawn(command, args, { ...options, detached: true, stdio: "ignore" });
		child.once("spawn", () => {
			child.unref();
			resolve(true);
		});
		child.once("error", () => resolve(false));
	});
}
