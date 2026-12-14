import { expect, test } from "vitest";
import { alias, boolean, fallback, guard, multiple, number, parse, pipe, schema, string } from "../src/argi.ts";

test("builds a parseArgs option spec", () => {
	const spec = pipe(string(), alias("f"));

	expect(spec).toEqual({
		type: "string",
		pre: [expect.any(Function)],
		short: "f",
		post: [expect.any(Function)],
	});
	expect(Object.keys(spec)).toEqual(["type", "pre", "short", "post"]);
});

test("a boolean type registers its own pre and post processors", () => {
	expect(pipe(boolean())).toEqual({
		type: "boolean",
		pre: [expect.any(Function)],
		post: [expect.any(Function)],
	});
});

test("actions compose regardless of order", () => {
	const spec = pipe(boolean(), multiple(), alias("v"), fallback([true]));

	expect(spec).toEqual({
		type: "boolean",
		pre: [expect.any(Function)],
		multiple: true,
		short: "v",
		default: [true],
		post: [expect.any(Function), expect.any(Function)],
	});
	expect(Object.keys(spec)).toContain("post");
});

test("requires the flag type first", () => {
	const invalidFirst = () => {
		// @ts-expect-error alias() is an action, not a flag type
		return pipe(alias("f"), string());
	};
	const invalidSecond = () => {
		// @ts-expect-error boolean() is a flag type, not an action
		return pipe(string(), boolean());
	};

	expect([invalidFirst, invalidSecond]).toHaveLength(2);
});

test("requires alias to be a single character", () => {
	const wide: string = "f";
	const invalidEmpty = () => {
		// @ts-expect-error alias requires exactly one character
		return alias("");
	};
	const invalidLong = () => {
		// @ts-expect-error alias requires exactly one character
		return alias("ab");
	};
	const invalidWide = () => {
		// @ts-expect-error a plain string cannot be proven single-character
		return alias(wide);
	};

	expect([invalidEmpty, invalidLong, invalidWide]).toHaveLength(3);
	expect(alias("f")).toBeTypeOf("object");
	expect(alias("é")).toBeTypeOf("object");
});

test("schema exposes options and processors", () => {
	const normalized = schema({ foo: pipe(string(), alias("f")) });

	expect(Object.keys(normalized)).toEqual(["options", "_pre", "_post"]);
	expect(normalized.options.foo).toEqual({ type: "string", short: "f" });
	expect(normalized.options.foo).not.toHaveProperty("post");
	expect(normalized._pre).toHaveLength(1);
	expect(normalized._post).toHaveLength(1);
});

test("hoists per-flag pre processors and binds the flag name", () => {
	const flag = Object.assign(pipe(string()), {
		pre: [(args: string[], name: string) => [`--${name}`, ...args]],
	});
	const normalized = schema({ foo: flag });

	expect(parse(normalized, ["bob"])).toEqual({ _: [], foo: "bob" });
});

test("runs pre and post processors in order", () => {
	const flag = Object.assign(pipe(string()), {
		pre: [(args: string[], name: string) => [`--${name}`, ...args]],
		post: [
			(argv: Record<string, unknown>, name: string) => {
				argv.extra = true;
				argv[`${name}Value`] = argv[name];
			},
		],
	});
	const normalized = schema({ name: flag });

	expect(parse(normalized, ["bob"])).toEqual({ _: [], name: "bob", extra: true, nameValue: "bob" });
});

test("postprocesses aliases", () => {
	const argv = parse(
		schema({
			foo: pipe(string(), alias("f")),
			verbose: pipe(boolean(), alias("v")),
		}),
		["-f", "bar", "--verbose", "rest"],
	);

	expect(argv).toEqual({ _: ["rest"], foo: "bar", f: "bar", verbose: true, v: true });
});

test("parse accepts the output of schema", () => {
	const argv = parse(schema({ foo: pipe(string(), alias("f")) }), ["-f", "42"]);

	expect(argv).toEqual({ _: [], foo: "42", f: "42" });
});

test("keeps unknown flags instead of throwing", () => {
	const argv = parse(schema({}), ["--wat", "-z", "rest"]);

	expect(argv).toEqual({ _: ["rest"], wat: true, z: true });
});

test("parses without a config", () => {
	expect(parse()).toEqual({ _: [] });
	expect(parse(undefined, ["--foo=bar", "rest"])).toEqual({ _: ["rest"], foo: "bar" });
});

test("returns a normal object with positionals under _", () => {
	const argv = parse(schema({ foo: pipe(string()) }), ["42"]);

	expect(Object.getPrototypeOf(argv)).toBe(Object.prototype);
	expect(argv._).toEqual(["42"]);
});

test("collects repeated values", () => {
	const argv = parse(schema({ n: pipe(string(), multiple()) }), ["-n", "1", "-n", "2.5"]);

	expect(argv).toEqual({ _: [], n: ["1", "2.5"] });
});

test("applies defaults", () => {
	const argv = parse(schema({ port: pipe(string(), fallback("3000")) }), []);

	expect(argv).toEqual({ _: [], port: "3000" });
});

