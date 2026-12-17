import { mapFlag, scanExactFlag } from "~/utils";
import { flagType } from "./utils";

const coerceBoolean = (value: unknown): boolean => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

const protectBoolean = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === "true" || next === "false") {
			input[index] = `--${name}=${next}`;
			input.splice(index + 1, 1);
		}
	});

/**
 * Defines a boolean flag.
 *
 * Accepts `--flag`, `--flag=true|false`, `--flag true|false`, and the
 * negated `--no-flag` form.
 *
 * @returns A flag type for use as the root of `pipe()`.
 */
export const boolean = () => flagType("boolean", { pre: [protectBoolean], post: [mapFlag(coerceBoolean)] });
