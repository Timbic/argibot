/* eslint-disable @typescript-eslint/no-invalid-void-type */
import { parseArgs, type ParseArgsOptionsConfig } from "node:util";

export type Argv = Record<string, unknown> & { _: string[] };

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

export type Schema = {
	options: ParseArgsOptionsConfig;
	_pre?: GlobalPreProcessor[];
	_post?: GlobalPostProcessor[];
};

type PreProcessor = (args: string[], name: string, short?: string) => string[] | void;

type PostProcessor = (argv: Argv, name: string) => void;

type GlobalPreProcessor = (args: string[]) => string[] | void;

type GlobalPostProcessor = (argv: Argv) => void;

type FlagSpec = FlagOption & {
	pre?: PreProcessor[];
	post?: PostProcessor[];
};
declare const TRANSFORM: unique symbol;
declare const ACTION: unique symbol;
declare const GUARD: unique symbol;
declare const MULTIPLE: unique symbol;
declare const DEFAULT_VALUE: unique symbol;

export type UnknownGuard = {
	readonly [GUARD]: true;
};

type GuardToken = {
	kind: string;
	name?: string;
	rawName?: string;
};

type InternalUnknownGuard = UnknownGuard & ((tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void);

export type FlagTransformation = {
	readonly [TRANSFORM]: true;
};

export type FlagAction = {
	readonly [ACTION]: true;
};

export type MultipleAction = FlagAction & {
	readonly [MULTIPLE]: true;
};

export type FallbackAction<V = unknown> = FlagAction & {
	readonly [DEFAULT_VALUE]: V;
};

type InternalTransformation = FlagTransformation & {
	readonly apply: (spec: FlagSpec) => void;
};

type InternalAction = FlagAction & {
	readonly apply: (spec: FlagSpec) => void;
};

type InternalMultipleAction = MultipleAction & {
	readonly apply: (spec: FlagSpec) => void;
};

type InternalFallbackAction<V> = FallbackAction<V> & {
	readonly apply: (spec: FlagSpec) => void;
};

type InternalStage = InternalTransformation | InternalAction;

type InternalFlagType<T extends FlagType = FlagType> = T & {
	readonly apply: (spec: FlagSpec) => void;
};

type FlagStage = FlagTransformation | FlagAction;

type IsOrdered<S extends readonly FlagStage[], SeenAction extends boolean = false> = S extends readonly [
	infer Head extends FlagStage,
	...infer Rest extends readonly FlagStage[],
]
	? Head extends FlagAction
		? IsOrdered<Rest, true>
		: SeenAction extends true
			? false
			: IsOrdered<Rest, false>
	: true;

type HasMultiple<S extends readonly FlagStage[]> = S extends readonly [
	infer Head extends FlagStage,
	...infer Rest extends readonly FlagStage[],
]
	? Head extends { readonly [MULTIPLE]: true }
		? true
		: HasMultiple<Rest>
	: false;

type ExpectedDefault<R extends FlagType, S extends readonly FlagStage[]> =
	HasMultiple<S> extends true ? (R["type"] extends "string" ? string[] : boolean[]) : R["type"] extends "string" ? string : boolean;

type IsValidFallback<S extends readonly FlagStage[], Expected> = S extends readonly [
	infer Head extends FlagStage,
	...infer Rest extends readonly FlagStage[],
]
	? (Head extends { readonly [DEFAULT_VALUE]: infer V } ? ([V] extends [Expected] ? true : false) : true) extends infer Ok
		? Ok extends true
			? IsValidFallback<Rest, Expected>
			: false
		: false
	: true;

const ob = Object;

const mapFlag = (argv: Argv, name: string, fn: (value: unknown) => unknown): void => {
	const value = argv[name];
	if (Array.isArray(value)) {
		value.forEach((item, index) => {
			value[index] = fn(item);
		});
	} else if (value !== undefined) {
		argv[name] = fn(value);
	}
};

const scanExactFlag = (
	args: string[],
	name: string,
	short: string | undefined,
	rewrite: (args: string[], index: number, next: unknown) => void,
): void => {
	const long = `--${name}`;
	const alias = short === undefined ? undefined : `-${short}`;
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") break;
		if (token !== long && token !== alias) continue;
		rewrite(args, index, args[index + 1]);
	}
};

const protectString = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === undefined || (typeof next === "string" && next.startsWith("-"))) input[index] = `--${name}=`;
	});

export const string = (): StringFlagType =>
	({
		type: "string",
		apply: (spec) => {
			spec.type = "string";
			(spec.pre ??= []).push(protectString);
		},
	}) as InternalFlagType<StringFlagType>;

const coerceBoolean = (value: unknown): boolean => (String(value).toLowerCase() === "false" ? false : true);

const protectBoolean = (args: string[], name: string, short?: string): void =>
	scanExactFlag(args, name, short, (input, index, next) => {
		if (next === "true" || next === "false") {
			input[index] = `--${name}=${next}`;
			input.splice(index + 1, 1);
		}
	});

