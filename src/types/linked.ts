import type { FlagType, PostProcessor, PreProcessor } from "~/types";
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

/** A flag type of underlying type `U` linked to the flag named `T` (type-level only). */
export type LinkedFlagOf<U extends FlagType["type"], T extends string> = FlagTypeOf<U> & { readonly __link: T };

/**
 * Defines a string-valued flag linked to another flag in the same
 * schema. Each linked flag is another name for the target's value, working
 * around `parseArgs` one-short-per-flag limit. Declare the linked flag
 * after its target so the copy sees transformed values.
 *
 * `InferOutput` types the linked flag after its target. The target must be present
 * in the schema with the same type (enforced by TypeScript).
 *
 * @param target Name of the other flag in the same schema to link to (its long name, without `--`).
 * @returns A flag type for use as the root of `pipe()`.
 */
export const linkedString = <T extends string>(target: T) =>
	flagType("string", { pre: [linkPre(target)], post: [linkPost(target)] }) as unknown as LinkedFlagOf<"string", T>;

/**
 * Same as {@link linkedString}, but for boolean-valued flags.
 *
 * @param target Name of the other flag in the same schema to link to (its long name, without `--`).
 * @returns A flag type for use as the root of `pipe()`.
 */
export const linkedBoolean = <T extends string>(target: T) =>
	flagType("boolean", { pre: [linkPre(target)], post: [linkPost(target)] }) as unknown as LinkedFlagOf<"boolean", T>;