test("supports --no- for booleans", () => {
	const argv = parse(schema({ foo: pipe(boolean()) }), ["--no-foo"]);

	expect(argv).toEqual({ _: [], foo: false });
});

test("type stages carry a hidden apply", () => {
	const apply = (stage: unknown) => (stage as { apply: unknown }).apply;

	expect(typeof apply(string())).toBe("function");
	expect(typeof apply(boolean())).toBe("function");
});

test("coerces boolean =value forms", () => {
	const argv = parse(
		schema({
			a: pipe(boolean()),
			b: pipe(boolean()),
			c: pipe(boolean()),
			d: pipe(boolean()),
		}),
		["--a=false", "--b=true", "--c=FALSE", "--d=bar"],
	);

	expect(argv).toEqual({ _: [], a: false, b: true, c: false, d: true });
});

test("coerces a separate true/false token after a boolean flag", () => {
	const config = schema({ flag: pipe(boolean(), alias("f")), verbose: pipe(boolean()) });

	expect(parse(config, ["--flag", "false"])).toEqual({ _: [], flag: false, f: false });
	expect(parse(config, ["--flag", "true"])).toEqual({ _: [], flag: true, f: true });
	expect(parse(config, ["-f", "false"])).toEqual({ _: [], flag: false, f: false });
	expect(parse(config, ["--verbose", "false", "rest"])).toEqual({ _: ["rest"], verbose: false });
});

test("leaves other tokens after a boolean flag as positionals", () => {
	const config = schema({ flag: pipe(boolean()) });

	expect(parse(config, ["--flag", "rest"])).toEqual({ _: ["rest"], flag: true });
	expect(parse(config, ["--flag", "FALSE"])).toEqual({ _: ["FALSE"], flag: true });
});

test("coerces repeated separate boolean values", () => {
	const argv = parse(schema({ flag: pipe(boolean(), multiple()) }), ["--flag", "false", "--flag", "true"]);

	expect(argv.flag).toEqual([false, true]);
});

test("leaves an absent boolean undefined", () => {
	const argv = parse(schema({ foo: pipe(boolean()) }), []);

	expect(argv.foo).toBeUndefined();
});

test("aliases mirror the coerced boolean", () => {
	const argv = parse(schema({ flag: pipe(boolean(), alias("b")) }), ["--flag=false"]);

	expect(argv).toEqual({ _: [], flag: false, b: false });
});

test("coerces every value of a repeated boolean", () => {
	const argv = parse(schema({ flag: pipe(boolean(), multiple()) }), ["--flag=false", "--flag=true"]);

	expect(argv.flag).toEqual([false, true]);
});

test("coerces numeric values the way mri does", () => {
	const argv = parse(
		schema({
			int: pipe(string(), number()),
			float: pipe(string(), number()),
			negative: pipe(string(), number()),
			hex: pipe(string(), number()),
			exponent: pipe(string(), number()),
			zero: pipe(string(), number()),
			infinity: pipe(string(), number()),
			text: pipe(string(), number()),
		}),
		[
			"--int",
			"42",
			"--float",
			"42.5",
			"--negative=-7",
			"--hex",
			"0x10",
			"--exponent",
			"1e3",
			"--zero",
			"0",
			"--infinity",
			"Infinity",
			"--text",
			"abc",
		],
	);

	expect(argv).toEqual({
		_: [],
		int: 42,
		float: 42.5,
		negative: -7,
		hex: 16,
		exponent: 1000,
		zero: 0,
		infinity: "Infinity",
		text: "abc",
	});
});

test("coerces a valueless string flag to zero", () => {
	const argv = parse(schema({ n: pipe(string(), number()) }), ["--n"]);

	expect(argv).toEqual({ _: [], n: 0 });
});

