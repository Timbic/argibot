import { describe, expect, expectTypeOf, test } from "vitest";
import * as a from "~/index.ts";
import { methods, run } from "./run.ts";

describe.each(methods)("%s / argi", (method) => {
	const fn = run(method);

	test("builds a parseArgs option spec", () => {
		const spec = a.pipe(a.string(), a.alias("f"));

		expect(spec).toEqual({
			type: "string",
			short: "f",
			post: [expect.any(Function)],
		});
		expect(Object.keys(spec)).toEqual(["type", "short", "post"]);
	});

	test("a boolean type registers its own post processor", () => {
		expect(a.pipe(a.boolean())).toEqual({
			type: "boolean",
			post: [expect.any(Function)],
		});
	});

	test("actions compose regardless of order", () => {
		const spec = a.pipe(a.boolean(), a.multiple(), a.alias("v"), a.fallback([true]));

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
			// @ts-expect-error a.alias() is an action, not a flag type
			return a.pipe(a.alias("f"), a.string());
		};
		const invalidSecond = () => {
			// @ts-expect-error a.boolean() is a flag type, not an action
			return a.pipe(a.string(), a.boolean());
		};

		expect([invalidFirst, invalidSecond]).toHaveLength(2);
	});

	test("requires alias to be a single character", () => {
		const wide: string = "f";
		const invalidEmpty = () => {
			// @ts-expect-error alias requires exactly one character
			return a.alias("");
		};
		const invalidLong = () => {
			// @ts-expect-error alias requires exactly one character
			return a.alias("ab");
		};
		const invalidWide = () => {
			// @ts-expect-error a plain string cannot be proven single-character
			return a.alias(wide);
		};

		expect([invalidEmpty, invalidLong, invalidWide]).toHaveLength(3);
		expect(a.alias("f")).toBeTypeOf("object");
		expect(a.alias("é")).toBeTypeOf("object");
	});

	test("schema exposes options and processors", () => {
		const normalized = a.schema({ foo: a.pipe(a.string(), a.alias("f")) });

		expect(Object.keys(normalized)).toEqual(["options", "_bound"]);
		expect(normalized.options.foo).toEqual({ type: "string", short: "f" });
		expect(normalized.options.foo).not.toHaveProperty("post");
		expect(normalized._bound[0]?.[1].pre).toBeUndefined();
		expect(normalized._bound[0]?.[1].post).toHaveLength(1);
	});

	test("binds per-flag pre processors with the flag name", () => {
		const flag = Object.assign(a.pipe(a.string()), {
			pre: [(args: string[], name: string) => [`--${name}`, ...args]],
		});
		const normalized = a.schema({ foo: flag });

		expect(fn(normalized, ["bob"])).toEqual({ _: [], foo: "bob" });
	});

	test("runs pre and post processors in order", () => {
		const flag = Object.assign(a.pipe(a.string()), {
			pre: [(args: string[], name: string) => [`--${name}`, ...args]],
			post: [
				(argv: Record<string, unknown>, name: string) => {
					argv.extra = true;
					argv[`${name}Value`] = argv[name];
				},
			],
		});
		const normalized = a.schema({ name: flag });

		expect(fn(normalized, ["bob"])).toEqual({ _: [], name: "bob", extra: true, nameValue: "bob" });
	});

	test("postprocesses aliases", () => {
		const argv = fn(
			a.schema({
				foo: a.pipe(a.string(), a.alias("f")),
				verbose: a.pipe(a.boolean(), a.alias("v")),
			}),
			["-f", "bar", "--verbose", "rest"],
		);

		expect(argv).toEqual({ _: [], foo: "bar", f: "bar", verbose: true, v: true });
	});

	test("parse returns the shapes given as its type argument", () => {
		const config = a.schema({ foo: a.pipe(a.string()), n: a.pipe(a.string(), a.number()) });
		const argv = fn<{ foo: string; n: number }>(config, ["--foo", "x", "--n", "42"]);

		expectTypeOf(argv.foo).toEqualTypeOf<string>();
		expectTypeOf(argv.n).toEqualTypeOf<number>();
		expectTypeOf(argv._).toEqualTypeOf<string[]>();
		expect(argv).toEqual({ _: [], foo: "x", n: 42 });
	});

	test("infers the output type from the schema", () => {
		const config = a.schema({
			foo: a.pipe(a.string(), a.number(), a.alias("f")),
			verbose: a.pipe(a.boolean(), a.alias("v")),
			tags: a.pipe(a.string(), a.multiple(), a.fallback(["x"])),
			flag: a.pipe(a.boolean(), a.fallback(false)),
		});
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["--foo", "42"]);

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
		const argv = fn(a.schema({ foo: a.pipe(a.string(), a.alias("f")) }), ["-f", "42"]);

		expect(argv).toEqual({ _: [], foo: "42", f: "42" });
	});

	test("keeps unknown flags instead of throwing", () => {
		const argv = fn(a.schema({}), ["--wat", "-z", "rest"]);

		expect(argv).toEqual({ _: ["rest"], wat: true, z: true });
	});

	test("parses without a config", () => {
		expect(fn()).toEqual({ _: [] });
		expect(fn(undefined, ["--foo=bar", "rest"])).toEqual({ _: ["rest"], foo: "bar" });
		expect(fn(undefined, ["-z=bar"])).toEqual({ _: [], z: "bar" });
		expect(fn(undefined, ["-xyz"])).toEqual({ _: [], x: true, y: true, z: true });
	});

	test("returns a normal object with positionals under _", () => {
		const argv = fn(a.schema({ foo: a.pipe(a.string()) }), ["42"]);

		expect(Object.getPrototypeOf(argv)).toBe(Object.prototype);
		expect(argv._).toEqual(["42"]);
	});

	test("collects repeated values", () => {
		const argv = fn(a.schema({ n: a.pipe(a.string(), a.multiple()) }), ["-n", "1", "-n", "2.5"]);

		expect(argv).toEqual({ _: [], n: ["1", "2.5"] });
	});

	test("applies defaults", () => {
		const argv = fn(a.schema({ port: a.pipe(a.string(), a.fallback("3000")) }), []);

		expect(argv).toEqual({ _: [], port: "3000" });
	});

	test("supports --no- for booleans", () => {
		const argv = fn(a.schema({ foo: a.pipe(a.boolean()) }), ["--no-foo"]);

		expect(argv).toEqual({ _: [], foo: false });
	});

	test("type stages are bare option and processor objects", () => {
		expect(a.string()).toEqual({ type: "string" });
		expect(a.boolean()).toEqual({
			type: "boolean",
			post: [expect.any(Function)],
		});
	});

	test("supports custom flag types via a.flagType()", () => {
		const seen: string[] = [];
		const shoutString = () =>
			a.flagType("string", {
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
			a.flagType("boolean", (argv, name) => {
				argv[name] = argv[name] !== false;
			});

		const config = a.schema({
			foo: a.pipe(shoutString(), a.alias("f")),
			flag: a.pipe(loudBool()),
		});
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["-f", "abc", "--flag"]);

		expectTypeOf(argv.foo).toEqualTypeOf<string | undefined>();
		expectTypeOf(argv.f).toEqualTypeOf<string | undefined>();
		expectTypeOf(argv.flag).toEqualTypeOf<boolean | undefined>();
		expect(argv).toEqual({ _: [], foo: "ABC", f: "ABC", flag: true });
		expect(seen).toEqual(["foo"]);
	});

	test("coerces boolean =value forms", () => {
		const argv = fn(
			a.schema({
				a: a.pipe(a.boolean()),
				b: a.pipe(a.boolean()),
				c: a.pipe(a.boolean()),
				d: a.pipe(a.boolean()),
			}),
			["--a=false", "--b=true", "--c=FALSE", "--d=bar"],
		);

		expect(argv).toEqual({ _: [], a: false, b: true, c: false, d: true });
	});

	test("coerces a separate true/false token after a boolean flag", () => {
		const config = a.schema({ flag: a.pipe(a.boolean(), a.alias("f")), verbose: a.pipe(a.boolean()) });

		expect(fn(config, ["--flag", "false"])).toEqual({ _: [], flag: false, f: false });
		expect(fn(config, ["--flag", "true"])).toEqual({ _: [], flag: true, f: true });
		expect(fn(config, ["-f", "false"])).toEqual({ _: [], flag: false, f: false });
		expect(fn(config, ["--verbose", "false", "rest"])).toEqual({ _: ["rest"], verbose: false });
	});

	test("boolean clusters are left to parseArgs (values after clusters are not coerced)", () => {
		const config = a.schema({
			v: a.pipe(a.boolean(), a.alias("v")),
			flag: a.pipe(a.boolean(), a.alias("f")),
			x: a.pipe(a.boolean(), a.alias("x")),
		});

		expect(fn(config, ["-vf=false"])).toEqual({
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
		expect(fn(config, ["-f=false"])).toEqual({ _: [], flag: false, f: false });
		expect(fn(config, ["-vf", "false"])).toEqual({ _: ["false"], v: true, flag: true, f: true });
		expect(fn(config, ["-vf", "true"])).toEqual({ _: ["true"], v: true, flag: true, f: true });
		expect(fn(config, ["-vfx", "false"])).toEqual({ _: ["false"], v: true, flag: true, f: true, x: true });
		expect(fn(config, ["-vf"])).toEqual({ _: [], v: true, flag: true, f: true });
	});

	test("consumes any following token after a boolean flag", () => {
		const config = a.schema({ flag: a.pipe(a.boolean()) });

		expect(fn(config, ["--flag", "rest"])).toEqual({ _: [], flag: true });
		expect(fn(config, ["--flag", "FALSE"])).toEqual({ _: [], flag: false });
		expect(fn(config, ["--flag", "False"])).toEqual({ _: [], flag: false });
		expect(fn(config, ["--flag", "TRUE"])).toEqual({ _: [], flag: true });
		expect(fn(config, ["--flag", "rest", "more"])).toEqual({ _: ["more"], flag: true });

		const pair = a.schema({ flag: a.pipe(a.boolean()), verbose: a.pipe(a.boolean(), a.alias("v")) });

		expect(fn(pair, ["--flag", "--verbose"])).toEqual({ _: [], flag: true, verbose: true, v: true });
		expect(fn(pair, ["--flag", "-v"])).toEqual({ _: [], flag: true, verbose: true, v: true });
		expect(fn(pair, ["--flag", "--", "rest"])).toEqual({ _: ["rest"], flag: true });
	});

	test("unknown single short =value gets long form; clusters explode per character", () => {
		const config = a.schema({ verbose: a.pipe(a.boolean(), a.alias("v")) });

		expect(fn(config, ["-z=bar"])).toEqual({ z: "bar", _: [] });
		expect(fn(config, ["-vz=bar"])).toEqual({
			"_": [],
			"verbose": true,
			"v": true,
			"z": true,
			"=": true,
			"b": true,
			"a": true,
			"r": true,
		});
		expect(fn(config, ["-z", "bar"])).toEqual({ z: true, _: ["bar"] });
	});

	test("coerces repeated separate boolean values", () => {
		const argv = fn(a.schema({ flag: a.pipe(a.boolean(), a.multiple()) }), ["--flag", "false", "--flag", "true"]);

		expect(argv.flag).toEqual([false, true]);
	});

	test("leaves an absent boolean undefined", () => {
		const argv = fn(a.schema({ foo: a.pipe(a.boolean()) }), []);

		expect(argv.foo).toBeUndefined();
	});

	test("aliases mirror the coerced boolean", () => {
		const argv = fn(a.schema({ flag: a.pipe(a.boolean(), a.alias("b")) }), ["--flag=false"]);

		expect(argv).toEqual({ _: [], flag: false, b: false });
	});

	test("coerces every value of a repeated boolean", () => {
		const argv = fn(a.schema({ flag: a.pipe(a.boolean(), a.multiple()) }), ["--flag=false", "--flag=true"]);

		expect(argv.flag).toEqual([false, true]);
	});

	test("coerces numeric values the way mri does", () => {
		const argv = fn(
			a.schema({
				int: a.pipe(a.string(), a.number()),
				float: a.pipe(a.string(), a.number()),
				negative: a.pipe(a.string(), a.number()),
				hex: a.pipe(a.string(), a.number()),
				exponent: a.pipe(a.string(), a.number()),
				zero: a.pipe(a.string(), a.number()),
				infinity: a.pipe(a.string(), a.number()),
				text: a.pipe(a.string(), a.number()),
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
		const argv = fn(a.schema({ n: a.pipe(a.string(), a.number()) }), ["--n"]);

		expect(argv).toEqual({ _: [], n: 0 });
	});

	test("does not let a string flag consume a following flag", () => {
		const config = a.schema({ foo: a.pipe(a.string(), a.alias("f")), x: a.pipe(a.boolean()) });

		expect(fn(config, ["--foo", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
		expect(fn(config, ["--foo", "--x"])).toEqual({ _: [], foo: "", f: "", x: true });
		expect(fn(config, ["--foo", "--"])).toEqual({ _: [], foo: "", f: "" });
		expect(fn(config, ["-f", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
	});

	test("gives a valueless string flag an empty string", () => {
		const config = a.schema({ foo: a.pipe(a.string(), a.alias("f")) });

		expect(fn(config, ["--foo"])).toEqual({ _: [], foo: "", f: "" });
		expect(fn(config, ["-f"])).toEqual({ _: [], foo: "", f: "" });
	});

	test("does not let a clustered string flag consume a following flag", () => {
		const config = a.schema({
			a: a.pipe(a.boolean(), a.alias("a")),
			b: a.pipe(a.boolean(), a.alias("b")),
			foo: a.pipe(a.string(), a.alias("f")),
			x: a.pipe(a.boolean(), a.alias("x")),
		});

		expect(fn(config, ["-abf"])).toEqual({ _: [], a: true, b: true, foo: true, f: true });
		expect(fn(config, ["-abf", "-x"])).toEqual({ _: [], a: true, b: true, foo: "-x", f: "-x" });
		expect(fn(config, ["-abf", "hello"])).toEqual({ _: [], a: true, b: true, foo: "hello", f: "hello" });
		expect(fn(config, ["-abf=hello"])).toEqual({ _: [], a: true, b: true, foo: "=hello", f: "=hello" });
		// string flags mid-cluster are unsupported: parseArgs greedily takes the rest of the token
		expect(fn(config, ["-abfhello"])).toEqual({
			_: [],
			a: true,
			b: true,
			foo: "hello",
			f: "hello",
		});
	});

	test("string flags mid-cluster take the rest of the rest token", () => {
		const config = a.schema({
			a: a.pipe(a.string(), a.alias("a")),
			foo: a.pipe(a.string(), a.alias("f")),
			x: a.pipe(a.boolean(), a.alias("x")),
		});

		expect(fn(config, ["-af", "-x"])).toEqual({ _: [], a: "f", x: true });

		const letters = a.schema({ a: a.pipe(a.string()), t: a.pipe(a.string()) });
		expect(fn(letters, ["-art"])).toEqual({ _: [], a: "rt" });
	});

	test("treats a single-character flag name as its own short", () => {
		const config = a.schema({ s: a.pipe(a.string()), b: a.pipe(a.boolean()), x: a.pipe(a.boolean(), a.alias("x")) });

		expect(fn(config, ["-s"])).toEqual({ _: [], s: "" });
		expect(fn(config, ["-s", "hello"])).toEqual({ _: [], s: "hello" });
		expect(fn(config, ["-s", "-x"])).toEqual({ _: [], s: "", x: true });
		expect(fn(config, ["-b", "false"])).toEqual({ _: [], b: false });

		const aliased = a.schema({ s: a.pipe(a.string(), a.alias("x")) });
		expect(fn(aliased, ["-x", "hello"])).toEqual({ _: [], s: "hello", x: "hello" });
	});

	test("leaves inline string values alone and expands attached clusters", () => {
		const config = a.schema({ foo: a.pipe(a.string(), a.alias("f")), x: a.pipe(a.boolean()) });

		expect(fn(config, ["--foo=-x"])).toEqual({ _: [], foo: "-x", f: "-x" });
		expect(fn(config, ["-fbar"])).toEqual({ _: [], foo: "bar", f: "bar" });
		expect(fn(config, ["-f=bar"])).toEqual({ _: [], foo: "bar", f: "bar" });
		expect(fn(config, ["-f="])).toEqual({ _: [], foo: "", f: "" });
		expect(fn(config, ["-f=-x"])).toEqual({ _: [], foo: "", f: "", x: true });
	});

	test("does not consume a following dash token, even a negative number", () => {
		const config = a.schema({ n: a.pipe(a.string(), a.number(), a.alias("N")) });

		expect(fn(config, ["--n=-42"])).toEqual({ _: [], n: -42, N: -42 });
		expect(fn(config, ["-N", "-42"]).n).toBe(0);
	});

	test("treats a lone dash as flag-like, not a value", () => {
		const config = a.schema({ foo: a.pipe(a.string(), a.alias("f")) });

		expect(fn(config, ["--foo", "-"])).toEqual({ _: ["-"], foo: "", f: "" });
	});

	test("coerces every value of a repeated flag", () => {
		const argv = fn(a.schema({ n: a.pipe(a.string(), a.number(), a.multiple()) }), ["--n", "1", "--n", "2"]);

		expect(argv.n).toEqual([1, 2]);
	});

	test("aliases mirror the transformed value", () => {
		const argv = fn(a.schema({ n: a.pipe(a.string(), a.number(), a.alias("x")) }), ["-x", "42"]);

		expect(argv).toEqual({ _: [], n: 42, x: 42 });
	});

	test("rejects an action before a transformation", () => {
		const invalid = () => {
			// @ts-expect-error transformations must come before actions
			return a.pipe(a.string(), a.alias("x"), a.number());
		};

		expect(invalid).toBeTypeOf("function");
	});

	test("rejects a fallback whose type does not match the flag type", () => {
		const invalidString = () => {
			// @ts-expect-error a.string() flags only accept string defaults
			return a.pipe(a.string(), a.fallback(true));
		};
		const invalidBoolean = () => {
			// @ts-expect-error a.boolean() flags only accept boolean defaults
			return a.pipe(a.boolean(), a.fallback("x"));
		};
		const invalidScalarWithMultiple = () => {
			// @ts-expect-error a.multiple() flags only accept array defaults
			return a.pipe(a.string(), a.multiple(), a.fallback("x"));
		};
		const invalidScalarBeforeMultiple = () => {
			// @ts-expect-error a.multiple() anywhere in the pipeline makes the default an array
			return a.pipe(a.string(), a.fallback("x"), a.multiple());
		};

		expect([invalidString, invalidBoolean, invalidScalarWithMultiple, invalidScalarBeforeMultiple]).toHaveLength(4);
	});

	test("rejects calling the same builder twice in one pipe", () => {
		const duplicateAlias = () => {
			// @ts-expect-error a.alias() may only appear once per pipe
			return a.pipe(a.string(), a.alias("f"), a.alias("g"));
		};
		const duplicateNumber = () => {
			// @ts-expect-error a.number() may only appear once per pipe
			return a.pipe(a.string(), a.number(), a.number());
		};
		const duplicateMultiple = () => {
			// @ts-expect-error a.multiple() may only appear once per pipe
			return a.pipe(a.string(), a.multiple(), a.multiple());
		};
		const duplicateFallback = () => {
			// @ts-expect-error a.fallback() may only appear once per pipe
			return a.pipe(a.string(), a.fallback("a"), a.fallback("b"));
		};

		expect([duplicateAlias, duplicateNumber, duplicateMultiple, duplicateFallback]).toHaveLength(4);
	});

	test("supports custom transformation and action stages in pipe", () => {
		const upper = () =>
			a.transformation("upper", (argv, name) => {
				const value = argv[name];
				if (typeof value === "string") argv[name] = value.toUpperCase();
			});
		const tag = () =>
			a.action("tag", (argv, name) => {
				argv.tagged = argv[name];
			});

		const config = a.schema({ foo: a.pipe(a.string(), upper(), tag()) });
		expect(fn(config, ["--foo", "abc"])).toEqual({ _: [], foo: "ABC", tagged: "ABC" });

		const duplicate = () => {
			// @ts-expect-error the same custom kind may only appear once per pipe
			return a.pipe(a.string(), upper(), upper());
		};
		const misordered = () => {
			// @ts-expect-error custom actions must come after custom transformations
			return a.pipe(a.string(), tag(), upper());
		};
		expect([duplicate, misordered]).toHaveLength(2);

		// The same kind name in different classes is not a duplicate.
		const markTransformation = () =>
			a.transformation("mark", (argv, name) => {
				argv.markedByTransformation = argv[name];
			});
		const markAction = () =>
			a.action("mark", (argv, name) => {
				argv.markedByAction = argv[name];
			});
		const crossClass = a.schema({ foo: a.pipe(a.string(), markTransformation(), markAction()) });
		expect(fn(crossClass, ["--foo", "abc"])).toEqual({ _: [], foo: "abc", markedByTransformation: "abc", markedByAction: "abc" });

		const duplicateAcrossClasses = () => {
			// @ts-expect-error the same action kind may only appear once per pipe
			return a.pipe(a.string(), markTransformation(), markAction(), markAction());
		};
		expect([duplicateAcrossClasses]).toHaveLength(1);
	});

	test("supports descriptor stages with option fields, pre, and post", () => {
		const seen: string[] = [];
		const shout = () =>
			a.transformation("shout", {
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
			a.action("tag", {
				short: "t",
				post: (argv, name) => {
					argv.tagged = argv[name];
				},
			});

		const config = a.schema({ foo: a.pipe(a.string(), shout(), tag()) });
		expect(fn(config, ["-t", "abc"])).toEqual({ _: [], foo: "ABC", tagged: "ABC" });
		expect(seen).toEqual(["pre:foo", "post1:foo", "post2:foo"]);
	});

	test("pipe merges descriptor-carrying factory stages", () => {
		const config = a.schema({
			tags: a.pipe(a.string(), a.action("bareTags", { short: "t", multiple: true, default: ["x"] })),
			flag: a.pipe(a.boolean(), a.action("bareFlag", { default: true })),
		});
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["--flag=false"]);

		expectTypeOf(argv.tags).toEqualTypeOf<string[]>();
		expectTypeOf(argv.flag).toEqualTypeOf<boolean>();
		expect(argv).toEqual({ _: [], tags: ["x"], flag: false });
		expect(fn(config, ["-t", "a", "-t", "b"])).toEqual({ _: [], tags: ["a", "b"], flag: true });
	});

	test("reports unknown flags through guard and still parses", () => {
		const unknown: string[] = [];
		const config = a.schema({ foo: a.pipe(a.string(), a.alias("f")) });

		const argv = fn(
			config,
			["--foo", "bar", "--wat=1", "-z", "rest"],
			a.guard((flag) => unknown.push(flag)),
		);

		expect(typeof a.guard(() => {})).toBe("function");
		expect(unknown).toEqual(["--wat", "--z"]);
		expect(argv).toEqual({ _: ["rest"], foo: "bar", f: "bar", wat: "1", z: true });
	});

	test("guard does not report known flags, values, clusters, or tokens after --", () => {
		const unknown: string[] = [];
		const config = a.schema({
			foo: a.pipe(a.string(), a.alias("f")),
			verbose: a.pipe(a.boolean(), a.alias("v")),
			x: a.pipe(a.boolean(), a.alias("x")),
		});
		const onUnknown = a.guard((flag) => unknown.push(flag));

		fn(config, ["--foo=bar", "-vx", "--no-verbose", "--", "--wat", "-z"], onUnknown);

		expect(unknown).toEqual([]);
	});

	test("guard runs after preprocessing, so a protected string flag does not hide the next flag", () => {
		const unknown: string[] = [];
		const config = a.schema({ foo: a.pipe(a.string()) });

		const argv = fn(
			config,
			["--foo", "-x"],
			a.guard((flag) => unknown.push(flag)),
		);

		expect(unknown).toEqual(["--x"]);
		expect(argv).toEqual({ _: [], foo: "", x: true });
	});

	test("guard reports only the unknown members of a short cluster", () => {
		const unknown: string[] = [];
		const config = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			foo: a.pipe(a.string(), a.alias("f")),
		});

		fn(
			config,
			["-vzf"],
			a.guard((flag) => unknown.push(flag)),
		);

		expect(unknown).toEqual(["--z"]);
	});

	test("does not mutate the caller's args array", () => {
		const config = a.schema({
			foo: a.pipe(a.string(), a.alias("f")),
			x: a.pipe(a.boolean(), a.alias("x")),
			verbose: a.pipe(a.boolean()),
		});

		const stringArgs = ["--foo", "-x"];
		expect(fn(config, stringArgs)).toEqual({ _: [], foo: "", f: "", x: true });
		expect(stringArgs).toEqual(["--foo", "-x"]);

		const booleanArgs = ["--verbose", "false"];
		expect(fn(config, booleanArgs)).toEqual({ _: [], verbose: false });
		expect(booleanArgs).toEqual(["--verbose", "false"]);

		const frozen = Object.freeze(["--foo", "-x"]) as string[];
		expect(fn(config, frozen)).toEqual({ _: [], foo: "", f: "", x: true });
		expect(frozen).toEqual(["--foo", "-x"]);
	});

	test("snapshots the short flag at schema time", () => {
		const spec = a.pipe(a.string(), a.alias("f"));
		const config = a.schema({ foo: spec, x: a.pipe(a.boolean(), a.alias("x")) });

		spec.short = "z";

		expect(fn(config, ["-f", "-x"])).toEqual({ _: [], foo: "", f: "", x: true });
		expect(fn(config, ["-z", "-x"]).foo).toBeUndefined();
	});

	test("coerces string defaults to numbers", () => {
		const argv = fn(a.schema({ port: a.pipe(a.string(), a.number(), a.fallback("3000")) }), []);

		expect(argv).toEqual({ _: [], port: 3000 });
	});
});
