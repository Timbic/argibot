import { expect, expectTypeOf, test } from "vitest";
import {
	action,
	alias,
	boolean,
	flagType,
	multiple,
	parse,
	pipe,
	schema,
	string,
	transformation,
	type InferOutput,
	type Transformation,
	type UnknownHandler,
} from "../src/index.ts";

// A finicky consumer exercising extension points through the public API only.

test("custom string type with multiple+default descriptor", () => {
	const seen: string[] = [];
	const shoutList = () =>
		flagType("string", {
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
	const config = schema({ foo: pipe(shoutList(), alias("s")) });
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["-s", "a", "-s", "b"]);
	expectTypeOf(argv.foo).toEqualTypeOf<string[]>();
	expectTypeOf(argv.s).toEqualTypeOf<string[]>();
	expect(argv).toEqual({ _: [], foo: ["A", "B"], s: ["A", "B"] });
	expect(parse<Out>(config, [])).toEqual({ _: [], foo: ["D"], s: ["D"] });
	expect(seen).toEqual(["foo", "foo"]);
});

test("custom boolean type with default descriptor", () => {
	const loudBool = () =>
		flagType("boolean", {
			default: true,
			post: (argv, name) => {
				argv[name] = argv[name] !== false;
			},
		});
	const config = schema({ flag: pipe(loudBool()) });
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, []);
	expectTypeOf(argv.flag).toEqualTypeOf<boolean>();
	expect(argv).toEqual({ _: [], flag: true });
});

test("custom action descriptor carries multiple and default into inference", () => {
	const many = () =>
		action("many", {
			multiple: true,
			post: (argv, name) => {
				const value = argv[name];
				if (Array.isArray(value)) argv[name] = value.map((v) => String(v).toUpperCase());
			},
		});
	const withDef = () =>
		action("withDef", {
			default: "x",
			post: (argv, name) => {
				argv[name] = `${String(argv[name] ?? "")}!`;
			},
		});
	const config = schema({
		tags: pipe(string(), many()),
		label: pipe(string(), withDef()),
	});
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["--tags", "a", "--tags", "b"]);
	expectTypeOf(argv.tags).toEqualTypeOf<string[] | undefined>();
	expectTypeOf(argv.label).toEqualTypeOf<string>();
	expect(argv).toEqual({ _: [], tags: ["A", "B"], label: "x!" });
});

test("alias clone via action() gets short key inference", () => {
	const rename = () =>
		action("alias", {
			short: "z",
			post: (argv, name, short) => {
				if (argv[name] !== undefined) argv[short!] = argv[name];
			},
		});
	const config = schema({ foo: pipe(string(), rename()) });
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["-z", "abc"]);
	expectTypeOf(argv.z).toEqualTypeOf<string | undefined>();
	expect(argv).toEqual({ _: [], foo: "abc", z: "abc" });
});

test("custom payload transformation participates in output inference", () => {
	const date = () =>
		transformation("date", (argv, name) => {
			argv[name] = new Date(argv[name] as string);
		}) as unknown as Transformation<"date", Date>;
	const config = schema({ when: pipe(string(), date()) });
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["--when", "2024-01-02"]);
	expectTypeOf(argv.when).toEqualTypeOf<Date | undefined>();
	expect(argv.when).toBeInstanceOf(Date);
	expect(argv.when?.toISOString().startsWith("2024-01-02")).toBe(true);

	const iso = () =>
		transformation("iso", (argv, name) => {
			argv[name] = (argv[name] as Date).toISOString();
		}) as unknown as Transformation<"iso", string>;
	const chained = schema({ when: pipe(string(), date(), iso()) });
	type ChainedOut = InferOutput<typeof chained>;
	const chainedArgv = parse<ChainedOut>(chained, ["--when", "2024-01-02"]);
	expectTypeOf(chainedArgv.when).toEqualTypeOf<string | undefined>();
	expect(chainedArgv.when?.startsWith("2024-01-02")).toBe(true);
});

test("standalone handler helpers can name token types via Parameters<UnknownHandler>", () => {
	const collect = (tokens: Parameters<UnknownHandler>[0], options: Parameters<UnknownHandler>[1]) => {
		const out: string[] = [];
		for (const t of tokens) if (t.kind === "option" && !(t.name in options)) out.push(t.rawName);
		return out;
	};
	const seen: string[] = [];
	parse(schema({ foo: pipe(string()) }), ["--foo", "x", "--bar"], (tokens, options) => {
		seen.push(...collect(tokens, options));
	});
	expect(seen).toEqual(["--bar"]);
});

test("short descriptor without alias does not claim a short output key", () => {
	const config = schema({ x: pipe(string(), action("shortOnly", { short: "s" })) });
	type Out = InferOutput<typeof config>;
	const argv = parse<Out>(config, ["-s", "v"]);
	expectTypeOf(argv.x).toEqualTypeOf<string | undefined>();
	// @ts-expect-error descriptor-only shorts have no alias copy processor, so no `s` key exists
	expect(argv.s).toBeUndefined();
	expect(argv).toEqual({ _: [], x: "v" });
});

test("custom preprocessor can scan tokens manually", () => {
	const upper = () =>
		action("upper", {
			pre: (args, name) => {
				for (let i = args.indexOf(`--${name}`); i >= 0; i = args.indexOf(`--${name}`, i + 1)) {
					const next = args[i + 1];
					if (typeof next === "string" && !next.startsWith("-")) args[i + 1] = next.toUpperCase();
				}
			},
		});
	const list = () =>
		transformation("list", (argv, name) => {
			const value = argv[name];
			if (typeof value === "string") argv[name] = value.split(",");
		});
	const config = schema({ foo: pipe(string(), list(), upper()) });

	expect(parse(config, ["--foo", "a,b"])).toEqual({ _: [], foo: ["A", "B"] });
	expect(parse(config, ["--foo", "a,b", "--", "--foo", "c"])).toEqual({ _: ["--foo", "c"], foo: ["A", "B"] });
	expect(parse(config, ["--other"])).toEqual({ _: [], other: true });
});

test("multiple still behaves as builtin flag", () => {
	const config = schema({ tags: pipe(string(), multiple()) });
	expect(parse(config, ["--tags", "a", "--tags", "b"])).toEqual({ _: [], tags: ["a", "b"] });
	expect(parse(schema({ b: pipe(boolean()) }), ["--b"])).toEqual({ _: [], b: true });
});
