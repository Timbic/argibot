import { action, type Action } from "./utils";

export type AliasAction<S extends string = string> = Action<"alias", S>;

type SingleChar<S extends string> = string extends S
	? never
	: S extends ""
		? never
		: S extends `${infer _F}${infer R}`
			? R extends ""
				? unknown
				: never
			: never;

export const alias = <S extends string>(short: S & SingleChar<S>): AliasAction<S> =>
	action("alias", {
		short,
		post: (argv, name, flagShort) => {
			const value = argv[name];
			if (value !== undefined) argv[flagShort ?? short] = value;
		},
	}) as unknown as AliasAction<S>;
