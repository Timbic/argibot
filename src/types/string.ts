import { scanExactFlag } from "~/utils";
import { flagType } from "./utils";

const protectString = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === undefined || (typeof next === "string" && next.startsWith("-"))) input[index] = `--${name}=`;
	});

export const string = () => flagType("string", { pre: [protectString] });
