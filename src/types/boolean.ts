import type { BooleanFlagType, Internal } from "~/types";
import { mapFlag, scanExactFlag } from "~/utils";

const coerceBoolean = (value: unknown): boolean => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

const protectBoolean = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === "true" || next === "false") {
			input[index] = `--${name}=${next}`;
			input.splice(index + 1, 1);
		}
	});

export const boolean = (): BooleanFlagType =>
	({
		type: "boolean",
		apply: (spec) => {
			spec.type = "boolean";
			(spec.pre ??= []).push(protectBoolean);
			(spec.post ??= []).push(mapFlag(coerceBoolean));
		},
	}) as Internal<BooleanFlagType>;
