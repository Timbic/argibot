type Dict<T> = Record<string, T>;
type Arrayable<T> = T | T[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Default = Dict<any>;

export interface Options {
	boolean?: Arrayable<string>;
	string?: Arrayable<string>;
	alias?: Dict<Arrayable<string>>;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	default?: Dict<any>;
	unknown?(flag: string): void;
}

export type Argv<T = Default> = T & {
	_: string[];
};

const toArr = (value: unknown) => (value == null ? [] : Array.isArray(value) ? value : [value]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toVal = (out: Argv, key: string, val: any, opts: Required<Options>) => {
	const old = out[key];

	const isString = opts.string.includes(key);
	const isBoolean = opts.boolean.includes(key);

	let nxt: unknown;

	if (isString) {
		nxt = val == null || val === true ? "" : String(val);
	} else if (typeof val === "boolean") {
		nxt = val;
	} else if (isBoolean) {
		if (val === "false") {
			nxt = false;
		} else if (val === "true") {
			nxt = true;
		} else {
			const num = +val;
			out._.push(num * 0 === 0 ? num : val);
			nxt = Boolean(val);
		}
	} else {
		const num = +val;
		nxt = num * 0 === 0 ? num : val;
	}

	out[key] = old == null ? nxt : Array.isArray(old) ? old.concat(nxt) : [old, nxt];
};

const argi = <T = Default>(args?: string[], opts?: Options): Argv<T> => {
	args ||= [];
	opts ||= {};

	const hasAliases = opts.alias !== void 0;
	const hasUnknownHandler = opts.unknown !== void 0;
	const hasDefaults = opts.default !== void 0;

	opts.alias ||= {};
	const booleanFlags = (opts.boolean = toArr(opts.boolean) as string[]);
	const stringFlags = (opts.string = toArr(opts.string) as string[]);
	const out: Argv = { _: [] };
	const totalArgs = args.length;

	// Make aliases symmetric: every name points to every other name.
	// { f: "foo" } -> { f: ["foo"], foo: ["f"] }
	if (hasAliases) {
		for (const canonicalName in opts.alias) {
			const aliasNames = (opts.alias[canonicalName] = toArr(opts.alias[canonicalName]) as string[]);
			for (let index = 0; index < aliasNames.length; index++) {
				const peerNames = [...aliasNames, canonicalName];
				peerNames.splice(index, 1);
				opts.alias[aliasNames[index]] = peerNames;
			}
		}
	}

	// Aliases inherit the boolean/string classification.
	// Snapshot the list so aliases added here are not processed again.
	for (const flagName of [...booleanFlags].reverse()) {
		const aliasNames = (opts.alias[flagName] || []) as string[];
		for (const aliasName of [...aliasNames].reverse()) {
			booleanFlags.push(aliasName);
		}
	}

	for (const flagName of [...stringFlags].reverse()) {
		const aliasNames = (opts.alias[flagName] || []) as string[];
		for (const aliasName of [...aliasNames].reverse()) {
			stringFlags.push(aliasName);
		}
	}

	// A default value implies the flag's type: boolean/string defaults
	// mark the flag and all of its aliases as boolean/string.
	if (hasDefaults) {
		for (const key in opts.default) {
			const typeName = typeof opts.default[key];
			const aliasNames = (opts.alias[key] ||= []) as string[];

			// Only `boolean` and `string` exist among the typeof results.
			const typedFlags = (opts as unknown as Record<string, string[] | undefined>)[typeName];
			if (typedFlags !== void 0) {
				typedFlags.push(key, ...aliasNames);
			}
		}
	}

	// Strict mode only recognizes flags known through aliases/defaults.
	const knownFlags = hasUnknownHandler ? Object.keys(opts.alias) : [];

	for (let argIndex = 0; argIndex < totalArgs; argIndex++) {
		const arg = args[argIndex];

		// "--" ends option parsing: the rest are positional arguments.
		if (arg === "--") {
			out._ = out._.concat(args.slice(argIndex + 1));
			break;
		}

		// Count leading dashes.
		let dashCount = 0;
		while (arg[dashCount] === "-") {
			dashCount++;
		}

		// No dashes: a positional argument.
		if (dashCount === 0) {
			out._.push(arg);
			continue;
		}

		// "--no-foo" (or "-no-foo"): explicitly set a boolean flag to false.
		if (arg.startsWith("no-", dashCount)) {
			const flagName = arg.slice(dashCount + 3);
			if (hasUnknownHandler && !knownFlags.includes(flagName)) {
				opts.unknown!(arg);
				return out as unknown as Argv<T>;
			}
			out[flagName] = false;
			continue;
		}

		// Find the first "=" after the leading dashes.
		const foundEqualsIndex = arg.indexOf("=", dashCount + 1);
		const equalsIndex = foundEqualsIndex === -1 ? arg.length : foundEqualsIndex;
		const rawName = arg.slice(dashCount, equalsIndex);

		// Resolve the value:
		//   --key=value  -> "value"
		//   --key        -> true (when at the end or followed by another flag)
		//   --key value  -> "value" (consumes the next token)
		const inlineValue = arg.slice(equalsIndex + 1);
		let value: string | boolean;
		if (inlineValue) {
			value = inlineValue;
		} else if (argIndex + 1 === totalArgs) {
			value = true;
		} else if (String(args[argIndex + 1]).startsWith("-")) {
			value = true;
		} else {
			value = args[++argIndex];
		}

		// Long flags ("--foo") are a single flag; short flags ("-abc") are
		// a cluster of one-character flags. `split("")` preserves the
		// original per-code-unit behavior of the short-flag loop.
		const flagNames = dashCount === 2 ? [rawName] : rawName.split("");

		for (const [nameIndex, flagName] of flagNames.entries()) {
			if (hasUnknownHandler && !knownFlags.includes(flagName)) {
				opts.unknown!("-".repeat(dashCount) + flagName);
				return out as unknown as Argv<T>;
			}

			// In a short cluster every flag except the last is `true`;
			// only the last one gets the resolved value.
			const isLastInCluster = nameIndex === flagNames.length - 1;
			toVal(out, flagName, isLastInCluster ? value : true, opts as Required<Options>);
		}
	}

	// Fill in defaults for flags that were not provided.
	if (hasDefaults) {
		for (const key in opts.default) {
			if (out[key] === void 0) {
				out[key] = opts.default[key];
			}
		}
	}

	// Copy each value to all of its aliases (and consume the alias lists,
	// matching the original behavior).
	if (hasAliases) {
		for (const key in out) {
			const aliasNames = (opts.alias[key] || []) as string[];
			while (aliasNames.length > 0) {
				const aliasName = aliasNames.shift()!;
				out[aliasName] = out[key];
			}
		}
	}

	return out as unknown as Argv<T>;
};

console.log(argi);

export default argi;
