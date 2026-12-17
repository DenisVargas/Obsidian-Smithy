// Runs on `pnpm version <patch|minor|major>`: copies the new package.json version
// into manifest.json and records it in versions.json, so the three never drift.
import { readFile, writeFile } from "node:fs/promises";

const version = process.env.npm_package_version;
if (!version) throw new Error("Run this through `pnpm version <patch|minor|major>`.");

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
manifest.version = version;
await writeFile("manifest.json", `${JSON.stringify(manifest, null, "\t")}\n`);

const versions = JSON.parse(await readFile("versions.json", "utf8"));
versions[version] = manifest.minAppVersion;
await writeFile("versions.json", `${JSON.stringify(versions, null, "\t")}\n`);

console.log(`manifest.json and versions.json → ${version}`);
