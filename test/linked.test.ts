import { describe, expect, expectTypeOf, test } from "vitest";
import * as a from "~/index";

describe("linkedString() / linkedBoolean() flags", () => {
	const strings = a.schema({
		foo: a.pipe(a.string(), a.alias("f")),
		baz: a.pipe(a.linkedString("foo")),
	});

	test("should share the value between linked flags however it is provided", () => {
		expect(a.parse(strings, ["-f", "bold"])).toEqual({ foo: "bold", f: "bold", baz: "bold", _: [] });
		expect(a.parse(strings, ["--foo", "bold"])).toEqual({ foo: "bold", f: "bold", baz: "bold", _: [] });
		expect(a.parse(strings, ["--baz", "bold"])).toEqual({ foo: "bold", f: "bold", baz: "bold", _: [] });
		expect(a.parse(strings, ["--baz=x"])).toEqual({ foo: "x", f: "x", baz: "x", _: [] });
	});

	test("should keep the last provided value when both linked flags are present", () => {
		expect(a.parse(strings, ["--foo", "a", "--baz", "b"])).toEqual({ foo: "b", f: "b", baz: "b", _: [] });
		expect(a.parse(strings, ["--baz", "b", "--foo", "a"])).toEqual({ foo: "a", f: "a", baz: "a", _: [] });
	});

	test("should omit both keys when absent and yield empty string for a bare linked flag", () => {
		expect(a.parse(strings, [])).toEqual({ _: [] });
		expect(a.parse(strings, ["--baz"])).toEqual({ foo: "", f: "", baz: "", _: [] });
	});

	test("should not consume a dash-led token after a bare linked flag", () => {
		expect(a.parse(strings, ["--baz", "-42"])).toEqual({ "foo": "", "f": "", "baz": "", "4": true, "2": true, "_": [] });
	});

	test("should inherit transformations from the root key", () => {
		const numbers = a.schema({
			count: a.pipe(a.string(), a.number()),
			copies: a.pipe(a.linkedString("count")),
		});
		expect(a.parse(numbers, ["--copies", "42"])).toEqual({ count: 42, copies: 42, _: [] });
		expect(a.parse(numbers, ["--count", "42"])).toEqual({ count: 42, copies: 42, _: [] });
	});

	test("should only copy pre-transformation values when declared before the target", () => {
		const reversed = a.schema({
			copies: a.pipe(a.linkedString("count")),
			count: a.pipe(a.string(), a.number()),
		});
		expect(a.parse(reversed, ["--count", "42"])).toEqual({ count: 42, copies: "42", _: [] });
	});

	test("should share boolean values between linked flags", () => {
		const bools = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			muted: a.pipe(a.linkedBoolean("verbose")),
		});
		expect(a.parse(bools, ["--muted", "false"])).toEqual({ verbose: false, v: false, muted: false, _: [] });
		expect(a.parse(bools, ["--verbose", "false"])).toEqual({ verbose: false, v: false, muted: false, _: [] });
		expect(a.parse(bools, ["-v"])).toEqual({ verbose: true, v: true, muted: true, _: [] });
	});

	test("should propagate negation of the linked name to the target", () => {
		const bools = a.schema({
			verbose: a.pipe(a.boolean(), a.alias("v")),
			muted: a.pipe(a.linkedBoolean("verbose")),
		});
		expect(a.parse(bools, ["--no-muted"])).toEqual({ verbose: false, v: false, muted: false, _: [] });
		expect(a.parse(bools, ["--no-verbose"])).toEqual({ verbose: false, v: false, muted: false, _: [] });
	});

	test("should inherit collection from a multiple() target", () => {
		const target = a.schema({
			foo: a.pipe(a.string(), a.multiple()),
			baz: a.pipe(a.linkedString("foo")),
		});
		expect(a.parse(target, ["--baz", "a", "--baz", "b"])).toEqual({ foo: ["a", "b"], baz: ["a", "b"], _: [] });
		expect(a.parse(target, ["--foo", "a", "--baz", "b"])).toEqual({ foo: ["a", "b"], baz: ["a", "b"], _: [] });
	});

	test("should not collect from multiple() on the linked flag alone", () => {
		const linkedOnly = a.schema({
			foo: a.pipe(a.string()),
			baz: a.pipe(a.linkedString("foo"), a.multiple()),
		});
		expect(a.parse(linkedOnly, ["--baz", "a", "--baz", "b"])).toEqual({ foo: "b", baz: "b", _: [] });
		expect(a.parse(linkedOnly, ["--foo", "a"])).toEqual({ foo: "a", baz: "a", _: [] });
	});

	test("should collect from both when both target and linked flag are multiple()", () => {
		const both = a.schema({
			foo: a.pipe(a.string(), a.multiple()),
			baz: a.pipe(a.linkedString("foo"), a.multiple()),
		});
		expect(a.parse(both, ["--baz", "a", "--foo", "b"])).toEqual({ foo: ["a", "b"], baz: ["a", "b"], _: [] });
	});

	test("should inherit coerced boolean collections from a multiple() target", () => {
		const bools = a.schema({
			verbose: a.pipe(a.boolean(), a.multiple()),
			muted: a.pipe(a.linkedBoolean("verbose")),
		});
		expect(a.parse(bools, ["--muted=false", "--verbose"])).toEqual({ verbose: [false, true], muted: [false, true], _: [] });
	});

	test("should support an alias on the linked flag itself", () => {
		const aliased = a.schema({
			foo: a.pipe(a.string(), a.alias("f")),
			baz: a.pipe(a.linkedString("foo"), a.alias("b")),
		});
		expect(a.parse(aliased, ["-b", "x"])).toEqual({ foo: "x", f: "x", baz: "x", b: "x", _: [] });
		expect(a.parse(aliased, ["--foo", "x"])).toEqual({ foo: "x", f: "x", baz: "x", b: "x", _: [] });
	});

	test("should mirror a target fallback to the linked flag", () => {
		const withFallback = a.schema({
			foo: a.pipe(a.string(), a.fallback("def")),
			baz: a.pipe(a.linkedString("foo")),
		});
		expect(a.parse(withFallback, [])).toEqual({ foo: "def", baz: "def", _: [] });
		expect(a.parse(withFallback, ["--baz", "y"])).toEqual({ foo: "y", baz: "y", _: [] });
	});

	test("should support multiple links to the same root key", () => {
		const multi = a.schema({
			foo: a.pipe(a.string(), a.alias("f")),
			baz: a.pipe(a.linkedString("foo")),
			qux: a.pipe(a.linkedString("foo")),
		});
		expect(a.parse(multi, ["--qux", "v"])).toEqual({ foo: "v", f: "v", baz: "v", qux: "v", _: [] });
		expect(a.parse(multi, ["-f", "v"])).toEqual({ foo: "v", f: "v", baz: "v", qux: "v", _: [] });
	});

	test("should type linked flags after their target", () => {
		const numbers = a.schema({
			count: a.pipe(a.string(), a.number()),
			copies: a.pipe(a.linkedString("count")),
		});
		type Out = a.InferOutput<typeof numbers>;
		const argv = a.parse<Out>(numbers, ["--copies", "42"]);
		expectTypeOf(argv.copies).toEqualTypeOf<string | number | undefined>();
		expectTypeOf(argv.count).toEqualTypeOf<string | number | undefined>();

		const withFallback = a.schema({
			foo: a.pipe(a.string(), a.fallback("def")),
			baz: a.pipe(a.linkedString("foo")),
		});
		type FallbackOut = a.InferOutput<typeof withFallback>;
		const fallbackArgv = a.parse<FallbackOut>(withFallback, []);
		expectTypeOf(fallbackArgv.baz).toEqualTypeOf<string>();
		expectTypeOf(fallbackArgv.foo).toEqualTypeOf<string>();
	});

	test("should let the target fallback win when both have fallback()", () => {
		const both = a.schema({
			foo: a.pipe(a.string(), a.fallback("def")),
			baz: a.pipe(a.linkedString("foo"), a.fallback("own")),
		});
		expect(a.parse(both, [])).toEqual({ foo: "def", baz: "def", _: [] });
		expect(a.parse(both, ["--baz", "y"])).toEqual({ foo: "y", baz: "y", _: [] });
		expect(a.parse(both, ["--foo", "x"])).toEqual({ foo: "x", baz: "x", _: [] });
	});

	test("should convert both keys when both have number()", () => {
		const both = a.schema({
			foo: a.pipe(a.string(), a.number()),
			baz: a.pipe(a.linkedString("foo"), a.number()),
		});
		expect(a.parse(both, ["--baz", "42"])).toEqual({ foo: 42, baz: 42, _: [] });
		expect(a.parse(both, ["--foo", "42"])).toEqual({ foo: 42, baz: 42, _: [] });
		expect(a.parse(both, ["--baz", "x"])).toEqual({ foo: "x", baz: "x", _: [] });
	});

	test("should convert both keys with number() on both even when declared before the target", () => {
		const reversed = a.schema({
			baz: a.pipe(a.linkedString("foo"), a.number()),
			foo: a.pipe(a.string(), a.number()),
		});
		expect(a.parse(reversed, ["--foo", "42"])).toEqual({ foo: 42, baz: 42, _: [] });
		expect(a.parse(reversed, ["--baz", "42"])).toEqual({ foo: 42, baz: 42, _: [] });
	});

	test("should apply number() only to the linked key when the target has none", () => {
		const linkedOnly = a.schema({
			foo: a.pipe(a.string()),
			baz: a.pipe(a.linkedString("foo"), a.number()),
		});
		expect(a.parse(linkedOnly, ["--baz", "42"])).toEqual({ foo: "42", baz: 42, _: [] });
		expect(a.parse(linkedOnly, ["--foo", "42"])).toEqual({ foo: "42", baz: 42, _: [] });
	});

	test("should let the target fallback win when both have multiple() and fallback()", () => {
		const both = a.schema({
			foo: a.pipe(a.string(), a.multiple(), a.fallback(["d1"])),
			baz: a.pipe(a.linkedString("foo"), a.multiple(), a.fallback(["d2"])),
		});
		expect(a.parse(both, [])).toEqual({ foo: ["d1"], baz: ["d1"], _: [] });
		expect(a.parse(both, ["--baz", "y"])).toEqual({ foo: ["y"], baz: ["y"], _: [] });
	});

	test("should be a compile-time error when the target is not present (runtime falls back to unknown flags)", () => {
		// @ts-expect-error target "nope" is not in the schema
		const missing = a.schema({ baz: a.pipe(a.linkedString("nope")) });
		expect(a.parse(missing, ["--baz", "x"])).toEqual({ nope: true, baz: true, _: ["x"] });
		expect(a.parse(missing, ["--baz=x"])).toEqual({ nope: "x", baz: "x", _: [] });
		expect(a.parse(missing, [])).toEqual({ _: [] });

		// @ts-expect-error target "nope" is not in the schema
		const missingBool = a.schema({ muted: a.pipe(a.linkedBoolean("nope")) });
		expect(a.parse(missingBool, ["--muted=false"])).toEqual({ nope: "false", muted: "false", _: [] });
		expect(a.parse(missingBool, ["--muted"])).toEqual({ nope: true, muted: true, _: [] });

		// mistyped target name does not match the real flag
		const typo = a.schema({
			// @ts-expect-error target "fooo" is not in the schema
			foo: a.pipe(a.string()),
			// @ts-expect-error target "fooo" is not in the schema
			baz: a.pipe(a.linkedString("fooo")),
		});
		expect(a.parse(typo, ["--baz", "x"])).toEqual({ fooo: true, baz: true, _: ["x"] });
		expect(a.parse(typo, ["--foo", "x"])).toEqual({ foo: "x", _: [] });

		// case-sensitive: "Foo" does not link to "foo"
		const cased = a.schema({
			// @ts-expect-error target "Foo" is not in the schema
			foo: a.pipe(a.string()),
			// @ts-expect-error target "Foo" is not in the schema
			baz: a.pipe(a.linkedString("Foo")),
		});
		expect(a.parse(cased, ["--baz", "x"])).toEqual({ Foo: true, baz: true, _: ["x"] });

		// linking by alias name instead of the long name finds no target either
		const viaAlias = a.schema({
			// @ts-expect-error target "f" is not in the schema
			foo: a.pipe(a.string(), a.alias("f")),
			// @ts-expect-error target "f" is not in the schema
			baz: a.pipe(a.linkedString("f")),
		});
		expect(a.parse(viaAlias, ["--baz", "x"])).toEqual({ f: true, baz: true, _: ["x"] });
		expect(a.parse(viaAlias, ["--foo", "x"])).toEqual({ foo: "x", f: "x", baz: "x", _: [] });

		// linking to itself is present (its own key) and a harmless no-op rewrite
		const self = a.schema({ baz: a.pipe(a.linkedString("baz")) });
		expect(a.parse(self, ["--baz", "x"])).toEqual({ baz: "x", _: [] });
	});

	test("should follow the target's declared type when the link factory disagrees", () => {
		// linkedBoolean() to a string target: the linked key follows the target's string type (no own coercion)
		const boolToString = a.schema({
			// @ts-expect-error linkedBoolean() to a string target is a type error
			username: a.pipe(a.string()),
			// @ts-expect-error linkedBoolean() to a string target is a type error
			muted: a.pipe(a.linkedBoolean("username")),
		});
		expect(a.parse(boolToString, ["--muted", "false"])).toEqual({ username: "false", muted: "false", _: [] });

		// linkedString() to a boolean target: linked input behaves like a boolean flag
		const stringToBool = a.schema({
			// @ts-expect-error linkedString() to a boolean target is a type error
			verbose: a.pipe(a.boolean()),
			// @ts-expect-error linkedString() to a boolean target is a type error
			baz: a.pipe(a.linkedString("verbose")),
		});
		expect(a.parse(stringToBool, ["--baz", "false"])).toEqual({ verbose: true, baz: true, _: ["false"] });
		expect(a.parse(stringToBool, ["--verbose", "false"])).toEqual({ verbose: false, baz: false, _: [] });
	});
});
