import { describe, expect, test } from "vitest";
import * as a from "~/index";
import { methods, run } from "./run.ts";

describe.each(methods)("%s / string() flags", (method) => {
	const fn = run(method);

	const schema = a.schema({ username: a.pipe(a.string()) });

	test("should produce a bare string spec", () => {
		expect(a.string()).toEqual({ type: "string" });
		expect(a.pipe(a.string())).toEqual({ type: "string" });
		expect(Object.keys(a.pipe(a.string()))).toEqual(["type"]);
		expect(schema.options).toEqual({ username: { type: "string" } });
	});

	test("should parse separate and attached values", () => {
		expect(fn(schema, ["--username", "alice"])).toEqual({
			username: "alice",
			_: [],
		});
		expect(fn(schema, ["--username=alice"])).toEqual({
			username: "alice",
			_: [],
		});
		expect(fn(schema, ["--username="])).toEqual({
			username: "",
			_: [],
		});
	});

	test("should yield the empty string for a bare flag", () => {
		expect(fn(schema, ["--username"])).toEqual({
			username: "",
			_: [],
		});
	});

	test("should not consume a following dash-led token as the value", () => {
		expect(fn(schema, ["--username", "-42"])).toEqual({
			"username": "",
			"4": true,
			"2": true,
			"_": [],
		});
		expect(fn(schema, ["--username", "--", "pos"])).toEqual({
			username: "",
			_: ["pos"],
		});
	});

	test("should keep the last repeated flag value", () => {
		expect(fn(schema, ["--username", "alice", "--username", "bob"])).toEqual({
			username: "bob",
			_: [],
		});
	});

	test("should be omitted when absent and not filled by positionals", () => {
		expect(fn(schema, [])).toEqual({ _: [] });
		expect(fn(schema, ["alice"])).toEqual({ _: ["alice"] });
	});

	test("should keep numeric-looking values as strings", () => {
		const numeric = fn(schema, ["--username", "007"]);
		expect(numeric).toEqual({ username: "007", _: [] });
		expect(typeof numeric.username).toBe("string");
	});

	test("should act as its own short for single-character names", () => {
		const single = a.schema({ u: a.pipe(a.string()) });
		expect(fn(single, ["-u", "alice"])).toEqual({ u: "alice", _: [] });
		expect(fn(single, ["--u", "alice"])).toEqual({ u: "alice", _: [] });
	});
});

describe.each(methods)("%s / boolean() flags", (method) => {
	const fn = run(method);

	const schema = a.schema({ verbose: a.pipe(a.boolean()) });

	test("should produce a spec with only the coercion post-processor (protection lives in parse())", () => {
		expect(Object.keys(a.pipe(a.boolean()))).toEqual(["type", "post"]);
	});

	test("should be true for a bare flag", () => {
		expect(fn(schema, ["--verbose"])).toEqual({ verbose: true, _: [] });
	});

	test("should coerce attached values to false only for case-insensitive false", () => {
		expect(fn(schema, ["--verbose=false"])).toEqual({ verbose: false, _: [] });
		expect(fn(schema, ["--verbose=FALSE"])).toEqual({ verbose: false, _: [] });
		expect(fn(schema, ["--verbose=anything"])).toEqual({ verbose: true, _: [] });
	});

	test("should consume separate values and coerce them the same way", () => {
		expect(fn(schema, ["--verbose", "false"])).toEqual({ verbose: false, _: [] });
		expect(fn(schema, ["--verbose", "FALSE"])).toEqual({ verbose: false, _: [] });
		expect(fn(schema, ["--verbose", "rest"])).toEqual({ verbose: true, _: [] });
	});

	test("should be false for the negated form", () => {
		expect(fn(schema, ["--no-verbose"])).toEqual({ verbose: false, _: [] });
	});

	test("should be omitted when absent", () => {
		expect(fn(schema, [])).toEqual({ _: [] });
	});

	test("should keep the last repeated value, including negations", () => {
		expect(fn(schema, ["--verbose", "--no-verbose"])).toEqual({ verbose: false, _: [] });
	});

	test("should not consume a following dash-led token", () => {
		expect(fn(schema, ["--verbose", "--other"])).toEqual({ verbose: true, other: true, _: [] });
		expect(fn(schema, ["--verbose", "--", "pos"])).toEqual({ verbose: true, _: ["pos"] });
	});
});

describe.each(methods)("%s / number() transformation", (method) => {
	const fn = run(method);

	const schema = a.schema({ count: a.pipe(a.string(), a.number()) });

	test("should convert numeric strings to numbers", () => {
		expect(fn(schema, ["--count", "42"])).toEqual({ count: 42, _: [] });
		expect(fn(schema, ["--count=42.5"])).toEqual({ count: 42.5, _: [] });
		expect(fn(schema, ["--count=-42"])).toEqual({ count: -42, _: [] });
		expect(fn(schema, ["--count", "0x10"])).toEqual({ count: 16, _: [] });
		expect(fn(schema, ["--count", "1e3"])).toEqual({ count: 1000, _: [] });
		expect(fn(schema, ["--count", "0"])).toEqual({ count: 0, _: [] });
	});

	test("should leave non-numeric strings unchanged", () => {
		expect(fn(schema, ["--count", "10f"])).toEqual({ count: "10f", _: [] });
	});

	test("should convert a bare flag (empty string from string()) to 0", () => {
		expect(fn(schema, ["--count"])).toEqual({ count: 0, _: [] });
	});

	test("should not consume a separate dash-led token", () => {
		expect(fn(schema, ["--count", "-42"])).toEqual({ "count": 0, "4": true, "2": true, "_": [] });
	});

	test("should be omitted when absent", () => {
		expect(fn(schema, [])).toEqual({ _: [] });
	});

	test("should convert every collected value with multiple() and alias()", () => {
		const multi = a.schema({ count: a.pipe(a.string(), a.number(), a.multiple(), a.alias("c")) });
		expect(fn(multi, ["-c", "1", "-c", "x", "--count=3"])).toEqual({
			count: [1, "x", 3],
			c: [1, "x", 3],
			_: [],
		});
	});
});

