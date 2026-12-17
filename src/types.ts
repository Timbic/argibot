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

export type Has<S extends readonly unknown[], X> = [Extract<S[number], X>] extends [never] ? false : true;

export type HasMultiple<S extends readonly unknown[]> = Has<S, WithKind<string, "multiple", unknown> | { readonly multiple: true }>;

export type BaseTypeMap = {
	string: string;
	boolean: boolean;
};

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, string, infer V] } ? V : never;

export type ValueOfKind<S extends readonly unknown[], K extends string> = ValueOf<Extract<S[number], WithKind<string, K, unknown>>>;
