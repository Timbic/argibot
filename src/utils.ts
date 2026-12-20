import type { Argv, StageInput } from "./types";

export const obj = Object;

export const arr = Array;

export const makeStage = (_kind: string, stage: StageInput) => (typeof stage === "function" ? { post: [stage] } : stage);

export const mapFlag = (fn: (value: unknown) => unknown) => (argv: Argv, name: string) => {
	const value = argv[name];
	if (arr.isArray(value)) for (let index = 0; index < value.length; index++) value[index] = fn(value[index]);
	else if (value !== undefined) argv[name] = fn(value);
};

/**
 * Calls `rewrite` for every exact `--name` (or `-short`) token in `args`,
 * stopping at the `--` terminator. `rewrite` receives the argument list,
 * the token's index, and the following token, and may mutate the list in
 * place (for example, replace or remove the following token). Attached
 * `--name=value` tokens are not visited.
 *
 * Intended for custom preprocessors, which otherwise have to scan tokens
 * manually; `string()` and `boolean()` are built on it.
 */
export const scanExactFlag = (
	args: string[],
	name: string,
	short: string | undefined,
	rewrite: (args: string[], index: number, next: unknown) => void,
) => {
	const long = `--${name}`;
	const alias = short === undefined ? undefined : `-${short}`;
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") break;
		if (token !== long && token !== alias) continue;
		rewrite(args, index, args[index + 1]);
	}
};
