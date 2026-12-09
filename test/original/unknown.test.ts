import { expect, test } from "vitest";
import fn from "../../dist/index.js";

test("boolean and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = (arg: unknown) => (unknown.push(arg), false);
	const aliased = ["-h", "true", "--derp", "true"];
	const regular = ["--herp", "true", "-d", "true"];
	const opts = {
		alias: { h: "herp" },
		boolean: "h",
		unknown: unknownFn,
	};
	fn(aliased, opts);
	fn(regular, opts);

	expect(unknown).toEqual(["--derp", "-d"]);
});

// test("flag boolean true any double hyphen argument is not unknown", () => {
// 	const unknown: unknown[] = [];
// 	const unknownFn = (arg: unknown) => (unknown.push(arg), false);

// 	const argv = fn(["--honk", "--tacos=good", "cow", "-p", "55"], { boolean: true, unknown: unknownFn });
// 	expect(unknown).toEqual(["--tacos", "cow", "-p"]);
// 	expect(argv).toEqual({ honk: true, _: [] });
// });

test("string and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = (arg: unknown) => (unknown.push(arg), false);
	// const unknownFn = arg => console.log('unknown arg', arg);

	const aliased = ["-h", "hello", "--derp", "goodbye"];
	const regular = ["--herp", "hello", "-d", "moon"];
	const opts = {
		alias: { h: "herp" },
		string: "h",
		unknown: unknownFn,
	};
	fn(aliased, opts);
	fn(regular, opts);

	expect(unknown).toEqual(["--derp", "-d"]);
});

test("default and alias is not unknown", () => {
	const unknown: unknown[] = [];
	const unknownFn = (arg?: unknown) => (unknown.push(arg), false);

	const aliased = ["-h", "hello"];
	const regular = ["--herp", "hello"];
	const opts = {
		default: { h: "bar" },
		alias: { h: "herp" },
		unknown: unknownFn,
	};
	fn(aliased, opts);
	fn(regular, opts);

	expect(unknown).toEqual([]);
	unknownFn(); // exercise fn for 100% coverage
});

// test("value following -- is not unknown", () => {
// 	const unknown: unknown[] = [];
// 	const unknownFn = (arg: unknown) => (unknown.push(arg), false);

// 	const aliased = ["--bad", "--", "good", "arg"];
// 	const opts = { "--": true, "unknown": unknownFn };
// 	const argv = fn(aliased, opts);

// 	expect(unknown).toEqual(["--bad"]);
// 	expect(argv).toEqual({ "--": ["good", "arg"], "_": [] });
// });
