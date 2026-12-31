import type { Argv, Default, GuardToken, Schema, UnknownHandler } from "./types";
import { obj, protectTokens } from "./utils";

type BrowserParseArgsConfig = {
	args: string[];
	options?: Schema["options"];
};

/**
 * Minimal `node:util` `parseArgs` replacement for non-Node runtimes.
 */
const parseArgs = ({ args, options = {} }: BrowserParseArgsConfig) => {
	const values: Record<string, unknown> = {};
	const positionals: string[] = [];
	const tokens: GuardToken[] = [];
	const longOf = (char: string) => {
		for (const name in options) if (options[name]?.short === char) return name;
	};

	let index = 0;
	const store = (name: string, value: unknown, rawName: string, inlineValue?: boolean) => {
		tokens.push({
			kind: "option",
			name,
			rawName,
			index,
			value: inlineValue === undefined ? undefined : value,
			inlineValue,
		} as GuardToken);
		if (options[name]?.multiple) ((values[name] ??= []) as unknown[]).push(value);
		else values[name] = value;
	};
	let terminated = false;
	for (let i = 0; i < args.length; i++) {
		const token = args[i] as string;
		index = i;
		if (!terminated && token === "--") {
			tokens.push({ kind: "option-terminator", index } as GuardToken);
			terminated = true;
			continue;
		}
		if (terminated || token[0] !== "-" || token === "-") {
			positionals.push(token);
			tokens.push({ kind: "positional", index, value: token } as GuardToken);
			continue;
		}
		if (token[1] === "-") {
			const eq = token.indexOf("=");
			const inline = token.indexOf("=", 3) >= 0;
			const name = token.slice(2, inline ? eq : undefined);
			if (inline) store(name, token.slice(eq + 1), token.slice(0, eq), true);
			else if (name.startsWith("no-")) store(name.slice(3), false, token);
			else if (options[name]?.type === "string" && i + 1 < args.length) store(name, args[++i], token, false);
			else store(name, true, token);
			continue;
		}
		for (let p = 1; p < token.length; p++) {
			const char = token[p] as string;
			const long = longOf(char);
			if (long && options[long]?.type === "string") {
				const inline = p < token.length - 1;
				const hasValue = inline || i + 1 < args.length;
				store(long, inline ? token.slice(p + 1) : hasValue ? args[++i] : true, `-${char}`, hasValue ? inline : undefined);
				break;
			}
			store(long ?? char, true, `-${char}`);
		}
	}

	for (const name in options) if (options[name] && "default" in options[name] && !(name in values)) values[name] = options[name].default;

	return { values, positionals, tokens };
};

/**
 * Identical to `parse()`, but tokenizes with the local `parseArgs` instead of `node:util`'s
 */
export const browserParse = <T = Default>(config?: Schema, args: string[] = [], unknown?: UnknownHandler) => {
	const { options = {}, _bound } = config ?? {};
	const end = args.indexOf("--");
	let input = protectTokens(args.slice(0, end < 0 ? undefined : end), _bound);
	if (_bound) {
		for (const [name, spec] of _bound) if (spec.pre) for (const fn of spec.pre) input = fn(input, name, spec.short) ?? input;
	}

	const parsed = parseArgs({ args: input, options });
	if (unknown) unknown(parsed.tokens as GuardToken[], options);

	const argv = parsed.values as unknown as Argv<T>;
	argv._ = parsed.positionals;
	obj.setPrototypeOf(argv, obj.prototype);
	if (end >= 0) argv._.push(...args.slice(end + 1));

	if (_bound) for (const [name, spec] of _bound) if (spec.post) for (const fn of spec.post) fn(argv, name, spec.short);
	return argv;
};
