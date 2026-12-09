import { expect, test } from "vitest";
import fn from "../../dist/index.js";

test("parse args", () => {
	const res1 = fn(["--no-moo"]);
	const res2 = fn(["-v", "a", "-v", "b", "-v", "c"]);
	expect(res1).toEqual({ moo: false, _: [] });
	expect(res2).toEqual({ v: ["a", "b", "c"], _: [] });
});

test("comprehensive", () => {
	expect(
		fn([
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
		s: "woo",
		h: "awesome",
		b: true,
		bool: true,
		key: "value",
		multi: ["quux", "baz"],
		meep: false,
		name: "meowmers",
		number: -123,
		zeronum: 0,
		_: ["bare", "--not-a-flag", "eek"],
	});
});

test("flag boolean", () => {
	const res = fn(["-t", "moo"], { boolean: "t" });
	expect(res).toEqual({ t: true, _: ["moo"] });
	expect(typeof res.t).toBe("boolean");
});

test("flag boolean value", () => {
	const res = fn(["--verbose", "false", "moo", "-t", "true"], {
		boolean: ["t", "verbose"],
		default: { verbose: true },
	});

	expect(res).toEqual({ verbose: false, t: true, _: ["moo"] });

	expect(typeof res.verbose).toBe("boolean");
	expect(typeof res.t).toBe("boolean");
});

test("flag default value", () => {
	const res = fn(["--foo"], {
		default: { bar: true },
	});
	expect(res).toEqual({ foo: true, bar: true, _: [] });
	expect(typeof res.foo).toBe("boolean");
	expect(typeof res.bar).toBe("boolean");
});

test("flag default and alias", () => {
	const res = fn(["--foo"], {
		default: { bar: true },
		alias: { bar: "b" },
	});
	expect(res).toEqual({ foo: true, bar: true, b: true, _: [] });
	expect(typeof res.foo).toBe("boolean");
	expect(typeof res.bar).toBe("boolean");
	expect(typeof res.b).toBe("boolean");
});

test("flag default string w/ alias", () => {
	expect(
		fn(["--arg", "01"], {
			alias: { a: ["arg"] },
			default: { arg: "" },
		}),
	).toEqual({ _: [], arg: "01", a: "01" });

	expect(
		fn(["-a", "01"], {
			alias: { a: ["arg"] },
			default: { arg: "" },
		}),
	).toEqual({ _: [], arg: "01", a: "01" });

	// ---

	expect(
		fn(["-a", "01"], {
			alias: { arg: ["a"] },
			default: { a: "" },
		}),
	).toEqual({ _: [], arg: "01", a: "01" });

	expect(
		fn(["--arg", "01"], {
			alias: { arg: ["a"] },
			default: { a: "" },
		}),
	).toEqual({ _: [], arg: "01", a: "01" });

	// ---

	expect(
		fn(["-a", "01"], {
			alias: { arg: ["a"] },
			default: { arg: "" },
		}),
	).toEqual({ _: [], arg: "01", a: "01" });
});

// test("newlines in params", () => {
// 	let args = fn(["-s", "X\nX"]);
// 	expect(args).toEqual({ _: [], s: "X\nX" });

// 	// reproduce in bash:
// 	// VALUE="new
// 	// line"
// 	// node program.js --s="$VALUE"
// 	args = fn(["--s=X\nX"]);
// 	expect(args).toEqual({ _: [], s: "X\nX" });
// });

test("strings", () => {
	const s = fn(["-s", "0001234"], { string: "s" }).s;
	expect(typeof s).toBe("string");
	expect(s).toBe("0001234");

	const x = fn(["-x", "56"], { string: "x" }).x;
	expect(typeof x).toBe("string");
	expect(x).toBe("56");
});

test("stringArgs", () => {
	const s = fn(["  ", "  "], { string: "_" })._;
	expect(s.length).toBe(2);
	expect(typeof s[0]).toBe("string");
	expect(s[0]).toBe("  ");
	expect(typeof s[1]).toBe("string");
	expect(s[1]).toBe("  ");
});

test("empty strings", () => {
	const s = fn(["-s"], { string: "s" }).s;
	expect(typeof s).toBe("string");
	expect(s).toBe("");

	const str = fn(["--str"], { string: "str" }).str;
	expect(typeof str).toBe("string");
	expect(str).toBe("");

	const letters = fn(["-art"], { string: ["a", "t"] });

	expect(letters.r).toBe(true);
	expect(letters.a).toBe("");
	expect(letters.t).toBe("");
});

test("string and alias", () => {
	const x = fn(["--str", "000123"], {
		string: "s",
		alias: { s: "str" },
	});

	expect(x.str).toBe("000123");
	expect(typeof x.str).toBe("string");
	expect(x.s).toBe("000123");
	expect(typeof x.s).toBe("string");

	const y = fn(["-s", "000123"], {
		string: "str",
		alias: { str: "s" },
	});

	expect(typeof y.str).toBe("string");
	expect(typeof y.s).toBe("string");
	expect(y.str).toBe("000123");
	expect(y.s).toBe("000123");
});

// test("slashBreak", () => {
// 	expect(fn(["-I/foo/bar/baz"])).toEqual({ I: "/foo/bar/baz", _: [] });
// 	expect(fn(["-xyz/foo/bar/baz"])).toEqual({ x: true, y: true, z: "/foo/bar/baz", _: [] });
// });

test("alias", () => {
	const argv = fn(["-f", "11", "--zoom", "55"], {
		alias: { z: "zoom" },
	});
	expect(argv.zoom).toBe(55);
	expect(argv.z).toBe(argv.zoom);
	expect(argv.f).toBe(11);
});

test("multiAlias", () => {
	const argv = fn(["-f", "11", "--zoom", "55"], {
		alias: { z: ["zm", "zoom"] },
	});
	expect(argv.zoom).toBe(55);
	expect(argv.z).toBe(argv.zoom);
	expect(argv.z).toBe(argv.zm);
	expect(argv.f).toBe(11);
});

// test("nested dotted objects", () => {
// 	const argv = fn(["--foo.bar", "3", "--foo.baz", "4", "--foo.quux.quibble", "5", "--foo.quux.o_O", "--beep.boop"]);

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
	const argv = fn(["-b", "123"], { boolean: "b" });
	expect(argv).toEqual({ b: true, _: [123] });
});