test("does not let a string flag consume a following flag", () => {
	const config = schema({ foo: pipe(string(), alias("f")), x: pipe(boolean()) });

	expect(parse(config, ["--foo", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
	expect(parse(config, ["--foo", "--x"])).toEqual({ _: [], foo: "", f: "", x: true });
	expect(parse(config, ["--foo", "--"])).toEqual({ _: [], foo: "", f: "" });
	expect(parse(config, ["-f", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
});

test("gives a valueless string flag an empty string", () => {
	const config = schema({ foo: pipe(string(), alias("f")) });

	expect(parse(config, ["--foo"])).toEqual({ _: [], foo: "", f: "" });
	expect(parse(config, ["-f"])).toEqual({ _: [], foo: "", f: "" });
});

test("leaves inline and attached string values alone", () => {
	const config = schema({ foo: pipe(string(), alias("f")), x: pipe(boolean()) });

	expect(parse(config, ["--foo=-x"])).toEqual({ _: [], foo: "-x", f: "-x" });
	expect(parse(config, ["-fbar"])).toEqual({ _: [], foo: "bar", f: "bar" });
});

test("does not consume a following dash token, even a negative number", () => {
	const config = schema({ n: pipe(string(), number(), alias("N")) });

	expect(parse(config, ["--n=-42"])).toEqual({ _: [], n: -42, N: -42 });
	expect(parse(config, ["-N", "-42"]).n).toBe(0);
});

test("treats a lone dash as flag-like, not a value", () => {
	const config = schema({ foo: pipe(string(), alias("f")) });

	expect(parse(config, ["--foo", "-"])).toEqual({ _: ["-"], foo: "", f: "" });
});

test("coerces every value of a repeated flag", () => {
	const argv = parse(schema({ n: pipe(string(), number(), multiple()) }), ["--n", "1", "--n", "2"]);

	expect(argv.n).toEqual([1, 2]);
});

test("aliases mirror the transformed value", () => {
	const argv = parse(schema({ n: pipe(string(), number(), alias("x")) }), ["-x", "42"]);

	expect(argv).toEqual({ _: [], n: 42, x: 42 });
});

test("rejects an action before a transformation", () => {
	const invalid = () => {
		// @ts-expect-error transformations must come before actions
		return pipe(string(), alias("x"), number());
	};

	expect(invalid).toBeTypeOf("function");
});

test("rejects a fallback whose type does not match the flag type", () => {
	const invalidString = () => {
		// @ts-expect-error string() flags only accept string defaults
		return pipe(string(), fallback(true));
	};
	const invalidBoolean = () => {
		// @ts-expect-error boolean() flags only accept boolean defaults
		return pipe(boolean(), fallback("x"));
	};
	const invalidScalarWithMultiple = () => {
		// @ts-expect-error multiple() flags only accept array defaults
		return pipe(string(), multiple(), fallback("x"));
	};
	const invalidScalarBeforeMultiple = () => {
		// @ts-expect-error multiple() anywhere in the pipeline makes the default an array
		return pipe(string(), fallback("x"), multiple());
	};

	expect([invalidString, invalidBoolean, invalidScalarWithMultiple, invalidScalarBeforeMultiple]).toHaveLength(4);
});

test("reports unknown flags through guard and still parses", () => {
	const unknown: string[] = [];
	const config = schema({ foo: pipe(string(), alias("f")) });

	const argv = parse(
		config,
		["--foo", "bar", "--wat=1", "-z", "rest"],
		guard((flag) => unknown.push(flag)),
	);

	expect(typeof guard(() => {})).toBe("function");
	expect(unknown).toEqual(["--wat", "-z"]);
	expect(argv).toEqual({ _: ["rest"], foo: "bar", f: "bar", wat: "1", z: true });
});

test("guard does not report known flags, values, clusters, or tokens after --", () => {
	const unknown: string[] = [];
	const config = schema({
		foo: pipe(string(), alias("f")),
		verbose: pipe(boolean(), alias("v")),
		x: pipe(boolean(), alias("x")),
	});
	const onUnknown = guard((flag) => unknown.push(flag));

	parse(config, ["--foo=bar", "-fbar", "-vx", "--no-verbose", "--", "--wat", "-z"], onUnknown);

	expect(unknown).toEqual([]);
});

test("guard runs after preprocessing, so a protected string flag does not hide the next flag", () => {
	const unknown: string[] = [];
	const config = schema({ foo: pipe(string()) });

	const argv = parse(
		config,
		["--foo", "-x"],
		guard((flag) => unknown.push(flag)),
	);

	expect(unknown).toEqual(["-x"]);
	expect(argv).toEqual({ _: [], foo: "", x: true });
});

test("guard reports only the unknown members of a short cluster", () => {
	const unknown: string[] = [];
	const config = schema({
		verbose: pipe(boolean(), alias("v")),
		foo: pipe(string(), alias("f")),
	});

	parse(
		config,
		["-vzfbar"],
		guard((flag) => unknown.push(flag)),
	);

	expect(unknown).toEqual(["-z"]);
});

test("does not mutate the caller's args array", () => {
	const config = schema({
		foo: pipe(string(), alias("f")),
		x: pipe(boolean(), alias("x")),
		verbose: pipe(boolean()),
	});

	const stringArgs = ["--foo", "-x"];
	expect(parse(config, stringArgs)).toEqual({ _: [], foo: "", f: "", x: true });
	expect(stringArgs).toEqual(["--foo", "-x"]);

	const booleanArgs = ["--verbose", "false"];
	expect(parse(config, booleanArgs)).toEqual({ _: [], verbose: false });
	expect(booleanArgs).toEqual(["--verbose", "false"]);

	const frozen = Object.freeze(["--foo", "-x"]) as string[];
	expect(parse(config, frozen)).toEqual({ _: [], foo: "", f: "", x: true });
	expect(frozen).toEqual(["--foo", "-x"]);
});

test("snapshots the short flag at schema time", () => {
	const spec = pipe(string(), alias("f"));
	const config = schema({ foo: spec, x: pipe(boolean(), alias("x")) });

	spec.short = "z";

	expect(parse(config, ["-f", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
	expect(parse(config, ["-z", "-x"]).foo).toBeUndefined();
});

test("coerces string defaults to numbers", () => {
	const argv = parse(schema({ port: pipe(string(), number(), fallback("3000")) }), []);

	expect(argv).toEqual({ _: [], port: 3000 });
});
