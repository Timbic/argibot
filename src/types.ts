/* eslint-disable @typescript-eslint/no-invalid-void-type */
import type { parseArgs, ParseArgsOptionDescriptor, ParseArgsOptionsConfig } from "node:util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Default = Record<string, any>;
export type Argv<T = Default> = T & { _: string[] };

export type FlagOption = ParseArgsOptionDescriptor;

export type FlagType = Readonly<Pick<FlagOption, "type">>;

export type SchemaConfig = Record<string, FlagOption>;

export type Schema<out C extends SchemaConfig = SchemaConfig> = {
	options: ParseArgsOptionsConfig;
	flags: Record<string, FlagSpec>;
	readonly _shorts?: ReadonlyMap<string, string>;
	readonly _bound?: readonly (readonly [string, string | undefined, FlagSpec])[];
	readonly _config?: C;
};

export type PreProcessor = (args: string[], name: string, short?: string) => string[] | void;

export type PostProcessor = (argv: Argv, name: string, short?: string) => void;

export type FlagSpec = FlagOption & {
	pre?: PreProcessor[];
	post?: PostProcessor[];
};

export type StageDescriptor = Omit<Partial<FlagOption>, "type"> & {
	pre?: PreProcessor | PreProcessor[];
	post?: PostProcessor | PostProcessor[];
};

export type StageInput = PostProcessor | StageDescriptor;

export type StageData = StageDescriptor;

// parse 3rd argument

export type GuardToken = NonNullable<ReturnType<typeof parseArgs>["tokens"]>[number];

export type UnknownHandler = (tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void;

// end

declare const _KIND: unique symbol;
export type WithKind<out Cls extends string, out K extends string, out V = true> = { readonly [_KIND]: readonly [Cls, K, V] };

export type PipeSpec<R extends FlagType, S extends readonly unknown[]> = FlagOption & {
	readonly type: R["type"];
	readonly __value: ValueFor<R, S>;
	readonly __required: HasKindOf<S, "fallback"> extends true ? true : HasBareDefault<S>;
	readonly __shorts: ShortsOfStages<S>;
};

export type IsOrdered<S extends readonly unknown[]> = S extends readonly [
	WithKind<"action", string, unknown>,
	...infer Rest extends readonly unknown[],
]
	? [Extract<Rest[number], WithKind<"transformation", string, unknown>>] extends [never]
		? IsOrdered<Rest>
		: false
	: S extends readonly [unknown, ...infer Rest extends readonly unknown[]]
		? IsOrdered<Rest>
		: true;

type TupleOf<T> = T extends { readonly [_KIND]: infer Tup extends readonly unknown[] } ? Tup : never;

type HasMultiple<S extends readonly unknown[]> = [
	Extract<S[number], WithKind<string, "multiple", unknown> | { readonly multiple: true }>,
] extends [never]
	? false
	: true;

type HasBareDefault<S extends readonly unknown[]> = [Extract<S[number], { default: unknown }>] extends [never] ? false : true;

type BaseTypeMap = {
	string: string;
	boolean: boolean;
};

export type ExpectedDefault<R extends FlagType, S extends readonly unknown[]> =
	HasMultiple<S> extends true ? BaseTypeMap[R["type"]][] : BaseTypeMap[R["type"]];

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, string, infer V] } ? V : never;

type ValueOfKind<S extends readonly unknown[], K extends string> = ValueOf<Extract<S[number], WithKind<string, K, unknown>>>;

export type IsValidFallback<S extends readonly unknown[], Expected> = [ValueOfKind<S, "fallback">] extends [Expected] ? true : false;

type HasDuplicateInClass<Head, Rest extends readonly unknown[]> =
	TupleOf<Head> extends readonly [infer Cls extends string, infer K extends string, unknown]
		? string extends K
			? false
			: [Extract<Rest[number], WithKind<Cls, K, unknown>>] extends [never]
				? false
				: true
		: false;

export type HasDuplicateKind<S extends readonly unknown[]> = S extends readonly [infer Head, ...infer Rest extends readonly unknown[]]
	? HasDuplicateInClass<Head, Rest> extends true
		? true
		: HasDuplicateKind<Rest>
	: false;

type HasKindOf<S extends readonly unknown[], K extends string> = [Extract<S[number], WithKind<string, K, unknown>>] extends [never]
	? false
	: true;

type CoreFor<R extends FlagType, S extends readonly unknown[]> =
	BaseTypeMap[R["type"]] | (R["type"] extends "string" ? (HasKindOf<S, "number"> extends true ? number : never) : never);

type ValueFor<R extends FlagType, S extends readonly unknown[]> = HasMultiple<S> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;

type LiteralString<T> = T extends string ? (string extends T ? never : T) : never;

type ShortsOfStages<S extends readonly unknown[]> = LiteralString<ValueOfKind<S, "alias">>;

type PlainCore<Spec> = Spec extends { readonly type: infer T extends keyof BaseTypeMap } ? BaseTypeMap[T] : string | boolean;

type OutputValue<Spec> = Spec extends { readonly __value: infer V }
	? V
	: Spec extends { multiple: true }
		? PlainCore<Spec>[]
		: PlainCore<Spec>;

type OutputRequired<Spec> = Spec extends { readonly __required: infer R } ? R : HasBareDefault<[Spec]>;

type OutputShorts<Spec> = Spec extends { readonly __shorts: infer Sh } ? Sh : Spec extends { short: infer Sh } ? LiteralString<Sh> : never;

type KeysOf<Spec, Name extends string> = Name | (OutputShorts<Spec> & string);

type Prettify<T> = { [K in keyof T]: T[K] } & {};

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
