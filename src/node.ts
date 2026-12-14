/* eslint-disable @typescript-eslint/no-explicit-any */
import { type ParseArgsOptionsConfig, parseArgs } from "node:util";

type MriOptions = {
	string?: string | string[];
	boolean?: string | string[];
	default?: Record<string, unknown>;
	alias?: Record<string, string | string[]>;
	unknown?: (flag: string) => unknown;
};

const list = (value: unknown): any[] => (value == null ? [] : Array.isArray(value) ? value : [value]);
const names = (value: unknown) => list(value).map(String);
const toNum = (value: unknown) => {
	if (typeof value !== "string" || value === "") return value;
	const n = +value;
	return n * 0 === 0 ? n : value;
};
const optName = (arg: unknown) => {
	if (typeof arg !== "string" || !arg.startsWith("-") || arg === "-") return;
	const left = arg.split("=", 1)[0]!;
	return left.startsWith("--") ? left.slice(2) : left.slice(-1);
};
const group = (name: string, alias: MriOptions["alias"]) => {
	if (!alias) return [name];
	const out = [name];
	for (let i = 0; i < out.length; i++)
		for (const key in alias) {
			const members = [key, ...names((alias as any)[key])];
			if (members.includes(out[i]!)) for (const m of members) if (!out.includes(m)) out.push(m);
		}
	return out;
};
const expand = (set: Set<string>, alias: MriOptions["alias"]) => {
	if (alias) for (const n of [...set]) for (const m of group(n, alias)) set.add(m);
	return set;
};
const canon = (name: string, alias: MriOptions["alias"]) => (alias ? group(name, alias).sort()[0]! : name);

