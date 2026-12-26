import type { BaseTypeMap, FlagType, Has, HasMultiple, LinkTarget, PipeResult, SchemaConfig, ValueOfKind, WithKind } from "./types";

export type PipeSpec<R extends FlagType, S extends readonly unknown[]> = PipeResult & {
	readonly type: R["type"];
	readonly __value: HasMultiple<readonly [R, ...S]> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;
	readonly __required: HasKindOf<S, "fallback"> extends true ? true : Has<readonly [R, ...S], { default: unknown }>;
	readonly __shorts: LiteralString<ValueOfKind<S, "alias"> | Extract<S[number], { short: unknown; post: unknown }>["short"]>;
} & (R extends { readonly __link: infer T } ? { readonly __link: T } : object);

type HasKindOf<S extends readonly unknown[], K extends string> = Has<S, WithKind<string, K, unknown>>;

type IsCustomValue<K, V> = string extends K
	? false
	: K extends "number"
		? false
		: [V] extends [true]
			? false
			: unknown extends V
				? false
				: true;

type CustomCore<S extends readonly unknown[]> = S extends readonly [...infer Rest, infer Last]
	? Last extends WithKind<"transformation", infer K, infer V>
		? IsCustomValue<K, V> extends true
			? V
			: CustomCore<Rest>
		: CustomCore<Rest>
	: never;

type CoreFor<R extends FlagType, S extends readonly unknown[]> = [CustomCore<S>] extends [never]
	? BaseTypeMap[R["type"]] | ([R["type"], HasKindOf<S, "number">] extends ["string", true] ? number : never)
	: CustomCore<S>;

type LiteralString<T> = T extends string ? (string extends T ? never : T) : never;

type Prettify<T> = { [K in keyof T]: T[K] } & object;

type SpecField<C extends SchemaConfig, K extends keyof C, F extends "__value" | "__required", Seen extends keyof C = never> = K extends Seen
	? C[K][F]
	: [LinkTarget<C[K]>] extends [never]
		? C[K][F]
		: LinkTarget<C[K]> extends infer T
			? T extends keyof C
				? SpecField<C, T, F, Seen | K>
				: C[K][F]
			: C[K][F];

type ResolvedConfig<C extends SchemaConfig> = {
	[K in keyof C]: {
		readonly keys: (K & string) | C[K]["__shorts"];
		readonly required: SpecField<C, K, "__required">;
		readonly value: SpecField<C, K, "__value">;
	};
};

type FromConfig<C extends SchemaConfig, R extends ResolvedConfig<C> = ResolvedConfig<C>> = Prettify<
	{ [K in keyof R as R[K]["required"] extends true ? R[K]["keys"] : never]: R[K]["value"] } & {
		[K in keyof R as R[K]["required"] extends true ? never : R[K]["keys"]]?: R[K]["value"];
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
export type InferOutput<T> = T extends { readonly _config?: infer C extends SchemaConfig }
	? FromConfig<C>
	: T extends SchemaConfig
		? FromConfig<T>
		: never;
