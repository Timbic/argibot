import type { BrandedStage, FlagType, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

/**
 * A flag type with the given underlying `parseArgs` type.
 *
 * `T` determines how values are collected at parse time and the inferred
 * output type of `pipe()` results.
 */
export type FlagTypeOf<T extends FlagType["type"] = FlagType["type"]> = {
	readonly type: T;
} & WithKind<"flag", T, unknown>;

/**
 * Creates a custom flag type for use as the root of `pipe()`.
 *
 * The `stage` argument customizes processing around parsing: pass a
 * post-processor directly, or a descriptor with `pre` processors (run
 * before parsing, may rewrite the argument list), `post` processors (run
 * after parsing), and option fields such as `short`, `multiple`, and
 * `default`.
 *
 * @param type - The underlying `parseArgs` type, `"string"` or `"boolean"`.
 * @param stage - Optional processing and option descriptor.
 * @returns A flag type carrying the given underlying type.
 *
 * @example
 * ```ts
 * const upper = () =>
 * 	flagType("string", {
 * 		post: (argv, name) => {
 * 			argv[name] = String(argv[name]).toUpperCase();
 * 		},
 * 	});
 * ```
 */
export const flagType = <T extends FlagType["type"], const D extends StageInput = StageInput>(
	type: T,
	stage?: D,
): { readonly type: T } & BrandedStage<"flag", T, unknown, D> =>
	({ type, ...(stage ? makeStage(type, stage) : {}) }) as unknown as { readonly type: T } & BrandedStage<"flag", T, unknown, D>;
