import { scanExactFlag } from "~/utils";
import { flagType } from "./utils";

const protectString = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === undefined || (typeof next === "string" && next.startsWith("-"))) input[index] = `--${name}=`;
	});

/**
 * Defines a string-valued flag.
 *
 * Accepts `--flag <string>` or `--flag=<string>`.
 *
 * Doesn't accept a following argument starting with `-` as the value:
 * `--flag -42` leaves the flag empty (`{ flag: "" }`) and parses `-42` as
 * its own option, while `--flag=-42` yields `{ flag: "-42" }`. Likewise, a
 * missing value (`--flag` alone or before another option) yields
 * `{ flag: "" }`.
 *
 * @returns A flag type for use as the root of `pipe()`.
 */
export const string = () => flagType("string", { pre: [protectString] });
