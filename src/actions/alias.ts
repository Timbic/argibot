import type { AliasAction, Internal } from "~/types";

type CharTuple<S extends string> = S extends `${infer Head}${infer Tail}` ? [Head, ...CharTuple<Tail>] : [];

type IsSingleChar<S extends string> = string extends S ? false : CharTuple<S>["length"] extends 1 ? true : false;

export const alias = <S extends string>(short: S & (IsSingleChar<S> extends true ? unknown : never)): AliasAction<S> =>
	({
		apply: (spec) => {
			spec.short = short;
			(spec.post ??= []).push((argv, name, flagShort) => {
				const value = argv[name];
				if (value !== undefined) argv[(flagShort ?? short) as string] = value;
			});
		},
	}) as Internal<AliasAction<S>>;
