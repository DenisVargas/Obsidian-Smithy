#!/usr/bin/env node

// src/cli.ts
import { existsSync as existsSync2, readFileSync } from "node:fs";
import { readdir as readdir2 } from "node:fs/promises";
import path2 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { parseArgs } from "node:util";

// src/prompt.ts
import { createInterface } from "node:readline/promises";

// src/ui.ts
var useColor = process.stdout.isTTY && !process.env.NO_COLOR;
var wrap = (open, close) => (text) => useColor ? `\x1B[${open}m${text}\x1B[${close}m` : text;
var c = {
  bold: wrap(1, 22),
  dim: wrap(2, 22),
  red: wrap(31, 39),
  green: wrap(32, 39),
  yellow: wrap(33, 39),
  cyan: wrap(36, 39)
};
var log = {
  step: (text) => console.log(`${c.cyan("\u203A")} ${text}`),
  warn: (text) => console.warn(`${c.yellow("!")} ${text}`),
  error: (text) => console.error(`${c.red("\u2716")} ${text}`)
};

// src/prompt.ts
var rl;
function getRl() {
  rl ??= createInterface({ input: process.stdin, output: process.stdout });
  return rl;
}
function closePrompts() {
  rl?.close();
  rl = void 0;
}
async function ask(question, fallback, validate) {
  const hint = fallback ? c.dim(` (${fallback})`) : "";
  for (; ; ) {
    const answer = (await getRl().question(`${c.cyan("?")} ${question}${hint} `)).trim() || fallback;
    const error = validate?.(answer);
    if (!error) return answer;
    console.log(`  ${c.red(error)}`);
  }
}
async function confirm(question, fallback) {
  const answer = await ask(`${question} ${c.dim(fallback ? "[Y/n]" : "[y/N]")}`, "");
  if (!answer) return fallback;
  return /^y(es)?$/i.test(answer);
}

// src/scaffold.ts
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
var TEMPLATE_DIR = fileURLToPath(new URL("../templates/plugin", import.meta.url));
var DEV_DEPENDENCIES = ["obsidian", "esbuild", "typescript", "@types/node", "@biomejs/biome"];
var FALLBACK_MIN_APP_VERSION = "1.8.0";
async function scaffold({
  targetDir,
  answers,
  install,
  git
}) {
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
  const obsidianVersion = await installedVersion(targetDir, "obsidian");
  if (obsidianVersion) await writeGeneratedFiles(targetDir, answers, obsidianVersion);
  log.step("Creating dev vault (downloads Hot Reload)");
  run("pnpm", ["run", "--silent", "vault:setup"], targetDir);
  log.step("First build into the dev vault");
  run("pnpm", ["run", "--silent", "build:vault"], targetDir);
  log.step("Formatting with Biome");
  run("pnpm", ["exec", "biome", "check", "--write", "--log-level=error", "."], targetDir, {
    optional: true
  });
}
async function copyTemplate(from, to, answers) {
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
function outputName(name, answers) {
  if (name === "workspace.code-workspace") return `${answers.id}.code-workspace`;
  return name.startsWith("_") ? `.${name.slice(1)}` : name;
}
function isJson(file) {
  return /\.(json|code-workspace)$/.test(file);
}
function render(text, answers, json) {
  const tokens = {
    id: answers.id,
    name: answers.name,
    description: answers.description,
    author: answers.author,
    authorUrl: answers.authorUrl,
    className: answers.className,
    year: String((/* @__PURE__ */ new Date()).getFullYear())
  };
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    if (!(key in tokens)) return match;
    return json ? JSON.stringify(tokens[key]).slice(1, -1) : tokens[key];
  });
}
async function writeGeneratedFiles(dir, a, minAppVersion) {
  const version = "0.1.0";
  const manifest = {
    id: a.id,
    name: a.name,
    version,
    minAppVersion,
    description: a.description,
    author: a.author,
    ...a.authorUrl ? { authorUrl: a.authorUrl } : {},
    isDesktopOnly: a.isDesktopOnly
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
      version: "node scripts/version-bump.mjs && git add manifest.json versions.json"
    },
    author: a.author,
    license: "MIT",
    ...existing.devDependencies ? { devDependencies: existing.devDependencies } : {}
  });
}
async function writeJson(file, data) {
  await writeFile(file, `${JSON.stringify(data, null, "	")}
`);
}
async function installedVersion(dir, pkg2) {
  try {
    const file = path.join(dir, "node_modules", pkg2, "package.json");
    return JSON.parse(await readFile(file, "utf8")).version;
  } catch {
    return void 0;
  }
}
function run(cmd, args, cwd, opts = {}) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    // pnpm is a .cmd shim on Windows
    shell: process.platform === "win32"
  });
  if (result.status === 0) return;
  const message = `\`${cmd} ${args.join(" ")}\` failed${result.error ? `: ${result.error.message}` : ""}`;
  if (opts.optional) {
    log.warn(message);
    return;
  }
  throw new Error(message);
}

