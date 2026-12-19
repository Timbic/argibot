import { mapFlag, scanExactFlag } from "~/utils";
import { flagType } from "./utils";

const coerceBoolean = (value: unknown): boolean => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

const protectBoolean = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (typeof next === "string" && !next.startsWith("-")) {
			input[index] = `--${name}=${next}`;
			input.splice(index + 1, 1);
		}
	});

/**
 * Defines a boolean flag.
 *
 * Accepts `--flag`, `--flag=<anything>`, and `--flag <anything>`: the token following the flag is always consumed as its
 * value (unless it starts with `-`), coerced to `false` only when it is `false` case-insensitively, and `true` otherwise. Also
 * accepts the negated `--no-flag` form.
 *
 * @returns A flag type for use as the root of `pipe()`.
 */
export const boolean = () => flagType("boolean", { pre: [protectBoolean], post: [mapFlag(coerceBoolean)] });
