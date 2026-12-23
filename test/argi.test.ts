import { expect, expectTypeOf, test } from "vitest";
import {
	action,
	alias,
	boolean,
	fallback,
	flagType,
	guard,
	multiple,
	number,
	parse,
	pipe,
	schema,
	string,
	transformation,
	type InferOutput,
} from "../src/index.ts";

test("builds a parseArgs option spec", () => {
	const spec = pipe(string(), alias("f"));

	expect(spec).toEqual({
		type: "string",
		short: "f",
		post: [expect.any(Function)],
	});
	expect(Object.keys(spec)).toEqual(["type", "short", "post"]);
});

test("a boolean type registers its own post processor", () => {
	expect(pipe(boolean())).toEqual({
		type: "boolean",
		post: [expect.any(Function)],
	});
});

test("actions compose regardless of order", () => {
	const spec = pipe(boolean(), multiple(), alias("v"), fallback([true]));

	expect(spec).toEqual({
		type: "boolean",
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

	expect(Object.keys(normalized)).toEqual(["options", "_bound"]);
	expect(normalized.options.foo).toEqual({ type: "string", short: "f" });
	expect(normalized.options.foo).not.toHaveProperty("post");
	expect(normalized._bound[0]?.[1].pre).toBeUndefined();
	expect(normalized._bound[0]?.[1].post).toHaveLength(1);
});

test("binds per-flag pre processors with the flag name", () => {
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

	expect(argv).toEqual({ _: [], foo: "bar", f: "bar", verbose: true, v: true });
});

test("parse returns the shapes given as its type argument", () => {
	const config = schema({ foo: pipe(string()), n: pipe(string(), number()) });
	const argv = parse<{ foo: string; n: number }>(config, ["--foo", "x", "--n", "42"]);

	expectTypeOf(argv.foo).toEqualTypeOf<string>();
	expectTypeOf(argv.n).toEqualTypeOf<number>();
	expectTypeOf(argv._).toEqualTypeOf<string[]>();
	expect(argv).toEqual({ _: [], foo: "x", n: 42 });
});

test("infers the output type from the schema", () => {
	const config = schema({
		foo: pipe(string(), number(), alias("f")),
		verbose: pipe(boolean(), alias("v")),
		tags: pipe(string(), multiple(), fallback(["x"])),
		flag: pipe(boolean(), fallback(false)),
	});
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["--foo", "42"]);

	expectTypeOf(argv.foo).toEqualTypeOf<string | number | undefined>();
	expectTypeOf(argv.f).toEqualTypeOf<string | number | undefined>();
	expectTypeOf(argv.verbose).toEqualTypeOf<boolean | undefined>();
	expectTypeOf(argv.v).toEqualTypeOf<boolean | undefined>();
	expectTypeOf(argv.tags).toEqualTypeOf<string[]>();
	expectTypeOf(argv.flag).toEqualTypeOf<boolean>();
	expectTypeOf(argv._).toEqualTypeOf<string[]>();
	expect(argv).toEqual({ _: [], foo: 42, f: 42, tags: ["x"], flag: false });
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
	expect(parse(undefined, ["-z=bar"])).toEqual({ _: [], z: "bar" });
	expect(parse(undefined, ["-xyz"])).toEqual({ _: [], x: true, y: true, z: true });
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

test("type stages are bare option and processor objects", () => {
	expect(string()).toEqual({ type: "string" });
	expect(boolean()).toEqual({
		type: "boolean",
		post: [expect.any(Function)],
	});
});

test("supports custom flag types via flagType()", () => {
	const seen: string[] = [];
	const shoutString = () =>
		flagType("string", {
			pre: (args, name) => {
				seen.push(name);
				void args;
			},
			post: (argv, name) => {
				const value = argv[name];
				if (typeof value === "string") argv[name] = value.toUpperCase();
			},
		});
	const loudBool = () =>
		flagType("boolean", (argv, name) => {
			argv[name] = argv[name] !== false;
		});

	const config = schema({
		foo: pipe(shoutString(), alias("f")),
		flag: pipe(loudBool()),
	});
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["-f", "abc", "--flag"]);

	expectTypeOf(argv.foo).toEqualTypeOf<string | undefined>();
	expectTypeOf(argv.f).toEqualTypeOf<string | undefined>();
	expectTypeOf(argv.flag).toEqualTypeOf<boolean | undefined>();
	expect(argv).toEqual({ _: [], foo: "ABC", f: "ABC", flag: true });
	expect(seen).toEqual(["foo"]);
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

test("boolean clusters are left to parseArgs (values after clusters are not coerced)", () => {
	const config = schema({
		v: pipe(boolean(), alias("v")),
		flag: pipe(boolean(), alias("f")),
		x: pipe(boolean(), alias("x")),
	});

	expect(parse(config, ["-vf=false"])).toEqual({
		"_": [],
		"v": true,
		"flag": true,
		"f": true,
		"=": true,
		"a": true,
		"l": true,
		"s": true,
		"e": true,
	});
	expect(parse(config, ["-f=false"])).toEqual({ _: [], flag: false, f: false });
	expect(parse(config, ["-vf", "false"])).toEqual({ _: ["false"], v: true, flag: true, f: true });
	expect(parse(config, ["-vf", "true"])).toEqual({ _: ["true"], v: true, flag: true, f: true });
	expect(parse(config, ["-vfx", "false"])).toEqual({ _: ["false"], v: true, flag: true, f: true, x: true });
	expect(parse(config, ["-vf"])).toEqual({ _: [], v: true, flag: true, f: true });
});

test("consumes any following token after a boolean flag", () => {
	const config = schema({ flag: pipe(boolean()) });

	expect(parse(config, ["--flag", "rest"])).toEqual({ _: [], flag: true });
	expect(parse(config, ["--flag", "FALSE"])).toEqual({ _: [], flag: false });
	expect(parse(config, ["--flag", "False"])).toEqual({ _: [], flag: false });
	expect(parse(config, ["--flag", "TRUE"])).toEqual({ _: [], flag: true });
	expect(parse(config, ["--flag", "rest", "more"])).toEqual({ _: ["more"], flag: true });

	const pair = schema({ flag: pipe(boolean()), verbose: pipe(boolean(), alias("v")) });

	expect(parse(pair, ["--flag", "--verbose"])).toEqual({ _: [], flag: true, verbose: true, v: true });
	expect(parse(pair, ["--flag", "-v"])).toEqual({ _: [], flag: true, verbose: true, v: true });
	expect(parse(pair, ["--flag", "--", "rest"])).toEqual({ _: ["rest"], flag: true });
});

test("unknown single short =value gets long form; clusters explode per character", () => {
	const config = schema({ verbose: pipe(boolean(), alias("v")) });

	expect(parse(config, ["-z=bar"])).toEqual({ z: "bar", _: [] });
	expect(parse(config, ["-vz=bar"])).toEqual({
		"_": [],
		"verbose": true,
		"v": true,
		"z": true,
		"=": true,
		"b": true,
		"a": true,
		"r": true,
	});
	expect(parse(config, ["-z", "bar"])).toEqual({ z: true, _: ["bar"] });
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

test("does not let a clustered string flag consume a following flag", () => {
	const config = schema({
		a: pipe(boolean(), alias("a")),
		b: pipe(boolean(), alias("b")),
		foo: pipe(string(), alias("f")),
		x: pipe(boolean(), alias("x")),
	});

	expect(parse(config, ["-abf"])).toEqual({ _: [], a: true, b: true, foo: true, f: true });
	expect(parse(config, ["-abf", "-x"])).toEqual({ _: [], a: true, b: true, foo: "-x", f: "-x" });
	expect(parse(config, ["-abf", "hello"])).toEqual({ _: [], a: true, b: true, foo: "hello", f: "hello" });
	expect(parse(config, ["-abf=hello"])).toEqual({ _: [], a: true, b: true, foo: "=hello", f: "=hello" });
	// string flags mid-cluster are unsupported: parseArgs greedily takes the rest of the token
	expect(parse(config, ["-abfhello"])).toEqual({
		_: [],
		a: true,
		b: true,
		foo: "hello",
		f: "hello",
	});
});

test("string flags mid-cluster take the rest of the rest token", () => {
	const config = schema({
		a: pipe(string(), alias("a")),
		foo: pipe(string(), alias("f")),
		x: pipe(boolean(), alias("x")),
	});

	expect(parse(config, ["-af", "-x"])).toEqual({ _: [], a: "f", x: true });

	const letters = schema({ a: pipe(string()), t: pipe(string()) });
	expect(parse(letters, ["-art"])).toEqual({ _: [], a: "rt" });
});

test("treats a single-character flag name as its own short", () => {
	const config = schema({ s: pipe(string()), b: pipe(boolean()), x: pipe(boolean(), alias("x")) });

	expect(parse(config, ["-s"])).toEqual({ _: [], s: "" });
	expect(parse(config, ["-s", "hello"])).toEqual({ _: [], s: "hello" });
	expect(parse(config, ["-s", "-x"])).toEqual({ _: [], s: "", x: true });
	expect(parse(config, ["-b", "false"])).toEqual({ _: [], b: false });

	const aliased = schema({ s: pipe(string(), alias("x")) });
	expect(parse(aliased, ["-x", "hello"])).toEqual({ _: [], s: "hello", x: "hello" });
});

test("leaves inline string values alone and expands attached clusters", () => {
	const config = schema({ foo: pipe(string(), alias("f")), x: pipe(boolean()) });

	expect(parse(config, ["--foo=-x"])).toEqual({ _: [], foo: "-x", f: "-x" });
	expect(parse(config, ["-fbar"])).toEqual({ _: [], foo: "bar", f: "bar" });
	expect(parse(config, ["-f=bar"])).toEqual({ _: [], foo: "bar", f: "bar" });
	expect(parse(config, ["-f="])).toEqual({ _: [], foo: "", f: "" });
	expect(parse(config, ["-f=-x"])).toEqual({ _: [], foo: "", f: "", x: true });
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

test("rejects calling the same builder twice in one pipe", () => {
	const duplicateAlias = () => {
		// @ts-expect-error alias() may only appear once per pipe
		return pipe(string(), alias("f"), alias("g"));
	};
	const duplicateNumber = () => {
		// @ts-expect-error number() may only appear once per pipe
		return pipe(string(), number(), number());
	};
	const duplicateMultiple = () => {
		// @ts-expect-error multiple() may only appear once per pipe
		return pipe(string(), multiple(), multiple());
	};
	const duplicateFallback = () => {
		// @ts-expect-error fallback() may only appear once per pipe
		return pipe(string(), fallback("a"), fallback("b"));
	};

	expect([duplicateAlias, duplicateNumber, duplicateMultiple, duplicateFallback]).toHaveLength(4);
});

test("supports custom transformation and action stages in pipe", () => {
	const upper = () =>
		transformation("upper", (argv, name) => {
			const value = argv[name];
			if (typeof value === "string") argv[name] = value.toUpperCase();
		});
	const tag = () =>
		action("tag", (argv, name) => {
			argv.tagged = argv[name];
		});

	const config = schema({ foo: pipe(string(), upper(), tag()) });
	expect(parse(config, ["--foo", "abc"])).toEqual({ _: [], foo: "ABC", tagged: "ABC" });

	const duplicate = () => {
		// @ts-expect-error the same custom kind may only appear once per pipe
		return pipe(string(), upper(), upper());
	};
	const misordered = () => {
		// @ts-expect-error custom actions must come after custom transformations
		return pipe(string(), tag(), upper());
	};
	expect([duplicate, misordered]).toHaveLength(2);

	// The same kind name in different classes is not a duplicate.
	const markTransformation = () =>
		transformation("mark", (argv, name) => {
			argv.markedByTransformation = argv[name];
		});
	const markAction = () =>
		action("mark", (argv, name) => {
			argv.markedByAction = argv[name];
		});
	const crossClass = schema({ foo: pipe(string(), markTransformation(), markAction()) });
	expect(parse(crossClass, ["--foo", "abc"])).toEqual({ _: [], foo: "abc", markedByTransformation: "abc", markedByAction: "abc" });

	const duplicateAcrossClasses = () => {
		// @ts-expect-error the same action kind may only appear once per pipe
		return pipe(string(), markTransformation(), markAction(), markAction());
	};
	expect([duplicateAcrossClasses]).toHaveLength(1);
});

test("supports descriptor stages with option fields, pre, and post", () => {
	const seen: string[] = [];
	const shout = () =>
		transformation("shout", {
			pre: (args, name) => {
				seen.push(`pre:${name}`);
				void args;
			},
			post: [
				(argv, name) => {
					seen.push(`post1:${name}`);
					const value = argv[name];
					if (typeof value === "string") argv[name] = value.toUpperCase();
				},
				(argv, name) => {
					seen.push(`post2:${name}`);
				},
			],
		});
	const tag = () =>
		action("tag", {
			short: "t",
			post: (argv, name) => {
				argv.tagged = argv[name];
			},
		});

	const config = schema({ foo: pipe(string(), shout(), tag()) });
	expect(parse(config, ["-t", "abc"])).toEqual({ _: [], foo: "ABC", tagged: "ABC" });
	expect(seen).toEqual(["pre:foo", "post1:foo", "post2:foo"]);
});

test("pipe merges descriptor-carrying factory stages", () => {
	const config = schema({
		tags: pipe(string(), action("bareTags", { short: "t", multiple: true, default: ["x"] })),
		flag: pipe(boolean(), action("bareFlag", { default: true })),
	});
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["--flag=false"]);

	expectTypeOf(argv.tags).toEqualTypeOf<string[]>();
	expectTypeOf(argv.flag).toEqualTypeOf<boolean>();
	expect(argv).toEqual({ _: [], tags: ["x"], flag: false });
	expect(parse(config, ["-t", "a", "-t", "b"])).toEqual({ _: [], tags: ["a", "b"], flag: true });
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
	expect(unknown).toEqual(["--wat", "--z"]);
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

	parse(config, ["--foo=bar", "-vx", "--no-verbose", "--", "--wat", "-z"], onUnknown);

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

	expect(unknown).toEqual(["--x"]);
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
		["-vzf"],
		guard((flag) => unknown.push(flag)),
	);

	expect(unknown).toEqual(["--z"]);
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
