import { parseArgs } from "node:util";
import type { Argv, Default, GuardToken, Schema, SchemaConfig, UnknownHandler } from "./types";
import { schema } from "./schema";
import { obj } from "./utils";

type ParseResult = {
	values: Record<string, unknown>;
	positionals: string[];
	tokens?: readonly GuardToken[];
};

const expandClusters = (args: string[], shorts?: ReadonlyMap<string, string>) => {
	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const token = args[i];
		if (token === "--") {
			out.push(...args.slice(i));
			break;
		}
		if (token[0] === "-" && token[1] === "-") {
			const canonical = shorts && (token.length === 3 || token[3] === "=") ? shorts.get(token[2]) : undefined;
			out.push(canonical === undefined ? token : `--${canonical}${token.slice(3)}`);
		} else if (!token[1] || token[0] !== "-" || token[1] === "=") out.push(token);
		else {
			const eq = token.indexOf("=");
			const end = eq < 0 ? token.length : eq;
			for (let p = 1; p < end; p++)
				out.push(`--${shorts?.get(token[p]) ?? token[p]}${p === end - 1 && eq >= 0 ? token.slice(eq) : ""}`);
		}
	}
	return out;
};

/**
 * Parses arguments against a schema and returns the typed values.
 *
 * The rest is returned under the `_` key. The input array
 * is not mutated. If schema is not provided, short tokens are still
 * normalized to long form, but all other schema processing is skipped
 * and you receive raw `parseArgs` output, which is undefined behavior.
 *
 * @param config - A schema created with `schema()`. Optional. A partial
 *   config is accepted, but one that omits `flags` skips alias
 *   canonicalization and pre/post processing (short tokens are only
 *   normalized to long form) and yields undefined behavior.
 * @param args - The arguments to parse, without the `node`/script path —
 *   typically `process.argv.slice(2)`. Defaults to an empty list.
 * @param unknown - Optional handler called with the parsed tokens and
 *   resolved options after parsing, before post-processing. `guard()` is
 *   the recommended way to report unknown flags.
 * @typeParam T - The output shape. Defaults to a loose record; use
 *   `InferOutput<typeof config>` for fully typed results.
 * @returns The parsed values plus positional arguments under `_`.
 *
 * @example
 * ```ts
 * const argv = parse(config, process.argv.slice(2));
 * ```
 */
export const parse = <T = Default>(config: Partial<Schema> = {}, args: string[] = [], unknown?: UnknownHandler) => {
	const { flags } = config;
	let { options, _shorts: shorts, _bound: bound } = config;
	if (flags && !bound) {
		const derived = schema(flags as unknown as SchemaConfig);
		bound = derived._bound;
		shorts = derived._shorts;
		options ??= derived.options;
	}
	options ??= {};
	let input = expandClusters(args, bound ? (shorts ?? new Map()) : undefined);
	if (bound) {
		for (const [name, spec] of bound) if (spec.pre) for (const fn of spec.pre) input = fn(input, name, spec.short) ?? input;
	}

	const parsed = parseArgs({
		args: input,
		options,
		strict: false,
		allowPositionals: true,
		allowNegative: true,
		tokens: unknown !== undefined,
	}) as unknown as ParseResult;
	if (unknown) unknown(parsed.tokens ?? [], options);

	const argv = parsed.values as unknown as Argv<T>;
	argv._ = parsed.positionals;
	obj.setPrototypeOf(argv, obj.prototype);

	if (bound) for (const [name, spec] of bound) if (spec.post) for (const fn of spec.post) fn(argv, name, spec.short);
	return argv;
};
