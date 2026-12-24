import { describe, expect, test } from "vitest";
import * as a from "~/index";

describe("traditional unknown flags", () => {
	test("should parse long flags with attached values", () => {
		expect(a.parse(undefined, ["--username=alice", "loose"])).toEqual({
			username: "alice",
			_: ["loose"],
		});
		expect(a.parse(undefined, ["--offset=-123"])).toEqual({
			offset: "-123",
			_: [],
		});
		expect(a.parse(undefined, ["--count=0"])).toEqual({
			count: "0",
			_: [],
		});
	});

	test("should keep the last repeated unknown flag value", () => {
		expect(a.parse(undefined, ["--tag=first", "--tag=last"])).toEqual({
			tag: "last",
			_: [],
		});
	});

	test("should not consume the following token for bare long flags", () => {
		expect(a.parse(undefined, ["--token", "secret"])).toEqual({
			token: true,
			_: ["secret"],
		});
		expect(a.parse(undefined, ["--enabled"])).toEqual({
			enabled: true,
			_: [],
		});
	});

	test("should split short clusters per character", () => {
		expect(a.parse(undefined, ["-fast", "yay"])).toEqual({
			f: true,
			a: true,
			s: true,
			t: true,
			_: ["yay"],
		});
	});

	test("should treat single short flags as booleans without consuming the following token", () => {
		expect(a.parse(undefined, ["-w", "great"])).toEqual({
			w: true,
			_: ["great"],
		});
		expect(a.parse(undefined, ["-x"])).toEqual({
			x: true,
			_: [],
		});
	});

	test("should negate unknown long flags with --no-", () => {
		expect(a.parse(undefined, ["--no-muted"])).toEqual({
			muted: false,
			_: [],
		});
	});

	test("should treat tokens after -- as positional verbatim", () => {
		expect(a.parse(undefined, ["--enabled", "--", "--after-terminator", "trailing"])).toEqual({
			enabled: true,
			_: ["--after-terminator", "trailing"],
		});
		expect(a.parse(undefined, ["--", "--"])).toEqual({
			_: ["--"],
		});
	});
});

describe("negated flags (--no-)", () => {
	test("should negate unknown flags without consuming the following token", () => {
		expect(a.parse(undefined, ["--no-color"])).toEqual({
			color: false,
			_: [],
		});
		expect(a.parse(undefined, ["--no-color", "blue"])).toEqual({
			color: false,
			_: ["blue"],
		});
	});

	test("should handle incorrect --no forms", () => {
		expect(a.parse(undefined, ["--no-"])).toEqual({
			"": false,
			"_": [],
		});
		expect(a.parse(undefined, ["--no"])).toEqual({
			no: true,
			_: [],
		});
		expect(a.parse(undefined, ["--no--color"])).toEqual({
			"-color": false,
			"_": [],
		});
		expect(a.parse(undefined, ["--NO-color"])).toEqual({
			"NO-color": true,
			"_": [],
		});
	});

	test("should not treat attached values on --no- as negation", () => {
		expect(a.parse(undefined, ["--no-color=red"])).toEqual({
			"no-color": "red",
			"_": [],
		});
		expect(a.parse(undefined, ["--no-color="])).toEqual({
			"no-color": "",
			"_": [],
		});
	});

	test("should negate declared string() flags to boolean false without consuming the following token", () => {
		const stringSchema = a.schema({ username: a.pipe(a.string()) });
		expect(a.parse(stringSchema, ["--no-username"])).toEqual({
			username: false,
			_: [],
		});
		expect(a.parse(stringSchema, ["--no-username", "alice"])).toEqual({
			username: false,
			_: ["alice"],
		});
	});

	test("should not negate declared string() flags with attached values", () => {
		const stringSchema = a.schema({ username: a.pipe(a.string()) });
		expect(a.parse(stringSchema, ["--no-username=alice"])).toEqual({
			"no-username": "alice",
			"_": [],
		});
	});

	test("should negate declared boolean() flags", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(a.parse(booleanSchema, ["--no-enabled"])).toEqual({
			enabled: false,
			_: [],
		});
		expect(a.parse(booleanSchema, ["--enabled"])).toEqual({
			enabled: true,
			_: [],
		});
	});

	test("should not consume the following token after a negated boolean() flag", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(a.parse(booleanSchema, ["--no-enabled", "yes"])).toEqual({
			enabled: false,
			_: ["yes"],
		});
	});

	test("should treat attached values on negated boolean() flags as literal no- keys", () => {
		const booleanSchema = a.schema({ enabled: a.pipe(a.boolean()) });
		expect(a.parse(booleanSchema, ["--no-enabled=true"])).toEqual({
			"no-enabled": "true",
			"_": [],
		});
		expect(a.parse(booleanSchema, ["--no-enabled=false"])).toEqual({
			"no-enabled": "false",
			"_": [],
		});
	});
});

