import { existsSync, readFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ask, closePrompts, confirm } from "./prompt.js";
import { scaffold } from "./scaffold.js";
import { c, log } from "./ui.js";
import { gitUserName, toClassName, toPluginId, toTitle, validateId } from "./util.js";

const pkg = JSON.parse(
	readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"),
) as { version: string };

const HELP = `
${c.bold("Obsidian Smithy")} ${c.dim(`v${pkg.version}`)}
Scaffold an Obsidian plugin project with a throwaway dev vault and hot reload.

${c.bold("Usage")}
  pnpm dlx github:DenisVargas/Obsidian-Smithy [directory] [options]

  The project folder defaults to the plugin id.

${c.bold("Options")}
  -y, --yes            Accept defaults for every question
      --name <name>    Plugin display name
      --id <id>        Plugin id (lowercase, digits and dashes)
      --description <text>
                       Plugin description
      --author <name>  Author (defaults to git user.name)
      --author-url <url>
                       Author website
      --desktop-only   Mark the plugin as desktop only (uses Node/Electron APIs)
      --no-install     Skip pnpm install, vault setup and first build
      --no-git         Skip git init
  -h, --help           Show this help
  -v, --version        Show version
`;

async function main(): Promise<void> {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		allowNegative: true,
		options: {
			yes: { type: "boolean", short: "y", default: false },
			name: { type: "string" },
			id: { type: "string" },
			description: { type: "string" },
			author: { type: "string" },
			"author-url": { type: "string" },
			"desktop-only": { type: "boolean" },
			install: { type: "boolean", default: true },
			git: { type: "boolean", default: true },
			help: { type: "boolean", short: "h", default: false },
			version: { type: "boolean", short: "v", default: false },
		},
	});

	if (values.help) return void console.log(HELP);
	if (values.version) return void console.log(pkg.version);

	const auto = values.yes || !process.stdin.isTTY;
	console.log(`\n${c.bold("⚒  Obsidian Smithy")} ${c.dim(`v${pkg.version}`)}\n`);

	// The project folder is named after the plugin id, unless a directory is given explicitly.
	const dirArg = positionals[0];
	const defaultName = dirArg ? toTitle(path.basename(dirArg)) : "My Plugin";
	const name = values.name ?? (auto ? defaultName : await ask("Plugin name", defaultName));

	let id = values.id ?? toPluginId(name);
	if (!auto && !values.id) id = await ask("Plugin id", id, validateId);
	const idError = validateId(id);
	if (idError) throw new Error(idError);
	if (id.includes("obsidian")) {
		log.warn(`Plugin ids containing "obsidian" are rejected from the community plugin list.`);
	}

	const targetDir = path.resolve(dirArg ?? id);
	await ensureEmpty(targetDir);

	// A flag always wins; otherwise ask, or take the default in --yes / non-interactive mode.
	const description = values.description ?? (auto ? "" : await ask("Description", ""));
	const author = values.author ?? (auto ? gitUserName() : await ask("Author", gitUserName()));
	const authorUrl = values["author-url"] ?? (auto ? "" : await ask("Author URL", ""));
	const isDesktopOnly =
		values["desktop-only"] ?? (auto ? false : await confirm("Desktop only?", false));
	closePrompts();

	await scaffold({
		targetDir,
		answers: {
			id,
			name,
			description,
			author,
			authorUrl,
			isDesktopOnly,
			className: toClassName(name),
		},
		install: values.install,
		git: values.git,
	});

	const rel = path.relative(process.cwd(), targetDir) || ".";
	console.log(`
${c.green("✔")} ${c.bold(name)} is ready in ${c.cyan(rel)}

${c.bold("Next steps")}
  cd ${rel}${values.install ? "" : "\n  pnpm install"}
  pnpm dev     ${c.dim("# opens VS Code + Obsidian on the dev vault, rebuilds on every save")}

  ${c.dim("First run: trust the vault's plugins in Obsidian. Broke the vault? pnpm vault:reset")}
`);
}

async function ensureEmpty(dir: string): Promise<void> {
	if (!existsSync(dir)) return;
	const entries = await readdir(dir);
	if (entries.length > 0) {
		throw new Error(`${dir} already exists and is not empty.`);
	}
}

main().catch((err: unknown) => {
	closePrompts();
	log.error(err instanceof Error ? err.message : String(err));
	process.exit(1);
});
