import { describe, expect, test } from "vitest";
import * as a from "~/index";
import { methods, run } from "./run.ts";

describe.each(methods)("%s / traditional unknown flags", (method) => {
	const fn = run(method);

	test("should parse long flags with attached values", () => {
		expect(fn(undefined, ["--username=alice", "loose"])).toEqual({
			username: "alice",
			_: ["loose"],
		});
		expect(fn(undefined, ["--offset=-123"])).toEqual({
			offset: "-123",
			_: [],
		});
		expect(fn(undefined, ["--count=0"])).toEqual({
			count: "0",
			_: [],
		});
	});

	test("should keep the last repeated unknown flag value", () => {
		expect(fn(undefined, ["--tag=first", "--tag=last"])).toEqual({
			tag: "last",
			_: [],
		});
	});

	test("should not consume the following token for bare long flags", () => {
		expect(fn(undefined, ["--token", "secret"])).toEqual({
			token: true,
			_: ["secret"],
		});
		expect(fn(undefined, ["--enabled"])).toEqual({
			enabled: true,
			_: [],
		});
	});

	test("should split short clusters per character", () => {
		expect(fn(undefined, ["-fast", "yay"])).toEqual({
			f: true,
			a: true,
			s: true,
			t: true,
			_: ["yay"],
		});
	});

	test("should treat single short flags as booleans without consuming the following token", () => {
		expect(fn(undefined, ["-w", "great"])).toEqual({
			w: true,
			_: ["great"],
		});
		expect(fn(undefined, ["-x"])).toEqual({
			x: true,
			_: [],
		});
	});

	test("should negate unknown long flags with --no-", () => {
		expect(fn(undefined, ["--no-muted"])).toEqual({
			muted: false,
			_: [],
		});
	});

	test("should treat tokens after -- as positional verbatim", () => {
		expect(fn(undefined, ["--enabled", "--", "--after-terminator", "trailing"])).toEqual({
			enabled: true,
			_: ["--after-terminator", "trailing"],
		});
		expect(fn(undefined, ["--", "--"])).toEqual({
			_: ["--"],
		});
	});
});

describe.each(methods)("%s / negated flags (--no-)", (method) => {
	const fn = run(method);

	test("should negate unknown flags without consuming the following token", () => {
		expect(fn(undefined, ["--no-color"])).toEqual({
			color: false,
			_: [],
		});
		expect(fn(undefined, ["--no-color", "blue"])).toEqual({
			color: false,
			_: ["blue"],
		});
	});

	test("should handle incorrect --no forms", () => {
		expect(fn(undefined, ["--no-"])).toEqual({
			"": false,
			"_": [],
		});
		expect(fn(undefined, ["--no"])).toEqual({
			no: true,
			_: [],
		});
		expect(fn(undefined, ["--no--color"])).toEqual({
			"-color": false,
			"_": [],
		});
		expect(fn(undefined, ["--NO-color"])).toEqual({
			"NO-color": true,
			"_": [],
		});
	});

	test("should not treat attached values on --no- as negation", () => {
		expect(fn(undefined, ["--no-color=red"])).toEqual({
			"no-color": "red",
			"_": [],
		});
		expect(fn(undefined, ["--no-color="])).toEqual({
			"no-color": "",
			"_": [],
		});
	});

	test("should negate declared string() flags to boolean false without consuming the following token", () => {
		const stringSchema = a.schema({ username: a.pipe(a.string()) });
		expect(fn(stringSchema, ["--no-username"])).toEqual({
			username: false,
			_: [],
		});
		expect(fn(stringSchema, ["--no-username", "alice"])).toEqual({
			username: false,
			_: ["alice"],
		});
	});

	test("should not negate declared string() flags with attached values", () => {
		const stringSchema = a.schema({ username: a.pipe(a.string()) });
		expect(fn(stringSchema, ["--no-username=alice"])).toEqual({
			"no-username": "alice",
			"_": [],
		});
	});

	test("should negate declared boolean() flags", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(fn(booleanSchema, ["--no-enabled"])).toEqual({
			enabled: false,
			_: [],
		});
		expect(fn(booleanSchema, ["--enabled"])).toEqual({
			enabled: true,
			_: [],
		});
	});

	test("should not consume the following token after a negated boolean() flag", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(fn(booleanSchema, ["--no-enabled", "yes"])).toEqual({
			enabled: false,
			_: ["yes"],
		});
	});

	test("should treat attached values on negated boolean() flags as literal no- keys", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(fn(booleanSchema, ["--no-enabled=true"])).toEqual({
			"no-enabled": "true",
			"_": [],
		});
		expect(fn(booleanSchema, ["--no-enabled=false"])).toEqual({
			"no-enabled": "false",
			"_": [],
		});
	});
});

