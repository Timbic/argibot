import { expect, test } from "vitest";
import * as a from "~/index";

const _ = undefined;

test("parse args", () => {
	const res1 = a.parse(_, ["--no-moo"]);
	expect(res1).toEqual({ moo: false, _: [] });

	const schema = a.schema({
		v: a.pipe(a.string(), a.multiple()),
	});
	const res2 = a.parse(schema, ["-v", "a", "-v", "b", "-v", "c"]);
	expect(res2).toEqual({ v: ["a", "b", "c"], _: [] });
});

test("comprehensive", () => {
	expect(
		a.parse(undefined, [
			"--name=meowmers",
			"bare",
			"-cats",
			"woo",
			"-h",
			"awesome",
			"--multi=quux",
			"--key",
			"value",
			"-b",
			"--bool",
			"--no-meep",
			"--multi=baz",
			"--number=-123",
			"--zeronum=0",
			"--",
			"--not-a-flag",
			"eek",
		]),
	).toEqual({
		c: true,
		a: true,
		t: true,
		s: true,
		h: true,
		b: true,
		bool: true,
		key: true,
		multi: "baz",
		meep: false,
		name: "meowmers",
		number: "-123",
		zeronum: "0",
		_: ["bare", "woo", "awesome", "value", "--not-a-flag", "eek"],
	});
});

test("flag boolean", () => {
	const schema = a.schema({
		t: a.pipe(a.boolean()),
	});
	const res = a.parse(schema, ["-t", "moo"]);

	expect(res).toEqual({ t: true, _: [] });
	expect(typeof res.t).toBe("boolean");
});

test("flag boolean value", () => {
	const schema = a.schema({
		verbose: a.pipe(a.boolean(), a.fallback(true)),
		t: a.pipe(a.boolean()),
	});
	const res = a.parse(schema, ["--verbose", "false", "moo", "-t", "true"]);

	expect(res).toEqual({ verbose: false, t: true, _: ["moo"] });

	expect(typeof res.verbose).toBe("boolean");
	expect(typeof res.t).toBe("boolean");
});

test("flag default value", () => {
	const schema = a.schema({
		bar: a.pipe(a.boolean(), a.fallback(true)),
	});
	const res = a.parse(schema, ["--foo"]);

	expect(res).toEqual({ foo: true, bar: true, _: [] });
	expect(typeof res.foo).toBe("boolean");
	expect(typeof res.bar).toBe("boolean");
});

test("flag default and alias", () => {
	const schema = a.schema({
		bar: a.pipe(a.boolean(), a.alias("b"), a.fallback(true)),
	});
	const res = a.parse(schema, ["--foo"]);

	expect(res).toEqual({ foo: true, bar: true, b: true, _: [] });
	expect(typeof res.foo).toBe("boolean");
	expect(typeof res.bar).toBe("boolean");
	expect(typeof res.b).toBe("boolean");
});

test("flag default string w/ alias", () => {
	const schema1 = a.schema({
		arg: a.pipe(a.string(), a.alias("a"), a.fallback("")),
	});
	const res1 = a.parse(schema1, ["--arg", "01"]);
	expect(res1).toEqual({ _: [], arg: "01", a: "01" });

	const schema2 = a.schema({
		arg: a.pipe(a.string(), a.alias("a"), a.fallback("")),
	});
	const res2 = a.parse(schema2, ["-a", "01"]);
	expect(res2).toEqual({ _: [], arg: "01", a: "01" });
});

// test("newlines in params", () => {
// 	let args = a.parse(["-s", "X\nX"]);
// 	expect(args).toEqual({ _: [], s: "X\nX" });

// 	// reproduce in bash:
// 	// VALUE="new
// 	// line"
// 	// node program.js --s="$VALUE"
// 	args = a.parse(["--s=X\nX"]);
// 	expect(args).toEqual({ _: [], s: "X\nX" });
// });

test("strings", () => {
	const schema1 = a.schema({
		s: a.pipe(a.string()),
	});
	const s = a.parse(schema1, ["-s", "0001234"]).s;
	expect(typeof s).toBe("string");
	expect(s).toBe("0001234");

	const schema2 = a.schema({
		x: a.pipe(a.string()),
	});
	const x = a.parse(schema2, ["-x", "56"]).x;
	expect(typeof x).toBe("string");
	expect(x).toBe("56");
});

test("stringArgs", () => {
	const schema = a.schema({
		_: a.pipe(a.string()),
	});
	const s = a.parse(schema, ["  ", "  "])._;
	expect(s.length).toBe(2);
	expect(typeof s[0]).toBe("string");
	expect(s[0]).toBe("  ");
	expect(typeof s[1]).toBe("string");
	expect(s[1]).toBe("  ");
});

