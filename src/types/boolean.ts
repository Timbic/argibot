import { mapFlag } from "~/utils";
import { flagType, type FlagTypeOf } from "./utils";

const coerceBoolean = (value: unknown) => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

/**
 * Defines a boolean flag.
 *
 * Accepts `--flag`, `--flag=<anything>`, and `--flag <anything>`
 *
 * The token following the flag is always consumed as its value (unless it starts with `-`).
 * Coerced to `false` only when it is `false` case-insensitively, and `true` otherwise.
 * Also accepts the negated `--no-flag` form.
 *
 * @returns A flag type for use as the root of `pipe()`.
 */
export const boolean = (): FlagTypeOf<"boolean"> => flagType("boolean", { post: [mapFlag(coerceBoolean)] });
