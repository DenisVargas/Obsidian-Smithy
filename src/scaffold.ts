import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { log } from "./ui.js";

export type Answers = {
	id: string;
	name: string;
	description: string;
	author: string;
	authorUrl: string;
	isDesktopOnly: boolean;
	className: string;
};

type ScaffoldOptions = {
	targetDir: string;
	answers: Answers;
	install: boolean;
	git: boolean;
};

const TEMPLATE_DIR = fileURLToPath(new URL("../templates/plugin", import.meta.url));

/** Dev dependencies of the generated project, installed at their latest versions. */
const DEV_DEPENDENCIES = ["obsidian", "esbuild", "typescript", "@types/node", "@biomejs/biome"];

/** Used when installation is skipped and the installed `obsidian` version is unknown. */
const FALLBACK_MIN_APP_VERSION = "1.8.0";

export async function scaffold({
	targetDir,
	answers,
	install,
	git,
}: ScaffoldOptions): Promise<void> {
	log.step("Copying template");
	await copyTemplate(TEMPLATE_DIR, targetDir, answers);
	await writeGeneratedFiles(targetDir, answers, FALLBACK_MIN_APP_VERSION);

	if (git) {
		log.step("Initializing git repository");
		run("git", ["init", "--quiet", "--initial-branch=main"], targetDir, { optional: true });
	}

	if (!install) return;

	log.step("Installing dev dependencies with pnpm");
	run("pnpm", ["add", "--save-dev", ...DEV_DEPENDENCIES], targetDir);

	// minAppVersion tracks the API typings the plugin is compiled against.
	const obsidianVersion = await installedVersion(targetDir, "obsidian");
	if (obsidianVersion) await writeGeneratedFiles(targetDir, answers, obsidianVersion);

	log.step("Creating dev vault (downloads Hot Reload)");
	run("pnpm", ["run", "--silent", "vault:setup"], targetDir);

	log.step("First build into the dev vault");
	run("pnpm", ["run", "--silent", "build:vault"], targetDir);

	// Formats the generated files with whichever Biome version was just installed.
	log.step("Formatting with Biome");
	run("pnpm", ["exec", "biome", "check", "--write", "--log-level=error", "."], targetDir, {
		optional: true,
	});
}

/**
 * Copies the template tree, replacing {{tokens}} in every file.
 * A leading "_" in a name becomes "." (package managers drop or rename real
 * dotfiles such as .gitignore when they fetch a package).
 */
async function copyTemplate(from: string, to: string, answers: Answers): Promise<void> {
	await mkdir(to, { recursive: true });
	for (const entry of await readdir(from, { withFileTypes: true })) {
		const source = path.join(from, entry.name);
		const target = path.join(to, outputName(entry.name, answers));
		if (entry.isDirectory()) {
			await copyTemplate(source, target, answers);
		} else {
			const text = await readFile(source, "utf8");
			await writeFile(target, render(text, answers, isJson(target)));
		}
	}
}

function outputName(name: string, answers: Answers): string {
	if (name === "workspace.code-workspace") return `${answers.id}.code-workspace`;
	return name.startsWith("_") ? `.${name.slice(1)}` : name;
}

function isJson(file: string): boolean {
	return /\.(json|code-workspace)$/.test(file);
}

/** Replaces only known tokens, so `${{ github.ref }}` in workflows is left alone. */
function render(text: string, answers: Answers, json: boolean): string {
	const tokens: Record<string, string> = {
		id: answers.id,
		name: answers.name,
		description: answers.description,
		author: answers.author,
		authorUrl: answers.authorUrl,
		className: answers.className,
		year: String(new Date().getFullYear()),
	};
	return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
		if (!(key in tokens)) return match;
		return json ? JSON.stringify(tokens[key]).slice(1, -1) : tokens[key];
	});
}

/** manifest.json, versions.json and package.json are built as objects so user input can't break the JSON. */
async function writeGeneratedFiles(dir: string, a: Answers, minAppVersion: string): Promise<void> {
	const version = "0.1.0";
	const manifest = {
		id: a.id,
		name: a.name,
		version,
		minAppVersion,
		description: a.description,
		author: a.author,
		...(a.authorUrl ? { authorUrl: a.authorUrl } : {}),
		isDesktopOnly: a.isDesktopOnly,
	};
	await writeJson(path.join(dir, "manifest.json"), manifest);
	await writeJson(path.join(dir, "versions.json"), { [version]: minAppVersion });

	const pkgPath = path.join(dir, "package.json");
	const existing = existsSync(pkgPath) ? JSON.parse(await readFile(pkgPath, "utf8")) : {};
	await writeJson(pkgPath, {
		name: a.id,
		version,
		private: true,
		description: a.description,
		type: "module",
		main: "main.js",
		scripts: {
			dev: "node scripts/dev.mjs",
			watch: "node esbuild.config.mjs --watch",
			"build:vault": "node esbuild.config.mjs",
			build: "tsc --noEmit && node esbuild.config.mjs --production",
			typecheck: "tsc --noEmit",
			check: "biome check .",
			lint: "biome check --write .",
			"vault:setup": "node scripts/setup-vault.mjs",
			"vault:reset": "node scripts/setup-vault.mjs --reset && node esbuild.config.mjs",
			version: "node scripts/version-bump.mjs && git add manifest.json versions.json",
		},
		author: a.author,
		license: "MIT",
		...(existing.devDependencies ? { devDependencies: existing.devDependencies } : {}),
	});
}

async function writeJson(file: string, data: unknown): Promise<void> {
	await writeFile(file, `${JSON.stringify(data, null, "\t")}\n`);
}

async function installedVersion(dir: string, pkg: string): Promise<string | undefined> {
	try {
		const file = path.join(dir, "node_modules", pkg, "package.json");
		return (JSON.parse(await readFile(file, "utf8")) as { version: string }).version;
	} catch {
		return undefined;
	}
}

function run(cmd: string, args: string[], cwd: string, opts: { optional?: boolean } = {}): void {
	const result = spawnSync(cmd, args, {
		cwd,
		stdio: "inherit",
		// pnpm is a .cmd shim on Windows
		shell: process.platform === "win32",
	});
	if (result.status === 0) return;
	const message = `\`${cmd} ${args.join(" ")}\` failed${result.error ? `: ${result.error.message}` : ""}`;
	if (opts.optional) {
		log.warn(message);
		return;
	}
	throw new Error(message);
}
