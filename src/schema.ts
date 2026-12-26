import type { ParseArgsOptionsConfig } from "node:util";
import type { FlagSpec, LinkedMismatch, Schema, SchemaConfig } from "./types";

/**
 * Creates a schema from a config, mapping flag names to `pipe()` specs.
 *
 * Every value must be a `pipe()` result, plain option objects are
 * rejected by Typescript (and remain undefined behavior from plain JavaScript).
 *
 * Single-character flag names automatically act as their own short
 * (`--x` accepts `-x`). Short flags can be combined into a group (`-abc`)
 * for boolean/unknown flags, split per character by `parseArgs`. Clusters
 * containing string flags are not supported (they follow `parseArgs`
 * cluster rules). Each short should be used by only one flag per schema
 * (see `alias()`). Additional names for the same value can be declared
 * with `linkedString()`/`linkedBoolean()`.
 *
 * The schema captures the specs as they are at call time. Later mutations
 * to the config objects have no effect.
 *
 * @param config Flag definitions keyed by long flag name (without `--`).
 * @returns A schema for `parse()`. Use `InferOutput` for fully typed results.
 *
 * @example
 * ```ts
 * const config = schema({ port: pipe(string(), fallback("3000")) });
 * ```
 */
export const schema = <C extends SchemaConfig>(config: C & LinkedMismatch<C>): Schema<C> => {
	const options: ParseArgsOptionsConfig = {};
	const _bound: [string, FlagSpec][] = [];
	for (const name in config) {
		const spec = config[name] as FlagSpec;
		const short = spec.short ?? (name.length === 1 ? name : undefined);
		const copy: FlagSpec = { ...spec };
		if (short) copy.short = short;
		if (spec.pre) copy.pre = spec.pre.slice();
		if (spec.post) copy.post = spec.post.slice();
		_bound.push([name, copy]);
		const { pre, post, ...option } = copy;
		options[name] = option as ParseArgsOptionsConfig[string];
	}
	return { options, _bound };
};
