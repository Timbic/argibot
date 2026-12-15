import type { ParseArgsOptionsConfig } from "node:util";
import type { FlagSpec, Schema, SchemaConfig } from "./types";

const effectiveShort = (name: string, spec: FlagSpec): string | undefined => spec.short ?? (name.length === 1 ? name : undefined);

export const schema = <C extends SchemaConfig>(config: C): Schema<C> => {
	const flags: Record<string, FlagSpec> = {};
	const options: ParseArgsOptionsConfig = {};
	const shorts = new Map<string, string>();
	const bound: [string, string | undefined, FlagSpec][] = [];
	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = effectiveShort(name, spec);
		const copy: FlagSpec = { ...spec };
		if (short !== undefined) copy.short = short;
		if (spec.pre) copy.pre = [...spec.pre];
		if (spec.post) copy.post = [...spec.post];
		flags[name] = copy;
		if (short !== undefined && !shorts.has(short)) shorts.set(short, name);
		bound.push([name, short, copy]);
		const { pre, post, ...option } = copy;
		options[name] = option as ParseArgsOptionsConfig[string];
	}
	return { options, flags, _shorts: shorts, _bound: bound };
};
