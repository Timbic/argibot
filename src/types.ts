/* eslint-disable @typescript-eslint/no-invalid-void-type */
import type { parseArgs, ParseArgsOptionDescriptor, ParseArgsOptionsConfig } from "node:util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Default = Record<string, any>;
/**
 * The result of `parse()`
 */
export type Argv<T = Default> = T & { _: string[] };

/**
 * An option definition as consumed by `node:util`'s `parseArgs`: its
 * `type` (`"string"` or `"boolean"`), optional single-character `short`,
 * `multiple` collection, and `default` value.
 */
export type FlagOption = ParseArgsOptionDescriptor;

/**
 * The underlying type of a flag type (the root of `pipe()`), fixed when
 * the flag type is created via `string()`, `boolean()`, or `flagType()`.
 */
export type FlagType = Readonly<Pick<FlagOption, "type">> & WithKind<"flag", FlagOption["type"], unknown>;

/**
 * The common shape of every `pipe()` result: a `FlagOption` plus the
 * phantom inference fields `pipe()` stamps on its return type. `PipeSpec`
 * (in `infer.ts`) is the precise version of this shape.
 */
export type PipeResult = FlagOption & { readonly __value: unknown; readonly __required: boolean; readonly __shorts: string };

/**
 * A schema configuration: long flag names (without `--`) mapped to the
 * `pipe()` results that define them. Plain option objects are not
 * accepted — the phantom fields only exist on `PipeSpec`s from `pipe()`.
 */
export type SchemaConfig = Record<string, PipeResult>;

/**
 * A prepared schema for `parse()`, created by `schema()`.
 *
 * `options` is ready-made for `node:util`'s `parseArgs`, and `flags`
 * retains the original specs (including their pre/post processors) for
 * `parse()` to apply. Underscore-prefixed fields are internal caching
 * details — do not construct or modify them manually.
 */
export type Schema<out C extends SchemaConfig = SchemaConfig> = {
	options: ParseArgsOptionsConfig;
	flags: Record<string, FlagSpec>;
	readonly _shorts?: ReadonlyMap<string, string>;
	readonly _bound?: readonly (readonly [string, FlagSpec])[];
	readonly _config?: C;
};

export type PreProcessor = (args: string[], name: string, short?: string) => string[] | void;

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
 * The runtime data of a stage: option fields plus its processors, as
 * merged by `pipe()`.
 */
export type StageData = StageDescriptor;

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
 * Receives every token (options, positionals, terminator) and the
 * resolved options configuration. Pass an instance to `parse()`'s
 * `unknown` argument; the recommended `guard()` builds the common
 * unknown-flag reporting handler on top of this signature.
 */
export type UnknownHandler = (tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void;

declare const _KIND: unique symbol;
export type WithKind<out Cls extends string, out K extends string, out V = true> = { readonly [_KIND]: readonly [Cls, K, V] };

/** A factory-produced stage: its kind brand, intersected with the descriptor fields it was built from, if any. */
export type BrandedStage<Cls extends string, K extends string, V, D> = WithKind<Cls, K, V> & (D extends StageDescriptor ? D : object);

export type Has<S extends readonly unknown[], X> = [Extract<S[number], X>] extends [never] ? false : true;

export type HasMultiple<S extends readonly unknown[]> = Has<S, WithKind<string, "multiple", unknown> | { readonly multiple: true }>;

export type BaseTypeMap = {
	string: string;
	boolean: boolean;
};

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, string, infer V] } ? V : never;

export type ValueOfKind<S extends readonly unknown[], K extends string> = ValueOf<Extract<S[number], WithKind<string, K, unknown>>>;
