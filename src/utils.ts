import type { Argv, Schema, StageInput } from "./types";

export const obj = Object;

export const isArr = Array.isArray;

export const protectTokens = (args: string[], bound?: Schema["_bound"]) => {
	for (let i = 0; i < args.length; i++) {
		const token = args[i];
		if (token[0] !== "-") continue;
		const long = token[1] === "-";
		if (long ? token.includes("=") : token[2] !== "=" && token.length !== 2) continue;
		const key = long ? token.slice(2) : token[1];
		const entry = bound?.find(([name, spec]) => (long ? name === key : spec.short === key));
		if (!entry) {
			if (!long && token[2] === "=") args[i] = `-${token}`;
			continue;
		}
		if (!long && token[2] === "=") args.splice(i, 1, token.slice(0, 2), token.slice(3));
		const [name, spec] = entry;
		const next = args[i + 1];
		const str = typeof next === "string";
		if (spec.type === "string" && (next === undefined || (str && next.startsWith("-")))) args[i] = `--${name}=`;
		else if (spec.type === "boolean" && str && !next.startsWith("-")) {
			args[i] = `--${name}=${next}`;
			args.splice(i + 1, 1);
		}
	}
	return args;
};

export const makeStage = (_kind: string, stage: StageInput) => (typeof stage === "function" ? { post: [stage] } : stage);

export const mapFlag = (fn: (value: unknown) => unknown) => (argv: Argv, name: string) => {
	const value = argv[name];
	if (isArr(value)) for (let index = 0; index < value.length; index++) value[index] = fn(value[index]);
	else if (value !== undefined) argv[name] = fn(value);
};
