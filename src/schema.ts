import type { ParseArgsOptionsConfig } from "node:util";
import type { FlagSpec, GlobalPostProcessor, GlobalPreProcessor, Schema, SchemaConfig } from "./types";

const expandClusters = (args: string[], shortNames: ReadonlyMap<string, string>): string[] => {
	let out: string[] | undefined;
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") {
			if (out) out.push(...args.slice(index));
			break;
		}
		if (typeof token !== "string" || token.length <= 2 || token[0] !== "-" || token[1] === "-") {
			out?.push(token);
			continue;
		}
		const eq = token.indexOf("=");
		const end = eq === -1 ? token.length : eq;
		if (end === 1) {
			out?.push(token);
			continue;
		}
		out ??= args.slice(0, index);
		for (let pos = 1; pos < end; pos++) {
			if (pos === end - 1 && eq !== -1) {
				const canonical = shortNames.get(token[pos]);
				out.push(canonical === undefined ? `-${token[pos]}${token.slice(eq)}` : `--${canonical}${token.slice(eq)}`);
			} else out.push(`-${token[pos]}`);
		}
	}
	return out ?? args;
};

export const schema = <C extends SchemaConfig>(config: C): Schema<C> => {
	const options: ParseArgsOptionsConfig = {};
	const shortNames = new Map<string, string>();
	const _pre: GlobalPreProcessor[] = [(args) => expandClusters(args, shortNames)];
	const _post: GlobalPostProcessor[] = [];

	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = spec.short ?? (name.length === 1 ? name : undefined);
		if (short !== undefined && !shortNames.has(short)) shortNames.set(short, name);
		const preProcessors = spec.pre;
		const postProcessors = spec.post;
		if (preProcessors === undefined && postProcessors === undefined) {
			options[name] = short === spec.short ? spec : { ...spec, short };
			continue;
		}
		const { pre, post, ...option } = spec;
		if (short !== undefined) option.short = short;
		options[name] = option;
		if (preProcessors) for (const fn of preProcessors) _pre.push((args) => fn(args, name, short));
		if (postProcessors) for (const fn of postProcessors) _post.push((argv) => fn(argv, name, short));
	}

	return { options, _pre, _post };
};
