import { flagType, type FlagTypeOf } from "./utils";

/**
 * Defines a string-valued flag.
 *
 * Accepts `--flag <string>` or `--flag=<string>`.
 *
 * Doesn't accept a following argument starting with `-` as the value: `--flag -42`
 * leaves the flag empty (`{ flag: "" }`) and parses `-42` as
 * its own flags. Instead use `--flag=-42` to get `{ flag: "-42" }`.
 *
 *
 * @returns A flag type for use as the root of `pipe()`.
 */
export const string = (): FlagTypeOf<"string"> => flagType("string");