test("flag default null value", () => {
	const argv = fn(["--foo"], { default: { bar: null } });
	expect(argv).toEqual({ foo: true, bar: null, _: [] });
});

test("flag boolean with default", () => {
	const foo = fn(["-t"], { default: { t: true } });
	expect(foo).toEqual({ t: true, _: [] });
	expect(typeof foo.t).toBe("boolean");

	const bar = fn(["-t"], { default: { t: false } });
	expect(bar).toEqual({ t: true, _: [] });
	expect(typeof bar.t).toBe("boolean");

	const baz = fn(["--no-two"], { default: { two: true } });
	expect(baz).toEqual({ two: false, _: [] });
	expect(typeof baz.two).toBe("boolean");
});

test("flag boolean with default & alias", () => {
	const alias = { t: ["tt"], two: ["toot"] };

	const foo = fn(["-t"], { alias, default: { t: true } });
	expect(foo).toEqual({ t: true, tt: true, _: [] });
	expect(typeof foo.t).toBe("boolean");

	const bar = fn(["-t"], { alias, default: { t: false } });
	expect(bar).toEqual({ t: true, tt: true, _: [] });
	expect(typeof bar.t).toBe("boolean");

	const baz = fn(["--no-two"], { alias, default: { two: true } });
	expect(baz).toEqual({ two: false, toot: false, _: [] });
	expect(typeof baz.two).toBe("boolean");
});

test("flag boolean with default string & alias", () => {
	const foo = fn(["-t"], { default: { t: "hi" } });
	expect(foo).toEqual({ t: "", _: [] });
	expect(typeof foo.t).toBe("string");

	const bar = fn(["-t"], { alias: { t: "tt" }, default: { t: "boo" } });
	expect(bar).toEqual({ t: "", tt: "", _: [] });
	expect(typeof bar.t).toBe("string");

	// --no-* overrides
	const baz = fn(["--no-two"], { default: { two: "hi" } });
	expect(baz).toEqual({ two: false, _: [] });
	expect(typeof baz.two).toBe("boolean");
});
