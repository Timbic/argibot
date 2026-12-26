import type { parseArgs, ParseArgsOptionDescriptor, ParseArgsOptionsConfig } from "node:util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Default = Record<string, any>;

export type Argv<T = Default> = T & { _: string[] };

export type FlagOption = ParseArgsOptionDescriptor;

/**
 * The underlying type of a flag type (the root of `pipe()`), fixed when
 * the flag type is created via `string()`, `boolean()`, or `flagType()`.
 */
export type FlagType = Readonly<Pick<FlagOption, "type">> & WithKind<"flag", FlagOption["type"], unknown>;

export type PipeResult = FlagOption & { readonly __value: unknown; readonly __required: boolean; readonly __shorts: string };

export type SchemaConfig = Record<string, PipeResult>;

/** The link target name carried (type-level only) by a linked spec, or `never`. */
export type LinkTarget<Spec> = Spec extends { readonly __link: infer T } ? T : never;

/**
 * Per-key validation for linked flags: a linked spec whose target is
 * missing from the config or has a different underlying `type` maps to
 * `never`, making the schema argument unassignable.
 */
export type LinkedMismatch<C extends SchemaConfig> = {
	[K in keyof C as [LinkTarget<C[K]>] extends [never] ? never : K]?: LinkTarget<C[K]> extends keyof C
		? [C[LinkTarget<C[K]>]["type"], C[K]["type"]] extends [C[K]["type"], C[LinkTarget<C[K]>]["type"]]
			? unknown
			: never
		: never;
};

export type Schema<out C extends SchemaConfig = SchemaConfig> = {
	options: ParseArgsOptionsConfig;
	readonly _bound: readonly (readonly [string, FlagSpec])[];
	readonly _config?: C;
};

/**
 * Runs before parsing with the argument list, the flag's name, and its
 * short (if any). May mutate the list in place or return a replacement.
 */
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type PreProcessor = (args: string[], name: string, short?: string) => string[] | void;

/**
 * Runs after parsing with the parsed values, the flag's name, and its
 * short (if any). Mutates `argv` in place.
 */
export type PostProcessor = (argv: Argv, name: string, short?: string) => void;

/**
 * A complete flag specification: `parseArgs` options plus the `pre`
 * processors (run before parsing) and `post` processors (run after
 * parsing) that `parse()` applies for this flag. Produced by `pipe()`.
 */
export type FlagSpec = FlagOption & {
	pre?: PreProcessor[];
	post?: PostProcessor[];
};

/**
 * Option fields and processors describing a stage.
 *
 * `pre` processors run before parsing and may return a replacement
 * argument list; `post` processors run after parsing. Each accepts a
 * single processor or an array. Used as the descriptor argument of the
 * custom-stage factories (`flagType()`, `action()`, `transformation()`);
 * `pipe()` itself only accepts factory results, not bare descriptors.
 */
export type StageDescriptor = Omit<Partial<FlagOption>, "type"> & {
	pre?: PreProcessor | PreProcessor[];
	post?: PostProcessor | PostProcessor[];
};

/**
 * What the custom-stage factories accept: a single post-processor, or a
 * `StageDescriptor`.
 */
export type StageInput = PostProcessor | StageDescriptor;

/**
 * A single token produced by parsing the argument list: an option (with
 * its name, raw form, and value if any), a positional, or the `--`
 * terminator.
 */
export type GuardToken = NonNullable<ReturnType<typeof parseArgs>["tokens"]>[number];

/**
 * Handles the parsed tokens after parsing, for example to detect or
 * report unknown flags.
 *
 * Receives every token produced from the portion of the argument list
 * before the `--` terminator (options and positionals), and the
 * resolved options configuration. Pass an instance to `parse()`'s
 * `unknown` argument. The recommended `guard()` builds the common
 * unknown-flag reporting handler on top of this signature.
 */
export type UnknownHandler = (tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void;

declare const _KIND: unique symbol;
export type WithKind<out Cls extends string, out K extends string, out V = true> = { readonly [_KIND]: readonly [Cls, K, V] };

export type BrandedStage<Cls extends string, K extends string, V, D> = WithKind<Cls, K, V> & (D extends StageDescriptor ? D : object);

export type Has<S extends readonly unknown[], X> = [Extract<S[number], X>] extends [never] ? false : true;

export type HasMultiple<S extends readonly unknown[]> = Has<S, WithKind<string, "multiple", unknown> | { readonly multiple: true }>;

export type BaseTypeMap = {
	string: string;
	boolean: boolean;
};

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, string, infer V] } ? V : never;

export type ValueOfKind<S extends readonly unknown[], K extends string> = ValueOf<Extract<S[number], WithKind<string, K, unknown>>>;
