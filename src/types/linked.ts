import type { PostProcessor, PreProcessor } from "~/types";
import { flagType, type FlagTypeOf } from "./utils";

const linkPre =
	(target: string): PreProcessor =>
	(args, name, short) => {
		const long = `--${name}`;
		const negated = `--no-${name}`;
		const shortToken = short === undefined ? undefined : `-${short}`;
		return args.map((token) =>
			token === long || token === shortToken
				? `--${target}`
				: token === negated
					? `--no-${target}`
					: token.startsWith(`${long}=`)
						? `--${target}${token.slice(long.length)}`
						: token,
		);
	};

const linkPost =
	(target: string): PostProcessor =>
	(argv, name) => {
		if (argv[target] !== undefined) argv[name] = argv[target];
	};

/**
 * Defines a string-valued flag linked to another flag `target` in the same
 * schema: `--linked` tokens are rewritten to the target flag before
 * parsing (so the target's transformations and actions apply), and the
 * target's final value is copied back under the linked name afterwards.
 * Declare the linked flag after its target so the copy sees transformed
 * values. `InferOutput` types the linked flag after its target; declaring
 * it before the target types it the same way, but the copy then holds the
 * pre-transformation value instead. The target must be present in the
 * schema with the same type (enforced at compile time).
 */
export const linkedString = <T extends string>(target: T): FlagTypeOf<"string"> & { readonly __link: T } =>
	flagType("string", { pre: [linkPre(target)], post: [linkPost(target)] }) as unknown as FlagTypeOf<"string"> & {
		readonly __link: T;
	};

/**
 * Defines a boolean-valued flag linked to another flag `target` in the
 * same schema; see `linkedString()`.
 */
export const linkedBoolean = <T extends string>(target: T): FlagTypeOf<"boolean"> & { readonly __link: T } =>
	flagType("boolean", { pre: [linkPre(target)], post: [linkPost(target)] }) as unknown as FlagTypeOf<"boolean"> & {
		readonly __link: T;
	};