test("empty strings", () => {
	const schema1 = a.schema({
		s: a.pipe(a.string()),
	});
	const s = a.parse(schema1, ["-s"]).s;
	expect(typeof s).toBe("string");
	expect(s).toBe("");

	const schema2 = a.schema({
		str: a.pipe(a.string()),
	});
	const str = a.parse(schema2, ["--str"]).str;
	expect(typeof str).toBe("string");
	expect(str).toBe("");

	const schema3 = a.schema({
		a: a.pipe(a.string()),
		t: a.pipe(a.string()),
	});
	const letters = a.parse(schema3, ["-art"]);
	expect(letters.r).toBeUndefined();
	expect(letters.a).toBe("rt");
	expect(letters.t).toBeUndefined();
});

test("string and alias", () => {
	const schema1 = a.schema({
		str: a.pipe(a.string(), a.alias("s")),
	});
	const x = a.parse(schema1, ["--str", "000123"]);

	expect(x.str).toBe("000123");
	expect(typeof x.str).toBe("string");
	expect(x.s).toBe("000123");
	expect(typeof x.s).toBe("string");

	const schema2 = a.schema({
		str: a.pipe(a.string(), a.alias("s")),
	});
	const y = a.parse(schema2, ["-s", "000123"]);

	expect(typeof y.str).toBe("string");
	expect(typeof y.s).toBe("string");
	expect(y.str).toBe("000123");
	expect(y.s).toBe("000123");
});

// test("slashBreak", () => {
// 	expect(a.parse(["-I/foo/bar/baz"])).toEqual({ I: "/foo/bar/baz", _: [] });
// 	expect(a.parse(["-xyz/foo/bar/baz"])).toEqual({ x: true, y: true, z: "/foo/bar/baz", _: [] });
// });

test("alias", () => {
	const schema = a.schema({
		zoom: a.pipe(a.string(), a.number(), a.alias("z")),
	});
	const argv = a.parse(schema, ["--zoom", "55"]);

	expect(argv.zoom).toBe(55);
	expect(argv.z).toBe(argv.zoom);
});

test("multiAlias", () => {
	const schema = a.schema({
		zoom: a.pipe(a.string(), a.number(), a.alias("z")),
		zm: a.pipe(a.string(), a.number(), a.alias("z")),
	});
	const argv = a.parse(schema, ["--zoom", "55", "--zm"]);

	expect(argv.zoom).toBe(55);
	expect(argv.z).toBe(argv.zm);
	expect(argv.zm).toBe(0);
});

// test("nested dotted objects", () => {
// 	const argv = a.parse(["--foo.bar", "3", "--foo.baz", "4", "--foo.quux.quibble", "5", "--foo.quux.o_O", "--beep.boop"]);

// 	expect(argv.foo).toEqual({
// 		bar: 3,
// 		baz: 4,
// 		quux: {
// 			quibble: 5,
// 			o_O: true,
// 		},
// 	});
// 	expect(argv.beep).toEqual({ boop: true });
// });

test("parse with modifier functions", () => {
	const schema = a.schema({
		b: a.pipe(a.boolean()),
	});
	const argv = a.parse(schema, ["-b", "123"]);
	expect(argv).toEqual({ b: true, _: [] });
});

test("flag boolean with default", () => {
	const schema1 = a.schema({
		t: a.pipe(a.boolean(), a.fallback(true)),
	});
	const foo = a.parse(schema1, ["-t"]);
	expect(foo).toEqual({ t: true, _: [] });
	expect(typeof foo.t).toBe("boolean");

	const schema2 = a.schema({
		t: a.pipe(a.boolean(), a.fallback(false)),
	});
	const bar = a.parse(schema2, ["-t"]);
	expect(bar).toEqual({ t: true, _: [] });
	expect(typeof bar.t).toBe("boolean");

	const schema3 = a.schema({
		two: a.pipe(a.boolean(), a.fallback(true)),
	});
	const baz = a.parse(schema3, ["--no-two"]);
	expect(baz).toEqual({ two: false, _: [] });
	expect(typeof baz.two).toBe("boolean");
});

test("flag boolean with default & alias", () => {
	const schema1 = a.schema({
		tt: a.pipe(a.boolean(), a.alias("t"), a.fallback(true)),
	});
	const foo = a.parse(schema1, ["-t"]);
	expect(foo).toEqual({ t: true, tt: true, _: [] });
	expect(typeof foo.t).toBe("boolean");

	const schema2 = a.schema({
		tt: a.pipe(a.boolean(), a.alias("t"), a.fallback(false)),
	});
	const bar = a.parse(schema2, ["-t"]);
	expect(bar).toEqual({ t: true, tt: true, _: [] });
	expect(typeof bar.t).toBe("boolean");

	const schema3 = a.schema({
		two: a.pipe(a.boolean(), a.alias("t"), a.fallback(true)),
	});
	const baz = a.parse(schema3, ["--no-two"]);
	expect(baz).toEqual({ two: false, t: false, _: [] });
	expect(typeof baz.two).toBe("boolean");
});
