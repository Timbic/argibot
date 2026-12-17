import type { ParseArgsOptionsConfig } from "node:util";
import type { FlagSpec, Schema, SchemaConfig } from "./types";

const effectiveShort = (name: string, spec: FlagSpec): string | undefined => spec.short ?? (name.length === 1 ? name : undefined);

/**
 * Creates a schema from a config mapping flag names to specs. Each
 * value should be a `pipe()` spec.
 *
 * Plain option objects (`{ type, short?, multiple?, default? }`) are
 * accepted but result to undefined behavior. Avoid them or use on your risk.
 *
 * Single-character flag names automatically act as their own short
 * (`--x` accepts `-x`), and short flags can be combined into a group (`-abc`),
 * treated per POSIX convention: each character is its own flag and the last
 * one may take a value (`-abc val` or `-abc=val`). Each short should be used
 * by only one flag per schema (see `alias()`).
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
	const bound: [string, string | undefined, FlagSpec][] = [];
	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = effectiveShort(name, spec);
		const copy: FlagSpec = { ...spec };
		if (short !== undefined) copy.short = short;
		if (spec.pre) copy.pre = [...spec.pre];
		if (spec.post) copy.post = [...spec.post];
		flags[name] = copy;
		if (short !== undefined && !shorts.has(short)) shorts.set(short, name);
		bound.push([name, short, copy]);
		const { pre, post, ...option } = copy;
		options[name] = option as ParseArgsOptionsConfig[string];
	}
	return { options, flags, _shorts: shorts, _bound: bound };
};
