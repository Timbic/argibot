import type { AliasAction, Argv, Internal } from "~/types";

type CharTuple<S extends string> = S extends `${infer Head}${infer Tail}` ? [Head, ...CharTuple<Tail>] : [];

type IsSingleChar<S extends string> = string extends S ? false : CharTuple<S>["length"] extends 1 ? true : false;

export const alias = <S extends string>(short: S & (IsSingleChar<S> extends true ? unknown : never)): AliasAction<S> =>
	({
		short,
		post: [
			(argv: Argv, name: string, flagShort: string | undefined) => {
				const value = argv[name];
				if (value !== undefined) argv[(flagShort ?? short) as string] = value;
			},
		],
	}) as unknown as Internal<AliasAction<S>>;