describe.each(methods)("%s / short clusters", (method) => {
	const fn = run(method);

	test("should split unknown clusters per character and leave following tokens positional", () => {
		expect(fn(undefined, ["-xyz", "val"])).toEqual({
			x: true,
			y: true,
			z: true,
			_: ["val"],
		});
	});

	test("should explode =value inside unknown clusters per character", () => {
		expect(fn(undefined, ["-bz=bar"])).toEqual({
			"b": true,
			"z": true,
			"=": true,
			"a": true,
			"r": true,
			"_": [],
		});
	});

	test("should set defined boolean flags in a cluster", () => {
		const bools = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			force: a.pipe(a.boolean(), a.alias("f")),
		});
		expect(fn(bools, ["-vf"])).toEqual({
			verbose: true,
			force: true,
			v: true,
			f: true,
			_: [],
		});
	});

	test("should include unknown characters in defined boolean clusters", () => {
		const bools = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			force: a.pipe(a.boolean(), a.alias("f")),
		});
		expect(fn(bools, ["-vfx"])).toEqual({
			verbose: true,
			force: true,
			v: true,
			f: true,
			x: true,
			_: [],
		});
		expect(fn(bools, ["-vx", "val"])).toEqual({
			verbose: true,
			v: true,
			x: true,
			_: ["val"],
		});
	});

	test("should give the following token to a defined string() last cluster character", () => {
		const mixed = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			output: a.pipe(a.string(), a.alias("o")),
		});
		expect(fn(mixed, ["-vo", "report.txt"])).toEqual({
			verbose: true,
			output: "report.txt",
			v: true,
			o: "report.txt",
			_: [],
		});
	});

	test("should keep the = in attached values of a defined string() last cluster character", () => {
		const mixed = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			output: a.pipe(a.string(), a.alias("o")),
		});
		expect(fn(mixed, ["-vo=report.txt"])).toEqual({
			verbose: true,
			output: "=report.txt",
			v: true,
			o: "=report.txt",
			_: [],
		});
	});

	test("should greedily take the rest of the token for string() flags mid-cluster", () => {
		const mixed = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			output: a.pipe(a.string(), a.alias("o")),
		});
		expect(fn(mixed, ["-ov", "report.txt"])).toEqual({
			output: "v",
			o: "v",
			_: ["report.txt"],
		});
		expect(fn(mixed, ["-oz", "report.txt"])).toEqual({
			output: "z",
			o: "z",
			_: ["report.txt"],
		});
	});

	test("should handle defined boolean plus string clusters with the string last", () => {
		const boolAndString = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			foo: a.pipe(a.string(), a.alias("f")),
		});
		expect(fn(boolAndString, ["-vf", "hello"])).toEqual({
			verbose: true,
			foo: "hello",
			v: true,
			f: "hello",
			_: [],
		});
	});

	test("should lose a defined boolean after a greedy string() first in a cluster", () => {
		const boolAndString = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			foo: a.pipe(a.string(), a.alias("f")),
		});
		expect(fn(boolAndString, ["-fv", "hello"])).toEqual({
			foo: "v",
			f: "v",
			_: ["hello"],
		});
	});
});

