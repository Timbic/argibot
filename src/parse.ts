import { parseArgs } from "node:util";
import type { Argv, Default, GuardToken, Schema, UnknownHandler } from "./types";
import { obj } from "./utils";

type ParseResult = {
	values: Record<string, unknown>;
	positionals: string[];
	tokens?: readonly GuardToken[];
};

const protectTokens = (args: string[], bound?: Schema["_bound"]) => {
	for (let i = 0; i < args.length; i++) {
		const token = args[i];
		if (token[0] !== "-") continue;
		const long = token[1] === "-";
		if (long ? token.includes("=") : token[2] !== "=" && token.length !== 2) continue;
		const key = long ? token.slice(2) : token[1];
		const entry = bound?.find(([name, spec]) => (long ? name === key : spec.short === key));
		if (!entry) {
			if (!long && token[2] === "=") args[i] = `-${token}`;
			continue;
		}
		if (!long && token[2] === "=") args.splice(i, 1, token.slice(0, 2), token.slice(3));
		const [name, spec] = entry;
		const next = args[i + 1];
		const str = typeof next === "string";
		if (spec.type === "string" && (next === undefined || (str && next.startsWith("-")))) args[i] = `--${name}=`;
		else if (spec.type === "boolean" && str && !next.startsWith("-")) {
			args[i] = `--${name}=${next}`;
			args.splice(i + 1, 1);
		}
	}
	return args;
};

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
