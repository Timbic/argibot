import { action, type Action } from "./utils";

/**
 * An `alias()` stage carrying the short character `S`.
 */
export type AliasAction<S extends string = string> = Action<"alias", S>;

type SingleChar<S extends string> = S extends `${infer _}${infer R}` ? (R extends "" ? (string extends S ? never : S) : never) : never;

/**
 * Adds a single-character short alternative for a flag.
 *
 * The parsed value is available under both the flag name and the short
 * key in the output.
 *
 * Use each short only once per schema, and avoid shorts that collide
 * with single-character flag names (`--x` gets `-x` by default). Such
 * collisions lead to undefined behavior: which flag receives `-x` input
 * and which value the shared key holds depends on the actions and
 * transformations involved. Reusing the same short in separate schemas
 * is fine.
 *
 * @param short - Exactly one character (`parseArgs` limitations).
 * @returns An action stage for use inside `pipe()`.
 */
export const alias = <S extends string>(short: S & SingleChar<S>): AliasAction<S> =>
	action("alias", {
		short,
		post: (argv, name, flagShort) => {
			const value = argv[name];
			if (value !== undefined) argv[flagShort ?? short] = value;
		},
	}) as unknown as AliasAction<S>;
