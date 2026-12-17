import { execFileSync } from "node:child_process";

/** "my-cool-plugin" → "My Cool Plugin" */
export function toTitle(text: string): string {
	return text
		.split(/[-_\s]+/)
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join(" ");
}

/** "My Cool Plugin!" → "my-cool-plugin" */
export function toPluginId(name: string): string {
	return name
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

/** "My Cool Plugin" → "MyCoolPlugin" (always a valid identifier) */
export function toClassName(name: string): string {
	const pascal = toPluginId(name)
		.split("-")
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join("");
	const base = /^[A-Za-z]/.test(pascal) ? pascal : `P${pascal}`;
	return base.endsWith("Plugin") ? base : `${base}Plugin`;
}

export function validateId(id: string): string | undefined {
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
		return "Use lowercase letters, digits and single dashes (e.g. my-plugin).";
	}
	return undefined;
}

export function gitUserName(): string {
	try {
		return execFileSync("git", ["config", "user.name"], { encoding: "utf8" }).trim();
	} catch {
		return "";
	}
}
