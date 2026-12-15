import type { Internal, StringFlagType } from "~/types";
import { scanExactFlag } from "~/utils";

const protectString = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === undefined || (typeof next === "string" && next.startsWith("-"))) input[index] = `--${name}=`;
	});

export const string = (): StringFlagType =>
	({
		type: "string",
		apply: (spec) => {
			spec.type = "string";
			(spec.pre ??= []).push(protectString);
		},
	}) as Internal<StringFlagType>;
