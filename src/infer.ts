import type { BaseTypeMap, FlagType, Has, HasMultiple, PipeResult, SchemaConfig, ValueOfKind, WithKind } from "./types";

export type PipeSpec<R extends FlagType, S extends readonly unknown[]> = PipeResult & {
	readonly type: R["type"];
	readonly __value: HasMultiple<readonly [R, ...S]> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;
	readonly __required: HasKindOf<S, "fallback"> extends true ? true : HasBareDefault<readonly [R, ...S]>;
	readonly __shorts: LiteralString<ValueOfKind<S, "alias">> | ShortsOfProps<readonly [R, ...S]>;
	readonly __link: R extends { readonly __link: infer T } ? T : never;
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

type OutputShorts<Spec extends PipeResult> = Spec["__shorts"];

type KeysOf<Spec extends PipeResult, Name extends string> = Name | (OutputShorts<Spec> & string);

type Prettify<T> = { [K in keyof T]: T[K] } & object;

type SpecValue<C extends SchemaConfig, K extends keyof C> = C[K] extends { readonly __link: infer T }
	? [T] extends [never]
		? C[K]["__value"]
		: T extends keyof C
			? SpecValue<C, T>
			: C[K]["__value"]
	: C[K]["__value"];

type SpecRequired<C extends SchemaConfig, K extends keyof C> = C[K] extends { readonly __link: infer T }
	? [T] extends [never]
		? C[K]["__required"]
		: T extends keyof C
			? SpecRequired<C, T>
			: C[K]["__required"]
	: C[K]["__required"];

type FromConfig<C extends SchemaConfig> = Prettify<
	{
		[K in keyof C as SpecRequired<C, K> extends true ? KeysOf<C[K], K & string> : never]: SpecValue<C, K>;
	} & {
		[K in keyof C as SpecRequired<C, K> extends true ? never : KeysOf<C[K], K & string>]?: SpecValue<C, K>;
	}
>;

/**
 * Infers the output type of a schema created with `schema()`.
 *
 * @example
 * ```ts
 * const config = schema({ port: pipe(string(), fallback("3000")) });
 *
 * type MySchema = InferOutput<typeof config>; // { port: string }
 *
 * const argv = parse<MySchema>(config, args);
 * ```
 */
export type InferOutput<T> = (T extends { readonly _config?: infer C } ? C : T) extends infer Config extends SchemaConfig
	? FromConfig<Config>
	: never;
