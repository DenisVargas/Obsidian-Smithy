// Bundles src/cli.ts into a single dependency-free dist/cli.js.
// dist/ is committed: `pnpm dlx github:...` runs it without building anything.
import esbuild from "esbuild";

const watch = process.argv.includes("--watch");

const ctx = await esbuild.context({
	entryPoints: ["src/cli.ts"],
	outfile: "dist/cli.js",
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node20",
	banner: { js: "#!/usr/bin/env node" },
	logLevel: "info",
});

if (watch) {
	await ctx.watch();
} else {
	await ctx.rebuild();
	await ctx.dispose();
}
