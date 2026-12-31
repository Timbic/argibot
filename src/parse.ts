import type { Argv, Default, GuardToken, Schema, UnknownHandler } from "./types";
import { obj, protectTokens } from "./utils";

type ParseResult = {
	values: Record<string, unknown>;
	positionals: string[];
	tokens?: readonly GuardToken[];
};

let parseArgs: (typeof import("node:util"))["parseArgs"] | undefined;

/**
 * Parses arguments against a schema and returns the typed values.
 *
 * The rest is returned under the `_` key. The input array
 * is not mutated. If schema is not provided, only single-char `-c=value`
 * tokens are rewritten to `--c=value`. All other schema processing is
 * skipped and the result is undefined behavior.
 *
 * @param config A schema created with `schema()`. Hand-made partial configs are not accepted.
 * @param args The arguments to parse, typically `process.argv.slice(2)`.
 * @param unknown Optional handler, `guard()` is the recommended way to report unknown flags.
 * @returns The parsed values plus positional arguments under `_`.
 *
 * @example
 * ```ts
 * const args = parse(schema, process.argv.slice(2));
 * ```
 */
export const parse = <T = Default>(config?: Schema, args: string[] = [], unknown?: UnknownHandler) => {
	parseArgs ??= globalThis.process?.getBuiltinModule?.("node:util")?.parseArgs;
	if (!parseArgs) throw new Error("parse() requires Node.js; use browserParse() instead");
	const { options = {}, _bound } = config ?? {};
	const end = args.indexOf("--");
	let input = protectTokens(args.slice(0, end < 0 ? undefined : end), _bound);
	if (_bound) {
		for (const [name, spec] of _bound) if (spec.pre) for (const fn of spec.pre) input = fn(input, name, spec.short) ?? input;
	}

	const parsed = parseArgs({
		args: input,
		options,
		strict: false,
		allowPositionals: true,
		allowNegative: true,
		tokens: !!unknown,
	}) as unknown as ParseResult;
	if (unknown) unknown(parsed.tokens as GuardToken[], options);

	const argv = parsed.values as unknown as Argv<T>;
	argv._ = parsed.positionals;
	obj.setPrototypeOf(argv, obj.prototype);
	if (end >= 0) argv._.push(...args.slice(end + 1));

	if (_bound) for (const [name, spec] of _bound) if (spec.post) for (const fn of spec.post) fn(argv, name, spec.short);
	return argv;
};
