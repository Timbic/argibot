import type { FlagOption } from "~/types";
import { action, type Action } from "./utils";

/**
 * A `fallback()` stage carrying a default value of type `V`.
 */
export type FallbackAction<V = unknown> = Action<"fallback", V>;

/**
 * Supplies a default value used when the flag is absent.
 *
 * The value must match the flag's type (an array when combined with
 * `multiple()`); `pipe()` rejects mismatches. A flag with a fallback is
 * always present in the inferred output.
 *
 * @param value - The default value.
 * @returns An action stage for use inside `pipe()`.
 */
export const fallback = <V extends FlagOption["default"]>(value: V): FallbackAction<V> =>
	action("fallback", { default: value }) as unknown as FallbackAction<V>;