export const boolean = (): BooleanFlagType =>
	({
		type: "boolean",
		apply: (spec) => {
			spec.type = "boolean";
			(spec.pre ??= []).push(protectBoolean);
			(spec.post ??= []).push((argv, name) => mapFlag(argv, name, coerceBoolean));
		},
	}) as InternalFlagType<BooleanFlagType>;

const coerceNumber = (value: unknown): unknown => {
	if (typeof value !== "string") return value;
	const numeric = +value;
	return numeric * 0 === 0 ? numeric : value;
};

export const number = (): FlagTransformation =>
	({
		apply: (spec) => {
			(spec.post ??= []).push((argv, name) => mapFlag(argv, name, coerceNumber));
		},
	}) as InternalTransformation;

type CharTuple<S extends string> = S extends `${infer Head}${infer Tail}` ? [Head, ...CharTuple<Tail>] : [];

type IsSingleChar<S extends string> = string extends S ? false : CharTuple<S>["length"] extends 1 ? true : false;

export const alias = <S extends string>(short: S & (IsSingleChar<S> extends true ? unknown : never)): FlagAction =>
	({
		apply: (spec) => {
			spec.short = short;
			(spec.post ??= []).push((argv, name) => {
				const value = argv[name];
				if (value !== undefined) argv[short as string] = value;
			});
		},
	}) as InternalAction;

export const multiple = (): MultipleAction => ({ apply: (spec) => void (spec.multiple = true) }) as InternalMultipleAction;

export const fallback = <V>(value: V): FallbackAction<V> =>
	({ apply: (spec) => void (spec.default = value as FlagOption["default"]) }) as InternalFallbackAction<V>;

export const pipe = <R extends FlagType, S extends readonly FlagStage[]>(
	root: R,
	...stages: S & (IsOrdered<S> extends true ? (IsValidFallback<S, ExpectedDefault<R, S>> extends true ? unknown : never) : never)
): FlagOption => {
	const spec = {} as FlagSpec;
	const all: readonly (InternalFlagType | InternalStage)[] = [
		root as unknown as InternalFlagType,
		...(stages as readonly InternalStage[]),
	];
	for (const stage of all) stage.apply(spec);
	return spec;
};

const expandClusters = (args: string[]): string[] => {
	const out: string[] = [];
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") {
			out.push(...args.slice(index));
			break;
		}
		if (typeof token === "string" && token.length > 2 && token[0] === "-" && token[1] !== "-" && !token.includes("=")) {
			for (const ch of token.slice(1)) out.push(`-${ch}`);
			continue;
		}
		out.push(token);
	}
	return out;
};

export const schema = (config: SchemaConfig): Schema => {
	const options: ParseArgsOptionsConfig = {};
	const _pre: GlobalPreProcessor[] = [expandClusters];
	const _post: GlobalPostProcessor[] = [];

	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = spec.short ?? (name.length === 1 ? name : undefined);
		const preProcessors = spec.pre;
		const postProcessors = spec.post;
		if (preProcessors === undefined && postProcessors === undefined) {
			options[name] = short === spec.short ? spec : { ...spec, short };
			continue;
		}
		const { pre, post, ...option } = spec;
		if (short !== undefined) option.short = short;
		options[name] = option;
		if (preProcessors) for (const fn of preProcessors) _pre.push((args) => fn(args, name, short));
		if (postProcessors) for (const fn of postProcessors) _post.push((argv) => fn(argv, name));
	}

	return { options, _pre, _post };
};

const findUnknownFlags = (tokens: readonly GuardToken[], options: ParseArgsOptionsConfig): string[] => {
	const unknown: string[] = [];
	for (const token of tokens) {
		if (token.kind === "option" && token.name !== undefined && !ob.hasOwn(options, token.name)) unknown.push(token.rawName!);
	}
	return unknown;
};

export const guard = (onUnknown: (flag: string) => void): UnknownGuard => {
	const fn = (tokens: readonly GuardToken[], options: ParseArgsOptionsConfig): void => {
		for (const flag of findUnknownFlags(tokens, options)) onUnknown(flag);
	};
	return fn as unknown as UnknownGuard;
};

export const parse = (config: Partial<Schema> = {}, args: string[] = [], unknown?: UnknownGuard): Argv => {
	const { options = {}, _pre, _post } = config;

	let input = [...args];
	if (_pre) for (const fn of _pre) input = fn(input) ?? input;

	const parsed = parseArgs({
		args: input,
		options,
		strict: false,
		allowPositionals: true,
		allowNegative: true,
		tokens: unknown !== undefined,
	});

	if (unknown) (unknown as InternalUnknownGuard)((parsed as { tokens?: readonly GuardToken[] }).tokens ?? [], options);

	const argv = parsed.values as Argv;
	argv._ = parsed.positionals;
	ob.setPrototypeOf(argv, ob.prototype);

	if (_post) for (const fn of _post) fn(argv);
	return argv;
};
