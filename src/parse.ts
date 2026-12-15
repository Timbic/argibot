import { parseArgs } from "node:util";
import type { Argv, Default, GuardToken, InternalUnknownGuard, Schema, UnknownGuard } from "./types";
import { obj } from "./utils";

export const parse = <T = Default>(config: Partial<Schema> = {}, args: string[] = [], unknown?: UnknownGuard): Argv<T> => {
	const { options = {}, _pre, _post } = config;

	let input = [...args];
	if (_pre) for (const fn of _pre) input = fn(input) ?? input;

	const parsed = parseArgs({
		args: input,
		options,
		strict: false,
		allowPositionals: true,
		allowNegative: true,
		tokens: unknown !== undefined,
	});

	if (unknown) (unknown as InternalUnknownGuard)((parsed as { tokens?: readonly GuardToken[] }).tokens ?? [], options);

	const argv = parsed.values as Argv<T>;
	argv._ = parsed.positionals;
	obj.setPrototypeOf(argv, obj.prototype);

	if (_post) for (const fn of _post) fn(argv);
	return argv;
};
