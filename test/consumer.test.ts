import { describe, expect, expectTypeOf, test } from "vitest";
import * as a from "~/index.ts";
import { methods, run } from "./run.ts";

// A finicky consumer exercising extension points through the public API only.

describe.each(methods)("%s / consumer", (method) => {
	const fn = run(method);

	test("custom string type with multiple+default descriptor", () => {
		const seen: string[] = [];
		const shoutList = () =>
			a.flagType("string", {
				multiple: true,
				default: ["d"],
				pre: (args, name) => {
					seen.push(name);
					void args;
				},
				post: (argv, name) => {
					const value = argv[name];
					if (Array.isArray(value)) argv[name] = value.map((v) => String(v).toUpperCase());
				},
			});
		const config = a.schema({ foo: a.pipe(shoutList(), a.alias("s")) });
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["-s", "a", "-s", "b"]);
		expectTypeOf(argv.foo).toEqualTypeOf<string[]>();
		expectTypeOf(argv.s).toEqualTypeOf<string[]>();
		expect(argv).toEqual({ _: [], foo: ["A", "B"], s: ["A", "B"] });
		expect(fn<Out>(config, [])).toEqual({ _: [], foo: ["D"], s: ["D"] });
		expect(seen).toEqual(["foo", "foo"]);
	});

	test("custom boolean type with default descriptor", () => {
		const loudBool = () =>
			a.flagType("boolean", {
				default: true,
				post: (argv, name) => {
					argv[name] = argv[name] !== false;
				},
			});
		const config = a.schema({ flag: a.pipe(loudBool()) });
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, []);
		expectTypeOf(argv.flag).toEqualTypeOf<boolean>();
		expect(argv).toEqual({ _: [], flag: true });
	});

	test("custom action descriptor carries multiple and default into inference", () => {
		const many = () =>
			a.action("many", {
				multiple: true,
				post: (argv, name) => {
					const value = argv[name];
					if (Array.isArray(value)) argv[name] = value.map((v) => String(v).toUpperCase());
				},
			});
		const withDef = () =>
			a.action("withDef", {
				default: "x",
				post: (argv, name) => {
					argv[name] = `${String(argv[name] ?? "")}!`;
				},
			});
		const config = a.schema({
			tags: a.pipe(a.string(), many()),
			label: a.pipe(a.string(), withDef()),
		});
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["--tags", "a", "--tags", "b"]);
		expectTypeOf(argv.tags).toEqualTypeOf<string[] | undefined>();
		expectTypeOf(argv.label).toEqualTypeOf<string>();
		expect(argv).toEqual({ _: [], tags: ["A", "B"], label: "x!" });
	});

	test("alias clone via a.action() gets short key inference", () => {
		const rename = () =>
			a.action("alias", {
				short: "z",
				post: (argv, name, short) => {
					if (argv[name] !== undefined) argv[short!] = argv[name];
				},
			});
		const config = a.schema({ foo: a.pipe(a.string(), rename()) });
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["-z", "abc"]);
		expectTypeOf(argv.z).toEqualTypeOf<string | undefined>();
		expect(argv).toEqual({ _: [], foo: "abc", z: "abc" });
	});

	test("custom payload transformation participates in output inference", () => {
		const date = () =>
			a.transformation("date", (argv, name) => {
				argv[name] = new Date(argv[name] as string);
			}) as unknown as a.Transformation<"date", Date>;
		const config = a.schema({ when: a.pipe(a.string(), date()) });
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["--when", "2024-01-02"]);
		expectTypeOf(argv.when).toEqualTypeOf<Date | undefined>();
		expect(argv.when).toBeInstanceOf(Date);
		expect(argv.when?.toISOString().startsWith("2024-01-02")).toBe(true);

		const iso = () =>
			a.transformation("iso", (argv, name) => {
				argv[name] = (argv[name] as Date).toISOString();
			}) as unknown as a.Transformation<"iso", string>;
		const chained = a.schema({ when: a.pipe(a.string(), date(), iso()) });
		type ChainedOut = a.InferOutput<typeof chained>;
		const chainedArgv = fn<ChainedOut>(chained, ["--when", "2024-01-02"]);
		expectTypeOf(chainedArgv.when).toEqualTypeOf<string | undefined>();
		expect(chainedArgv.when?.startsWith("2024-01-02")).toBe(true);
	});

	test("standalone handler helpers can name token types via Parameters<a.UnknownHandler>", () => {
		const collect = (tokens: Parameters<a.UnknownHandler>[0], options: Parameters<a.UnknownHandler>[1]) => {
			const out: string[] = [];
			for (const t of tokens) if (t.kind === "option" && !(t.name in options)) out.push(t.rawName);
			return out;
		};
		const seen: string[] = [];
		fn(a.schema({ foo: a.pipe(a.string()) }), ["--foo", "x", "--bar"], (tokens, options) => {
			seen.push(...collect(tokens, options));
		});
		expect(seen).toEqual(["--bar"]);
	});

	test("short descriptor without alias does not claim a short output key", () => {
		const config = a.schema({ x: a.pipe(a.string(), a.action("shortOnly", { short: "s" })) });
		type Out = a.InferOutput<typeof config>;
		const argv = fn<Out>(config, ["-s", "v"]);
		expectTypeOf(argv.x).toEqualTypeOf<string | undefined>();
		// @ts-expect-error descriptor-only shorts have no alias copy processor, so no `s` key exists
		expect(argv.s).toBeUndefined();
		expect(argv).toEqual({ _: [], x: "v" });
	});

	test("custom preprocessor can scan tokens manually", () => {
		const upper = () =>
			a.action("upper", {
				pre: (args, name) => {
					for (let i = args.indexOf(`--${name}`); i >= 0; i = args.indexOf(`--${name}`, i + 1)) {
						const next = args[i + 1];
						if (typeof next === "string" && !next.startsWith("-")) args[i + 1] = next.toUpperCase();
					}
				},
			});
		const list = () =>
			a.transformation("list", (argv, name) => {
				const value = argv[name];
				if (typeof value === "string") argv[name] = value.split(",");
			});
		const config = a.schema({ foo: a.pipe(a.string(), list(), upper()) });

		expect(fn(config, ["--foo", "a,b"])).toEqual({ _: [], foo: ["A", "B"] });
		expect(fn(config, ["--foo", "a,b", "--", "--foo", "c"])).toEqual({ _: ["--foo", "c"], foo: ["A", "B"] });
		expect(fn(config, ["--other"])).toEqual({ _: [], other: true });
	});

	test("multiple still behaves as builtin flag", () => {
		const config = a.schema({ tags: a.pipe(a.string(), a.multiple()) });
		expect(fn(config, ["--tags", "a", "--tags", "b"])).toEqual({ _: [], tags: ["a", "b"] });
		expect(fn(a.schema({ b: a.pipe(a.boolean()) }), ["--b"])).toEqual({ _: [], b: true });
	});
});
