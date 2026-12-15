import { mapFlag, scanExactFlag } from "~/utils";
import { flagType } from "./utils";

const coerceBoolean = (value: unknown): boolean => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

const protectBoolean = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === "true" || next === "false") {
			input[index] = `--${name}=${next}`;
			input.splice(index + 1, 1);
		}
	});

export const boolean = () => flagType("boolean", { pre: [protectBoolean], post: [mapFlag(coerceBoolean)] });
