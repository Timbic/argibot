import type { Argv, StageDescriptor, StageInput } from "./types";

export const obj = Object;

export const arr = Array;

export const makeStage = (_kind: string, stage: StageInput): StageDescriptor => (typeof stage === "function" ? { post: [stage] } : stage);

export const mapFlag =
	(fn: (value: unknown) => unknown) =>
	(argv: Argv, name: string): void => {
		const value = argv[name];
		if (arr.isArray(value)) for (let index = 0; index < value.length; index++) value[index] = fn(value[index]);
		else if (value !== undefined) argv[name] = fn(value);
	};

export const scanExactFlag = (
	args: string[],
	name: string,
	short: string | undefined,
	rewrite: (args: string[], index: number, next: unknown) => void,
): void => {
	const long = `--${name}`;
	const alias = short === undefined ? undefined : `-${short}`;
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") break;
		if (token !== long && token !== alias) continue;
		rewrite(args, index, args[index + 1]);
	}
};
