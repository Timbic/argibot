import { expect, test } from "vitest";
import * as a from "~/index";

test("boolean and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = a.guard((arg: unknown) => unknown.push(arg));

	const aliased = ["-h", "true", "--derp", "true"];
	const regular = ["--herp", "true", "-d", "true"];
	const schema = a.schema({
		herp: a.pipe(a.boolean(), a.alias("h")),
	});

	a.parse(schema, aliased, unknownFn);
	a.parse(schema, regular, unknownFn);

	expect(unknown).toEqual(["--derp", "--d"]);
});

test("string and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = a.guard((arg: unknown) => unknown.push(arg));

	const aliased = ["-h", "hello", "--derp", "goodbye"];
	const regular = ["--herp", "hello", "-d", "moon"];
	const schema = a.schema({
		herp: a.pipe(a.string(), a.alias("h")),
	});

	a.parse(schema, aliased, unknownFn);
	a.parse(schema, regular, unknownFn);

	expect(unknown).toEqual(["--derp", "--d"]);
});

test("default and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = a.guard((arg: unknown) => unknown.push(arg));

	const aliased = ["-h", "hello"];
	const regular = ["--herp", "hello"];
	const schema = a.schema({
		herp: a.pipe(a.string(), a.fallback("bar"), a.alias("h")),
	});

	a.parse(schema, aliased, unknownFn);
	a.parse(schema, regular, unknownFn);

	expect(unknown).toEqual([]);
});

test("accepts a custom token handler without guard()", () => {
	const schema = a.schema({
		herp: a.pipe(a.string(), a.alias("h")),
	});

	const seen: string[] = [];
	const handler: a.UnknownHandler = (tokens, options) => {
		for (const token of tokens) if (token.kind === "option" && !(token.name in options)) seen.push(token.rawName);
	};
	a.parse(schema, ["-h", "hello", "--derp", "goodbye"], handler);
	expect(seen).toEqual(["--derp"]);

	const inline: string[] = [];
	a.parse(schema, ["--herp", "hello", "-d"], (tokens, options) => {
		for (const token of tokens) if (token.kind === "option" && !(token.name in options)) inline.push(token.rawName);
	});
	expect(inline).toEqual(["--d"]);
});
