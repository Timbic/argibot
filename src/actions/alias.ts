import { action, type Action } from "./utils";

type SingleChar<S extends string> = S extends `${infer _}${infer R}` ? (R extends "" ? (string extends S ? never : S) : never) : never;

/**
 * Adds a single-character short alternative for a flag.
 *
 * The parsed value is available under both the flag name and the short
 * key in the output.
 *
 * Use each short only once per schema, and avoid shorts that collide
 * with single-character flag names (`--x` gets `-x` by default). Such
 * collisions lead to undefined behavior. Reusing the same short in
 * separate schemas is fine. `parseArgs` allows only one short per flag,
 * so for additional names sharing the same value use
 * `linkedString()`/`linkedBoolean()` targeting this flag instead.
 *
 * @param short Exactly one character (`parseArgs` limitations).
 * @returns An action stage for use inside `pipe()`.
 */
export const alias = <S extends string>(short: S & SingleChar<S>) =>
	action("alias", {
		short,
		post: (argv, name, flagShort) => {
			const value = argv[name];
			if (value !== undefined) argv[flagShort!] = value;
		},
	}) as unknown as Action<"alias", S>;
