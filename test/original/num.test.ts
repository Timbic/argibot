import { expect, test } from "vitest";
import fn from "../../dist/index.js";

test("nums", () => {
	const argv = fn(["-x", "1234", "-y", "5.67", "-z", "1e7", "-w", "10f", "--hex", "0xdeadbeef", "789"]);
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
	const argv = fn(["-x", 1234, 789] as unknown as string[]);
	expect(argv).toEqual({ x: 1234, _: [789] });
	expect(typeof argv._[0]).toBe("number");
	expect(typeof argv.x).toBe("number");
});
