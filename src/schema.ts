import type { ParseArgsOptionsConfig } from "node:util";
import type { FlagSpec, Schema, SchemaConfig } from "./types";

/**
 * Creates a schema from a config mapping flag names to `pipe()` specs.
 * Every value must be a `pipe()` result; plain option objects
 * (`{ type, short?, multiple?, default? }`) are rejected at compile time
 * (and remain undefined behavior from plain JavaScript).
 *
 * Single-character flag names automatically act as their own short
 * (`--x` accepts `-x`), and short flags can be combined into a group (`-abc`),
 * treated per POSIX convention: each character is its own flag and only the
 * last one may take a value — a following token only when declared `string`
 * or `boolean` (`-abc val`), while `=value` always attaches (`-abc=val`).
 * Each short should be used by only one flag per schema (see `alias()`).
 *
 * The schema captures the specs as they are at call time; later mutations
 * to the config objects have no effect.
 *
 * @param config - Flag definitions keyed by long flag name (without `--`).
 * @returns A schema for `parse()`; use `InferOutput<typeof schema>` for
 *   fully typed results.
 *
 * @example
 * ```ts
 * const config = schema({ port: pipe(string(), fallback("3000")) });
 * ```
 */
export const schema = <C extends SchemaConfig>(config: C): Schema<C> => {
	const flags: Record<string, FlagSpec> = {};
	const options: ParseArgsOptionsConfig = {};
	const shorts = new Map<string, string>();
	const bound: [string, FlagSpec][] = [];
	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = spec.short ?? (name.length === 1 ? name : undefined);
		const copy: FlagSpec = { ...spec };
		if (short) {
			copy.short = short;
			if (!shorts.has(short)) shorts.set(short, name);
		}
		if (spec.pre) copy.pre = spec.pre.slice();
		if (spec.post) copy.post = spec.post.slice();
		flags[name] = copy;
		bound.push([name, copy]);
		const { pre, post, ...option } = copy;
		options[name] = option as ParseArgsOptionsConfig[string];
	}
	return { options, flags, _shorts: shorts, _bound: bound };
};
