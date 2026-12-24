import type { Argv, StageInput } from "./types";

export const obj = Object;

export const makeStage = (_kind: string, stage: StageInput) => (typeof stage === "function" ? { post: [stage] } : stage);

export const mapFlag = (fn: (value: unknown) => unknown) => (argv: Argv, name: string) => {
	const value = argv[name];
	if (Array.isArray(value)) for (let index = 0; index < value.length; index++) value[index] = fn(value[index]);
	else if (value !== undefined) argv[name] = fn(value);
};
