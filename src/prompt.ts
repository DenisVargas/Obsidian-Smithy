import { createInterface, type Interface } from "node:readline/promises";
import { c } from "./ui.js";

let rl: Interface | undefined;

function getRl(): Interface {
	rl ??= createInterface({ input: process.stdin, output: process.stdout });
	return rl;
}

export function closePrompts(): void {
	rl?.close();
	rl = undefined;
}

/** Asks for a line of text. Re-asks while `validate` returns an error message. */
export async function ask(
	question: string,
	fallback: string,
	validate?: (value: string) => string | undefined,
): Promise<string> {
	const hint = fallback ? c.dim(` (${fallback})`) : "";
	for (;;) {
		const answer =
			(await getRl().question(`${c.cyan("?")} ${question}${hint} `)).trim() || fallback;
		const error = validate?.(answer);
		if (!error) return answer;
		console.log(`  ${c.red(error)}`);
	}
}

export async function confirm(question: string, fallback: boolean): Promise<boolean> {
	const answer = await ask(`${question} ${c.dim(fallback ? "[Y/n]" : "[y/N]")}`, "");
	if (!answer) return fallback;
	return /^y(es)?$/i.test(answer);
}
