import type { UnknownHandler } from "./types";
import { obj } from "./utils";

/**
 * Creates an unknown-flag handler for `parse()`.
 *
 * This is the recommended way to handle unknown flags. Calls
 * `onUnknown` once for each parsed option that is not defined in the
 * schema, with the flag as written (for example `"--derp"` or `"-d"`).
 * Defined flags — including aliases and `--no-` negations — are not
 * reported. Parsing continues regardless of unknown flags.
 *
 * Only reach for a custom `UnknownHandler` when you need full control
 * over token inspection.
 *
 * @param onUnknown - Called with each unknown flag as written.
 * @returns A handler for `parse()`'s `unknown` argument.
 *
 * @example
 * ```ts
 * const onUnknown = guard((flag) => console.warn(`Unknown flag: ${flag}`))
 *
 * parse(schema, args, onUnknown)
 * ```
 */
export const guard =
	(onUnknown: (flag: string) => void): UnknownHandler =>
	(tokens, options) => {
		for (const token of tokens) {
			if (token.kind === "option" && !obj.hasOwn(options, token.name)) onUnknown(token.rawName);
		}
	};