const argi = (args: string[] = [], options: MriOptions = {}) => {
	const inferred: string[] = [];
	const known = expand(
		new Set([...names(options.string), ...names(options.boolean), ...Object.keys(options.default ?? {})]),
		options.alias,
	);
	const explicitStrings = expand(
		new Set([...names(options.string), ...Object.keys(options.default ?? {}).filter((n) => typeof options.default![n] !== "boolean")]),
		options.alias,
	);

	if (options.unknown)
		for (const arg of args) {
			if (typeof arg !== "string" || !arg.startsWith("-") || arg === "-") continue;
			if (arg === "--") break;
			if (arg.startsWith("--")) {
				const name = arg.slice(2).split("=", 1)[0]!,
					check = name.startsWith("no-") ? name.slice(3) : name;
				if (check && !known.has(check))
					options.unknown(arg.includes("=") ? "--" + name : arg.startsWith("--no-") ? "--" + name : arg);
			} else for (const c of arg.slice(1).split("=", 1)[0]!) if (!known.has(c)) options.unknown("-" + c);
		}

	const repeated = new Set<string>(),
		seen = new Set<string>();
	for (let i = 0; i < args.length; i++) {
		const arg = args[i] as any;
		if (arg === "--") break;
		const name = optName(arg);
		if (!name) continue;
		const c = canon(name, options.alias);
		if (seen.has(c)) for (const m of group(c, options.alias)) repeated.add(m);
		seen.add(c);
		if (known.has(name)) continue;
		if (typeof arg === "string" && arg.includes("=")) {
			inferred.push(name);
			continue;
		}
		const next = args[i + 1];
		if (next != null && next !== "--" && !(typeof next === "string" && next.startsWith("-"))) inferred.push(name);
	}

	const merged: MriOptions = { ...options, string: [...names(options.string), ...inferred] };
	const mergedKnown = expand(new Set([...names(merged.string), ...names(merged.boolean)]), options.alias);
	const extraBools = [...repeated].filter((n) => !mergedKnown.has(n));
	if (extraBools.length) merged.boolean = [...names(merged.boolean), ...extraBools];

	const parseOptions: ParseArgsOptionsConfig = {};
	for (const type of ["string", "boolean"] as const)
		for (const name of names(merged[type])) {
			const g = group(name, options.alias),
				multi = g.some((m) => repeated.has(m));
			for (const m of g) (parseOptions as any)[m] = { type, ...(multi ? { multiple: true } : {}) };
		}
	for (const name in options.default) {
		const g = group(name, options.alias),
			type = typeof options.default[name] === "boolean" ? "boolean" : "string",
			multi = g.some((m) => repeated.has(m));
		for (const m of g) (parseOptions as any)[m] ??= { type, ...(multi ? { multiple: true } : {}) };
	}
	const stringNames = expand(new Set(names(merged.string)), options.alias);
	const booleanNames = expand(new Set(names(merged.boolean)), options.alias);
	for (const name in options.default)
		expand((typeof options.default[name] === "boolean" ? booleanNames : stringNames).add(name), options.alias);
	const pre: unknown[] = [];
	for (let i = 0; i < args.length; i++) {
		const arg = args[i] as any;
		if (typeof arg !== "string") {
			pre.push(arg);
			continue;
		}
		if (arg === "--") {
			pre.push(arg, ...args.slice(i + 1));
			break;
		}
		if (arg.startsWith("-") && !arg.startsWith("--") && arg !== "-" && !arg.includes("=") && arg.length > 2) {
			const cluster = arg.slice(1);
			for (let j = 0; j < cluster.length; j++) {
				const name = cluster[j]!,
					next = args[i + 1];
				if (booleanNames.has(name) && j === cluster.length - 1) {
					if (next === "true" || next === "false") {
						pre.push(next === "false" ? "--no-" + name : "-" + name);
						i++;
						break;
					}
					if (next != null && !(typeof next === "string" && next.startsWith("-"))) {
						pre.push("-" + name);
						i++;
						pre.push(toNum(next));
						break;
					}
				}
				pre.push("-" + name);
				if (stringNames.has(name) && j < cluster.length - 1) pre.push("");
			}
			const last = cluster[cluster.length - 1]!,
				next = args[i + 1];
			if (stringNames.has(last) && (next == null || (typeof next === "string" && (next === "--" || next.startsWith("-")))))
				pre.push("");
			continue;
		}
		const name = optName(arg);
		if (name && !arg.includes("=") && booleanNames.has(name)) {
			const next = args[i + 1];
			if (next === "true" || next === "false") {
				pre.push(next === "false" ? "--no-" + name : arg);
				i++;
				continue;
			}
			if (next != null && !(typeof next === "string" && next.startsWith("-"))) {
				pre.push(arg);
				i++;
				pre.push(toNum(next));
				continue;
			}
		}
		pre.push(arg);
		const next = args[i + 1];
		if (
			!arg.includes("=") &&
			name &&
			stringNames.has(name) &&
			(next == null || (typeof next === "string" && (next === "--" || next.startsWith("-"))))
		)
			pre.push("");
	}
	const data = parseArgs({
		args: pre as any,
		options: parseOptions,
		strict: false,
		allowPositionals: true,
		allowNegative: true,
		tokens: true,
	});
	const argv: any = { _: data.positionals.slice(), ...data.values };
	const valuesByName = new Map<string, unknown[]>();

	for (const token of data.tokens) {
		if (token.kind !== "option") continue;
		const c = canon(token.name, options.alias),
			neg = token.rawName.startsWith("--no-");
		let value: unknown = neg ? false : (token.value ?? true);
		const option = (parseOptions as any)[c] ?? (parseOptions as any)[token.name];
		if (!neg && option?.type === "boolean")
			value =
				value === "false"
					? false
					: value === "true"
						? true
						: typeof value === "string"
							? toNum(value) === 0
								? false
								: Boolean(value)
							: value;
		else if (!neg && !explicitStrings.has(c) && !explicitStrings.has(token.name) && typeof value === "string") value = toNum(value);
		const values = neg ? [] : (valuesByName.get(c) ?? []);
		values.push(value);
		valuesByName.set(c, values);
	}

	for (const [name, values] of valuesByName) argv[name] = (parseOptions as any)[name]?.multiple ? values : values[values.length - 1];
	for (const name of Object.keys(argv)) {
		if (name === "_") continue;
		const source = argv[canon(name, options.alias)] !== undefined ? canon(name, options.alias) : name;
		for (const m of group(name, options.alias)) argv[m] = argv[source];
	}
	for (const key in options.default) {
		const g = group(key, options.alias),
			source = g.find((name) => argv[name] !== undefined) ?? key;
		if (argv[source] === undefined) argv[source] = options.default[key];
		for (const name of g) if (argv[name] === undefined) argv[name] = argv[source];
	}
	return argv;
};

export default argi;
