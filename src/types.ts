/* eslint-disable @typescript-eslint/no-invalid-void-type */
import type { ParseArgsOptionsConfig } from "node:util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Default = Record<string, any>;
export type Argv<T = Default> = T & { _: string[] };

export type FlagOption = {
	type: "string" | "boolean";
	short?: string;
	multiple?: boolean;
	default?: string | boolean | string[] | boolean[];
};

export type FlagType = {
	readonly type: "string" | "boolean";
};

export type StringFlagType = {
	readonly type: "string";
};

export type BooleanFlagType = {
	readonly type: "boolean";
};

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

export type PipeStage = FlagStage | StageDescriptor;
declare const _TRANSFORM: unique symbol;
declare const _ACTION: unique symbol;
declare const _GUARD: unique symbol;
declare const _KIND: unique symbol;

export type Brand<in S extends symbol, out V = true> = { readonly [K in S]: V };

export type UnknownGuard = Brand<typeof _GUARD>;

export type GuardToken = {
	kind: string;
	name?: string;
	rawName?: string;
};

export type InternalUnknownGuard = UnknownGuard & ((tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void);

export type WithKind<out K extends string, out V = true> = Brand<typeof _KIND, readonly [K, V]>;

export type FlagTransformation = Brand<typeof _TRANSFORM>;

export type Transformation<K extends string = string, V = true> = FlagTransformation & WithKind<K, V>;

export type NumberTransformation = Transformation<"number">;

export type FlagAction = Brand<typeof _ACTION>;

export type Action<K extends string = string, V = true> = FlagAction & WithKind<K, V>;

export type AliasAction<S extends string = string> = Action<"alias", S>;

export type MultipleAction = Action<"multiple">;

export type FallbackAction<V = unknown> = Action<"fallback", V>;

export type PipeSpec<R extends FlagType, S extends readonly unknown[]> = FlagOption & {
	readonly type: R["type"];
	readonly __value: ValueFor<R, S>;
	readonly __required: HasKindOf<S, "fallback"> extends true ? true : HasBareDefault<S>;
	readonly __shorts: ShortsOfStages<S>;
};

export type Internal<T> = T & StageData;

export type InternalStage = Internal<FlagTransformation> | Internal<FlagAction>;

export type FlagStage = FlagTransformation | FlagAction;

export type IsOrdered<S extends readonly unknown[], SeenAction extends boolean = false> = S extends readonly [
	infer Head,
	...infer Rest extends readonly unknown[],
]
	? Head extends FlagAction
		? IsOrdered<Rest, true>
		: Head extends FlagTransformation
			? SeenAction extends true
				? false
				: IsOrdered<Rest, false>
			: IsOrdered<Rest, SeenAction>
	: true;

type KindOf<T> = T extends { readonly [_KIND]: readonly [infer K, unknown] } ? (string extends K ? never : K) : never;

type HasMultiple<S extends readonly unknown[]> =
	HasKindOf<S, "multiple"> extends true ? true : [Extract<S[number], { readonly multiple: true }>] extends [never] ? false : true;

type HasBareDefault<S extends readonly unknown[]> = true extends (
	S[number] extends infer T
		? T extends { default: unknown }
			? Pick<T, "default"> extends Required<Pick<T, "default">>
				? true
				: false
			: false
		: never
)
	? true
	: false;

export type ExpectedDefault<R extends FlagType, S extends readonly unknown[]> =
	HasMultiple<S> extends true ? (R["type"] extends "string" ? string[] : boolean[]) : R["type"] extends "string" ? string : boolean;

export type IsValidFallback<S extends readonly unknown[], Expected> = [
	ValueOf<Extract<S[number], { readonly [_KIND]: readonly ["fallback", unknown] }>>,
] extends [Expected]
	? true
	: false;

export type HasDuplicateKind<S extends readonly unknown[]> = S extends readonly [infer Head, ...infer Rest extends readonly unknown[]]
	? [KindOf<Head>] extends [never]
		? HasDuplicateKind<Rest>
		: [Extract<Rest[number], { readonly [_KIND]: readonly [KindOf<Head>, unknown] }>] extends [never]
			? HasDuplicateKind<Rest>
			: true
	: false;

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, infer V] } ? V : never;

type HasKindOf<S extends readonly unknown[], K extends string> = [Extract<S[number], { readonly [_KIND]: readonly [K, unknown] }>] extends [
	never,
]
	? false
	: true;

type CoreFor<R extends FlagType, S extends readonly unknown[]> = R["type"] extends "string"
	? HasKindOf<S, "number"> extends true
		? string | number
		: string
	: boolean;

type ValueFor<R extends FlagType, S extends readonly unknown[]> = HasMultiple<S> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;

type ShortsOfStages<S extends readonly unknown[]> = S extends readonly [infer Head, ...infer Rest extends readonly unknown[]]
	? ([KindOf<Head>] extends ["alias"] ? (string extends ValueOf<Head> ? never : ValueOf<Head>) : never) | ShortsOfStages<Rest>
	: never;

type PlainCore<Spec> = Spec extends { readonly type: "string" }
	? string
	: Spec extends { readonly type: "boolean" }
		? boolean
		: string | boolean;

type OutputValue<Spec> = Spec extends { readonly __value: infer V }
	? V
	: Spec extends { multiple: true }
		? PlainCore<Spec>[]
		: PlainCore<Spec>;

type OutputRequired<Spec> = Spec extends { readonly __required: infer R }
	? R
	: Spec extends { default: unknown }
		? Pick<Spec, "default"> extends Required<Pick<Spec, "default">>
			? true
			: false
		: false;

type OutputShorts<Spec> = Spec extends { readonly __shorts: infer Sh }
	? Sh
	: Spec extends { short: infer Sh }
		? string extends Sh
			? never
			: Sh
		: never;

type EntryFor<Spec, K extends string> =
	OutputRequired<Spec> extends true ? { [P in K]: OutputValue<Spec> } : { [P in K]?: OutputValue<Spec> };

type AliasEntryFor<Spec, Sh extends string> =
	OutputRequired<Spec> extends true ? { [P in Sh]: OutputValue<Spec> } : { [P in Sh]?: OutputValue<Spec> };

type AllEntries<C extends SchemaConfig> =
	| { [K in keyof C]: EntryFor<C[K], K & string> }[keyof C]
	| { [K in keyof C]: { [Sh in OutputShorts<C[K]> & string]: AliasEntryFor<C[K], Sh> }[OutputShorts<C[K]> & string] }[keyof C];

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (value: infer I) => void ? I : never;

type FromConfig<C extends SchemaConfig> = UnionToIntersection<AllEntries<C>> & { _: string[] };

export type InferOutput<T> = T extends { readonly _config?: infer C }
	? C extends SchemaConfig
		? FromConfig<C>
		: T extends SchemaConfig
			? FromConfig<T>
			: never
	: T extends SchemaConfig
		? FromConfig<T>
		: never;
