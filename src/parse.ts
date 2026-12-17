import { parseArgs } from "node:util";
import type { Argv, Default, GuardToken, Schema, UnknownHandler } from "./types";
import { schema } from "./schema";
import { obj } from "./utils";

type ParseResult = {
	values: Record<string, unknown>;
	positionals: string[];
	tokens?: readonly GuardToken[];
};

const expandClusters = (args: string[], shorts: ReadonlyMap<string, string>): string[] => {
	let out: string[] | undefined;
	for (let i = 0; i < args.length; i++) {
		const token = args[i];
		if (token === "--") {
			out?.push(...args.slice(i));
			break;
		}
		if (token.length <= 2 || token[0] !== "-" || token[1] === "-") {
			const canonical = token.length === 2 && token[0] === "-" ? shorts.get(token[1]) : undefined;
			if (canonical === undefined) out?.push(token);
			else {
				out ??= args.slice(0, i);
				out.push(`--${canonical}`);
			}
			continue;
		}
		const eq = token.indexOf("=");
		if (eq === 1) {
			out?.push(token);
			continue;
		}
		const end = eq < 0 ? token.length : eq;
		out ??= args.slice(0, i);
		for (let p = 1; p < end; p++) {
			const canonical = shorts.get(token[p]);
			if (p === end - 1 && eq >= 0)
				out.push(canonical === undefined ? `-${token[p]}${token.slice(eq)}` : `--${canonical}${token.slice(eq)}`);
			else out.push(canonical === undefined ? `-${token[p]}` : `--${canonical}`);
		}
	}
	return out ?? args;
};

/**
 * Parses arguments against a schema and returns the typed values.
 *
 * The rest is returned under the `_` key. The input array
 * is not mutated. If schema is not provided, all the work is skipped
 * and you recieve raw `parseArgs` output, which is undefined behavior.
 *
 * @param config - A schema created with `schema()`. Optional, and may be
 *   partial (for example, options/flags supplied manually).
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
export const parse = <T = Default>(config: Partial<Schema> = {}, args: string[] = [], unknown?: UnknownHandler): Argv<T> => {
	const { flags } = config;
	let { options, _shorts: shorts, _bound: bound } = config;
	if (flags && !bound) {
		const derived = schema(flags);
		bound = derived._bound;
		shorts = derived._shorts;
		options ??= derived.options;
	}
	options ??= {};
	let input = [...args];
	if (bound) {
		input = expandClusters(input, shorts ?? new Map());
		for (const [name, short, spec] of bound) if (spec.pre) for (const fn of spec.pre) input = fn(input, name, short) ?? input;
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

	if (bound) for (const [name, short, spec] of bound) if (spec.post) for (const fn of spec.post) fn(argv, name, short);
	return argv;
};
