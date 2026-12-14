import { expect, test } from "vitest";
import * as a from "~/argi.ts";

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

	expect(unknown).toEqual(["--derp", "-d"]);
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

	expect(unknown).toEqual(["--derp", "-d"]);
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