describe.each(methods)("%s / edge cases without a schema", (method) => {
	const fn = run(method);

	test("should return only positionals with no arguments", () => {
		expect(fn()).toEqual({ _: [] });
		expect(fn(undefined, [])).toEqual({ _: [] });
	});

	test("should treat empty and whitespace-only strings as positional", () => {
		expect(fn(undefined, [""])).toEqual({ _: [""] });
		expect(fn(undefined, ["  ", "  "])).toEqual({ _: ["  ", "  "] });
	});

	test("should split slashes into per-character flags (no slash breaks)", () => {
		expect(fn(undefined, ["-I/foo/bar"])).toEqual({
			"I": true,
			"/": true,
			"f": true,
			"o": true,
			"b": true,
			"a": true,
			"r": true,
			"_": [],
		});
		expect(fn(undefined, ["-xyz/foo"])).toEqual({
			"x": true,
			"y": true,
			"z": true,
			"/": true,
			"f": true,
			"o": true,
			"_": [],
		});
	});

	test("should handle malformed dash tokens", () => {
		expect(fn(undefined, ["-"])).toEqual({ _: ["-"] });
		expect(fn(undefined, ["-=x"])).toEqual({ "=": true, "x": true, "_": [] });
		expect(fn(undefined, ["---foo"])).toEqual({ "-foo": true, "_": [] });
	});

	test("should keep dotted names as flat keys", () => {
		expect(fn(undefined, ["--foo.bar", "3"])).toEqual({
			"foo.bar": true,
			"_": ["3"],
		});
	});

	test("should keep newlines in attached values", () => {
		expect(fn(undefined, ["--s=X\nX"])).toEqual({ s: "X\nX", _: [] });
	});

	test("should not consume separate unknown short values containing newlines", () => {
		expect(fn(undefined, ["-s", "X\nX"])).toEqual({ s: true, _: ["X\nX"] });
	});

	test("should pass through non-string tokens untouched", () => {
		expect(fn(undefined, [1234] as unknown as string[])).toEqual({ _: [1234] });
		expect(fn(undefined, ["--x", 567] as unknown as string[])).toEqual({ x: true, _: [567] });
		expect(fn(undefined, [true] as unknown as string[])).toEqual({ _: [true] });
	});

	test("should throw on null and undefined tokens", () => {
		expect(() => fn(undefined, [null] as unknown as string[])).toThrow(TypeError);
		expect(() => fn(undefined, [undefined] as unknown as string[])).toThrow(TypeError);
	});

	test("should split astral cluster characters into UTF-16 surrogate halves", () => {
		expect(fn(undefined, ["-a\uD83D\uDE00b"])).toEqual({
			"a": true,
			"\uD83D": true,
			"\uDE00": true,
			"b": true,
			"_": [],
		});
	});

	test("should drop __proto__ flags but keep constructor and toString", () => {
		expect(fn(undefined, ["--__proto__=x"])).toEqual({ _: [] });
		expect(fn(undefined, ["--__proto__"])).toEqual({ _: [] });
		expect(fn(undefined, ["--constructor=x"])).toEqual({ constructor: "x", _: [] });
		expect(fn(undefined, ["--toString"])).toEqual({ toString: true, _: [] });
	});

	test("should handle empty long names and multiple equals signs", () => {
		expect(fn(undefined, ["--=x"])).toEqual({ "=x": true, "_": [] });
		expect(fn(undefined, ["--foo=bar=baz"])).toEqual({ foo: "bar=baz", _: [] });
	});

	test("should treat negative-number-like tokens as flags", () => {
		expect(fn(undefined, ["-5"])).toEqual({ "5": true, "_": [] });
		expect(fn(undefined, ["--5"])).toEqual({ "5": true, "_": [] });
	});

	test("should collapse repeated cluster characters to a single true", () => {
		expect(fn(undefined, ["-vvv"])).toEqual({ v: true, _: [] });
	});

	test("should treat leading-space tokens as positional and spaces inside long names as part of the name", () => {
		expect(fn(undefined, [" --foo"])).toEqual({ _: [" --foo"] });
		expect(fn(undefined, ["--foo bar"])).toEqual({ "foo bar": true, "_": [] });
	});

	test("should treat triple dash alone as a flag named -", () => {
		expect(fn(undefined, ["---"])).toEqual({ "-": true, "_": [] });
	});

	test("should treat the terminator as a literal attached value", () => {
		expect(fn(undefined, ["--s=--"])).toEqual({ s: "--", _: [] });
	});

	test("should support non-ASCII long names and values", () => {
		expect(fn(undefined, ["--caf\u00e9=\uD83D\uDE00"])).toEqual({
			"caf\u00e9": "\uD83D\uDE00",
			"_": [],
		});
	});
});
