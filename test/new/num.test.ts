import { expect, test } from "vitest";
import * as a from "~/argi.ts";

test("nums", () => {
	const schema = a.schema({
		x: a.pipe(a.string(), a.number()),
		y: a.pipe(a.string(), a.number()),
		z: a.pipe(a.string(), a.number()),
		w: a.pipe(a.string(), a.number()),
		hex: a.pipe(a.string(), a.number()),
	});
	const argv = a.parse(schema, ["-x", "1234", "-y", "5.67", "-z", "1e7", "-w", "10f", "--hex", "0xdeadbeef", "789"]);
	expect(argv).toEqual({
		x: 1234,
		y: 5.67,
		z: 1e7,
		w: "10f",
		hex: 0xdeadbeef,
		_: ["789"],
	});
	expect(typeof argv.x).toBe("number");
	expect(typeof argv.y).toBe("number");
	expect(typeof argv.z).toBe("number");
	expect(typeof argv.w).toBe("string");
	expect(typeof argv.hex).toBe("number");
	expect(typeof argv._[0]).toBe("string");
});

test("already a number", () => {
	const schema = a.schema({
		// without using a.number()
		x: a.pipe(a.string()),
	});
	const argv = a.parse(schema, ["-x", 1234, 789] as unknown as string[]);
	expect(argv).toEqual({ x: 1234, _: [789] });
	expect(typeof argv._[0]).toBe("number");
	expect(typeof argv.x).toBe("number");
});