describe("short clusters", () => {
	test("should split unknown clusters per character and leave following tokens positional", () => {
		expect(a.parse(undefined, ["-xyz", "val"])).toEqual({
			x: true,
			y: true,
			z: true,
			_: ["val"],
		});
	});

	test("should explode =value inside unknown clusters per character", () => {
		expect(a.parse(undefined, ["-bz=bar"])).toEqual({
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
		expect(a.parse(bools, ["-vf"])).toEqual({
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
		expect(a.parse(bools, ["-vfx"])).toEqual({
			verbose: true,
			force: true,
			v: true,
			f: true,
			x: true,
			_: [],
		});
		expect(a.parse(bools, ["-vx", "val"])).toEqual({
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
		expect(a.parse(mixed, ["-vo", "report.txt"])).toEqual({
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
		expect(a.parse(mixed, ["-vo=report.txt"])).toEqual({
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
		expect(a.parse(mixed, ["-ov", "report.txt"])).toEqual({
			output: "v",
			o: "v",
			_: ["report.txt"],
		});
		expect(a.parse(mixed, ["-oz", "report.txt"])).toEqual({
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
		expect(a.parse(boolAndString, ["-vf", "hello"])).toEqual({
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
		expect(a.parse(boolAndString, ["-fv", "hello"])).toEqual({
			foo: "v",
			f: "v",
			_: ["hello"],
		});
	});
});

describe("edge cases without a schema", () => {
	test("should return only positionals with no arguments", () => {
		expect(a.parse()).toEqual({ _: [] });
		expect(a.parse(undefined, [])).toEqual({ _: [] });
	});

	test("should treat empty and whitespace-only strings as positional", () => {
		expect(a.parse(undefined, [""])).toEqual({ _: [""] });
		expect(a.parse(undefined, ["  ", "  "])).toEqual({ _: ["  ", "  "] });
	});

	test("should split slashes into per-character flags (no slash breaks)", () => {
		expect(a.parse(undefined, ["-I/foo/bar"])).toEqual({
			"I": true,
			"/": true,
			"f": true,
			"o": true,
			"b": true,
			"a": true,
			"r": true,
			"_": [],
		});
		expect(a.parse(undefined, ["-xyz/foo"])).toEqual({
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
		expect(a.parse(undefined, ["-"])).toEqual({ _: ["-"] });
		expect(a.parse(undefined, ["-=x"])).toEqual({ "=": true, "x": true, "_": [] });
		expect(a.parse(undefined, ["---foo"])).toEqual({ "-foo": true, "_": [] });
	});

	test("should keep dotted names as flat keys", () => {
		expect(a.parse(undefined, ["--foo.bar", "3"])).toEqual({
			"foo.bar": true,
			"_": ["3"],
		});
	});

	test("should keep newlines in attached values", () => {
		expect(a.parse(undefined, ["--s=X\nX"])).toEqual({ s: "X\nX", _: [] });
	});

	test("should not consume separate unknown short values containing newlines", () => {
		expect(a.parse(undefined, ["-s", "X\nX"])).toEqual({ s: true, _: ["X\nX"] });
	});

	test("should pass through non-string tokens untouched", () => {
		expect(a.parse(undefined, [1234] as unknown as string[])).toEqual({ _: [1234] });
		expect(a.parse(undefined, ["--x", 567] as unknown as string[])).toEqual({ x: true, _: [567] });
		expect(a.parse(undefined, [true] as unknown as string[])).toEqual({ _: [true] });
	});

	test("should throw on null and undefined tokens", () => {
		expect(() => a.parse(undefined, [null] as unknown as string[])).toThrow(TypeError);
		expect(() => a.parse(undefined, [undefined] as unknown as string[])).toThrow(TypeError);
	});

	test("should split astral cluster characters into UTF-16 surrogate halves", () => {
		expect(a.parse(undefined, ["-a\uD83D\uDE00b"])).toEqual({
			"a": true,
			"\uD83D": true,
			"\uDE00": true,
			"b": true,
			"_": [],
		});
	});

	test("should drop __proto__ flags but keep constructor and toString", () => {
		expect(a.parse(undefined, ["--__proto__=x"])).toEqual({ _: [] });
		expect(a.parse(undefined, ["--__proto__"])).toEqual({ _: [] });
		expect(a.parse(undefined, ["--constructor=x"])).toEqual({ constructor: "x", _: [] });
		expect(a.parse(undefined, ["--toString"])).toEqual({ toString: true, _: [] });
	});

	test("should handle empty long names and multiple equals signs", () => {
		expect(a.parse(undefined, ["--=x"])).toEqual({ "=x": true, "_": [] });
		expect(a.parse(undefined, ["--foo=bar=baz"])).toEqual({ foo: "bar=baz", _: [] });
	});

	test("should treat negative-number-like tokens as flags", () => {
		expect(a.parse(undefined, ["-5"])).toEqual({ "5": true, "_": [] });
		expect(a.parse(undefined, ["--5"])).toEqual({ "5": true, "_": [] });
	});

	test("should collapse repeated cluster characters to a single true", () => {
		expect(a.parse(undefined, ["-vvv"])).toEqual({ v: true, _: [] });
	});

	test("should treat leading-space tokens as positional and spaces inside long names as part of the name", () => {
		expect(a.parse(undefined, [" --foo"])).toEqual({ _: [" --foo"] });
		expect(a.parse(undefined, ["--foo bar"])).toEqual({ "foo bar": true, "_": [] });
	});

	test("should treat triple dash alone as a flag named -", () => {
		expect(a.parse(undefined, ["---"])).toEqual({ "-": true, "_": [] });
	});

	test("should treat the terminator as a literal attached value", () => {
		expect(a.parse(undefined, ["--s=--"])).toEqual({ s: "--", _: [] });
	});

	test("should support non-ASCII long names and values", () => {
		expect(a.parse(undefined, ["--caf\u00e9=\uD83D\uDE00"])).toEqual({
			"caf\u00e9": "\uD83D\uDE00",
			"_": [],
		});
	});
});