// src/util.ts
import { execFileSync } from "node:child_process";
function toTitle(text) {
  return text.split(/[-_\s]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
}
function toPluginId(name) {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function toClassName(name) {
  const pascal = toPluginId(name).split("-").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join("");
  const base = /^[A-Za-z]/.test(pascal) ? pascal : `P${pascal}`;
  return base.endsWith("Plugin") ? base : `${base}Plugin`;
}
function validateId(id) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    return "Use lowercase letters, digits and single dashes (e.g. my-plugin).";
  }
  return void 0;
}
function gitUserName() {
  try {
    return execFileSync("git", ["config", "user.name"], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

// src/cli.ts
var pkg = JSON.parse(
  readFileSync(fileURLToPath2(new URL("../package.json", import.meta.url)), "utf8")
);
var HELP = `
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
async function main() {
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
      version: { type: "boolean", short: "v", default: false }
    }
  });
  if (values.help) return void console.log(HELP);
  if (values.version) return void console.log(pkg.version);
  const auto = values.yes || !process.stdin.isTTY;
  console.log(`
${c.bold("\u2692  Obsidian Smithy")} ${c.dim(`v${pkg.version}`)}
`);
  const dirArg = positionals[0];
  const defaultName = dirArg ? toTitle(path2.basename(dirArg)) : "My Plugin";
  const name = values.name ?? (auto ? defaultName : await ask("Plugin name", defaultName));
  let id = values.id ?? toPluginId(name);
  if (!auto && !values.id) id = await ask("Plugin id", id, validateId);
  const idError = validateId(id);
  if (idError) throw new Error(idError);
  if (id.includes("obsidian")) {
    log.warn(`Plugin ids containing "obsidian" are rejected from the community plugin list.`);
  }
  const targetDir = path2.resolve(dirArg ?? id);
  await ensureEmpty(targetDir);
  const description = values.description ?? (auto ? "" : await ask("Description", ""));
  const author = values.author ?? (auto ? gitUserName() : await ask("Author", gitUserName()));
  const authorUrl = values["author-url"] ?? (auto ? "" : await ask("Author URL", ""));
  const isDesktopOnly = values["desktop-only"] ?? (auto ? false : await confirm("Desktop only?", false));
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
      className: toClassName(name)
    },
    install: values.install,
    git: values.git
  });
  const rel = path2.relative(process.cwd(), targetDir) || ".";
  console.log(`
${c.green("\u2714")} ${c.bold(name)} is ready in ${c.cyan(rel)}

${c.bold("Next steps")}
  cd ${rel}${values.install ? "" : "\n  pnpm install"}
  pnpm dev     ${c.dim("# opens VS Code + Obsidian on the dev vault, rebuilds on every save")}

  ${c.dim("First run: trust the vault's plugins in Obsidian. Broke the vault? pnpm vault:reset")}
`);
}
async function ensureEmpty(dir) {
  if (!existsSync2(dir)) return;
  const entries = await readdir2(dir);
  if (entries.length > 0) {
    throw new Error(`${dir} already exists and is not empty.`);
  }
}
main().catch((err) => {
  closePrompts();
  log.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
