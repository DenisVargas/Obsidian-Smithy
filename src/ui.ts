const useColor = process.stdout.isTTY && !process.env.NO_COLOR;

const wrap = (open: number, close: number) => (text: string) =>
	useColor ? `\x1b[${open}m${text}\x1b[${close}m` : text;

export const c = {
	bold: wrap(1, 22),
	dim: wrap(2, 22),
	red: wrap(31, 39),
	green: wrap(32, 39),
	yellow: wrap(33, 39),
	cyan: wrap(36, 39),
};

export const log = {
	step: (text: string) => console.log(`${c.cyan("›")} ${text}`),
	warn: (text: string) => console.warn(`${c.yellow("!")} ${text}`),
	error: (text: string) => console.error(`${c.red("✖")} ${text}`),
};
