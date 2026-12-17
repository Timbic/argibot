import type { BaseTypeMap, FlagOption, FlagType, Has, HasMultiple, SchemaConfig, ValueOfKind, WithKind } from "./types";

export type PipeSpec<R extends FlagType, S extends readonly unknown[]> = FlagOption & {
	readonly type: R["type"];
	readonly __value: HasMultiple<readonly [R, ...S]> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;
	readonly __required: HasKindOf<S, "fallback"> extends true ? true : HasBareDefault<readonly [R, ...S]>;
	readonly __shorts: LiteralString<ValueOfKind<S, "alias">> | ShortsOfProps<readonly [R, ...S]>;
};

type ShortsOfProps<S extends readonly unknown[]> = S[number] extends infer T
	? T extends { short: infer Sh; post: unknown }
		? LiteralString<Sh>
		: never
	: never;

type HasBareDefault<S extends readonly unknown[]> = Has<S, { default: unknown }>;

type HasKindOf<S extends readonly unknown[], K extends string> = Has<S, WithKind<string, K, unknown>>;

type CustomCore<S extends readonly unknown[]> = S extends readonly [...infer Rest, infer Last]
	? Last extends WithKind<"transformation", infer K extends string, infer V>
		? string extends K
			? CustomCore<Rest>
			: K extends "number"
				? CustomCore<Rest>
				: V extends true
					? CustomCore<Rest>
					: unknown extends V
						? CustomCore<Rest>
						: V
		: CustomCore<Rest>
	: never;

type CoreFor<R extends FlagType, S extends readonly unknown[]> =
	CustomCore<S> extends infer C
		? [C] extends [never]
			? BaseTypeMap[R["type"]] | (R["type"] extends "string" ? (HasKindOf<S, "number"> extends true ? number : never) : never)
			: C
		: never;

type LiteralString<T> = T extends string ? (string extends T ? never : T) : never;

type PlainCore<Spec> = Spec extends { readonly type: infer T extends keyof BaseTypeMap } ? BaseTypeMap[T] : string | boolean;

type PhantomValue<Spec, K extends string, Fallback> = Spec extends { readonly [P in K]: infer V } ? V : Fallback;

type OutputValue<Spec> = PhantomValue<Spec, "__value", Spec extends { multiple: true } ? PlainCore<Spec>[] : PlainCore<Spec>>;

type OutputRequired<Spec> = PhantomValue<Spec, "__required", HasBareDefault<[Spec]>>;

type OutputShorts<Spec> = PhantomValue<Spec, "__shorts", never>;

type KeysOf<Spec, Name extends string> = Name | (OutputShorts<Spec> & string);

type Prettify<T> = { [K in keyof T]: T[K] } & object;

type FromConfig<C extends SchemaConfig> = Prettify<
	{
		[K in keyof C as OutputRequired<C[K]> extends true ? KeysOf<C[K], K & string> : never]: OutputValue<C[K]>;
	} & {
		[K in keyof C as OutputRequired<C[K]> extends true ? never : KeysOf<C[K], K & string>]?: OutputValue<C[K]>;
	} & {
		_: string[];
	}
>;

export type InferOutput<T> = (T extends { readonly _config?: infer C } ? C : T) extends infer Config extends SchemaConfig
	? FromConfig<Config>
	: never;
