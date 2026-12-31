import { describe, expect, test } from "vitest";
import * as a from "~/index.ts";
import { run } from "./run.ts";

// Token-stream parity harness: the run()-based suites cover argv results for
// both parsers, but only here are the tokens handed to an unknown handler
// compared. Keep this matrix focused on token shapes (inline/separate values,
// negation, clusters, terminator) across representative schemas.
const configs = [
	undefined,
	a.schema({
		bool: a.pipe(a.boolean(), a.alias("b")),
		name: a.pipe(a.string(), a.alias("n")),
		count: a.pipe(a.string(), a.number(), a.alias("c"), a.fallback("1")),
		tags: a.pipe(a.string(), a.multiple(), a.alias("t")),
	}),
	a.schema({
		"a": a.pipe(a.boolean(), a.alias("a")),
		"alpha": a.pipe(a.string(), a.alias("A")),
		"no-name": a.pipe(a.boolean()),
		"=": a.pipe(a.boolean(), a.alias("=")),
	}),
] as const;

const argSets = [
	[],
	["pos"],
	["--name", "alice"],
	["--name=alice"],
	["--name="],
	["--name"],
	["--name", "-42"],
	["--bool=false"],
	["-b", "false"],
	["--no-bool"],
	["--no-bool=false"],
	["--no-name"],
	["--no-no-name"],
	["-nalice"],
	["-n=alice"],
	["-abn", "alice"],
	["-t", "x", "--tags=y"],
	["--count=42"],
	["--unknown=value"],
	["--no-unknown"],
	["-xyz"],
	["--", "--bool", "-b"],
	["--bool", "--", "x"],
	["--=x"],
	["--=x=y"],
	["--a=b=c"],
	["--no-"],
	["--no--color"],
	["---foo"],
	["--__proto__=x"],
	["-5"],
	[1234],
	["--x", 567],
	[true],
	["--name", 42],
	["--bool", 42],
	["--", 42],
] as (string | number | boolean)[][];

// Null/undefined tokens throw a TypeError in both parsers (in protectTokens,
// before any handler runs), so they are asserted separately below.
const throwingArgSets = [[null], [undefined], ["--x", null], ["pos", undefined]] as (string | number | boolean | null | undefined)[][];

const parse = run("parse");
const browserParse = run("browserParse");

describe.each(configs)("equivalence %#", (config) => {
	test.each(argSets.map((args) => ({ args })))("$args", ({ args }) => {
		let leftTokens: readonly a.GuardToken[] = [];
		let rightTokens: readonly a.GuardToken[] = [];
		const leftUnknown: a.UnknownHandler = (tokens) => {
			leftTokens = tokens;
		};
		const rightUnknown: a.UnknownHandler = (tokens) => {
			rightTokens = tokens;
		};

		const left = parse(config, [...args] as string[], leftUnknown);
		const right = browserParse(config, [...args] as string[], rightUnknown);

		expect(right).toEqual(left);
		expect(rightTokens).toEqual(leftTokens);
	});

	test.each(throwingArgSets.map((args) => ({ args })))("$args throws in both parsers", ({ args }) => {
		expect(() => parse(config, [...args] as string[])).toThrow(TypeError);
		expect(() => browserParse(config, [...args] as string[])).toThrow(TypeError);
	});
});