describe.each(methods)("%s / multiple() action", (method) => {
	const fn = run(method);

	test("should add the multiple option field to the spec", () => {
		expect(a.pipe(a.string(), a.multiple())).toEqual({ type: "string", multiple: true });
	});

	test("should collect repeated flags into an array, separate or attached", () => {
		const schema = a.schema({ tag: a.pipe(a.string(), a.multiple()) });
		expect(fn(schema, ["--tag", "a", "--tag", "b"])).toEqual({ tag: ["a", "b"], _: [] });
		expect(fn(schema, ["--tag=a", "--tag=b"])).toEqual({ tag: ["a", "b"], _: [] });
	});

	test("should wrap a single occurrence in an array", () => {
		const schema = a.schema({ tag: a.pipe(a.string(), a.multiple()) });
		expect(fn(schema, ["--tag", "a"])).toEqual({ tag: ["a"], _: [] });
	});

	test("should be omitted when absent (no empty array)", () => {
		const schema = a.schema({ tag: a.pipe(a.string(), a.multiple()) });
		expect(fn(schema, [])).toEqual({ _: [] });
	});

	test("should collect coerced boolean values", () => {
		const bools = a.schema({ flag: a.pipe(a.boolean(), a.multiple()) });
		expect(fn(bools, ["--flag", "false", "--flag", "true"])).toEqual({ flag: [false, true], _: [] });
		expect(fn(bools, ["--flag=false", "--flag"])).toEqual({ flag: [false, true], _: [] });
	});
});

describe.each(methods)("%s / fallback() action", (method) => {
	const fn = run(method);

	test("should supply the default when absent, converted by number() when combined", () => {
		const port = a.schema({ port: a.pipe(a.string(), a.number(), a.fallback("3000")) });
		expect(fn(port, [])).toEqual({ port: 3000, _: [] });
	});

	test("should prefer a present value over the fallback", () => {
		const port = a.schema({ port: a.pipe(a.string(), a.number(), a.fallback("3000")) });
		expect(fn(port, ["--port", "8080"])).toEqual({ port: 8080, _: [] });
	});

	test("should treat a bare flag as present, overriding the fallback", () => {
		const port = a.schema({ port: a.pipe(a.string(), a.number(), a.fallback("3000")) });
		expect(fn(port, ["--port"])).toEqual({ port: 0, _: [] });
	});

	test("should supply a boolean fallback that negation can override", () => {
		const enabled = a.schema({ enabled: a.pipe(a.boolean(), a.fallback(true)) });
		expect(fn(enabled, [])).toEqual({ enabled: true, _: [] });
		expect(fn(enabled, ["--no-enabled"])).toEqual({ enabled: false, _: [] });
	});

	test("should supply an array fallback for multiple() and replace it wholesale when present", () => {
		const tags = a.schema({ tags: a.pipe(a.string(), a.multiple(), a.fallback(["x"])) });
		expect(fn(tags, [])).toEqual({ tags: ["x"], _: [] });
		expect(fn(tags, ["--tags", "a"])).toEqual({ tags: ["a"], _: [] });
	});
});

describe.each(methods)("%s / alias() action", (method) => {
	const fn = run(method);

	const schema = a.schema({
		foo: a.pipe(a.string(), a.alias("f")),
		verbose: a.pipe(a.boolean(), a.alias("v")),
	});

	test("should mirror the value under both the long name and the short key", () => {
		expect(fn(schema, ["-f", "bar"])).toEqual({ foo: "bar", f: "bar", _: [] });
		expect(fn(schema, ["--foo", "bar"])).toEqual({ foo: "bar", f: "bar", _: [] });
		expect(fn(schema, ["-v", "false"])).toEqual({ verbose: false, v: false, _: [] });
	});

	test("should not treat the single-char long form as an alias", () => {
		expect(fn(schema, ["--f", "bar"])).toEqual({ f: true, _: ["bar"] });
	});

	test("should omit both keys when absent", () => {
		expect(fn(schema, [])).toEqual({ _: [] });
	});

	test("should mirror fallbacks under the alias too", () => {
		const withFallback = a.schema({ foo: a.pipe(a.string(), a.alias("f"), a.fallback("def")) });
		expect(fn(withFallback, [])).toEqual({ foo: "def", f: "def", _: [] });
		expect(fn(withFallback, ["-f=x"])).toEqual({ foo: "x", f: "x", _: [] });
	});
});
