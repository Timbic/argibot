/* eslint-disable @typescript-eslint/no-invalid-void-type */
import { parseArgs, type ParseArgsOptionsConfig } from "node:util";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Default = Record<string, any>;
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
	_pre?: GlobalPreProcessor[];
	_post?: GlobalPostProcessor[];
	readonly _config?: C;
};

type PreProcessor = (args: string[], name: string, short?: string) => string[] | void;

type PostProcessor = (argv: Argv, name: string, short?: string) => void;

type GlobalPreProcessor = (args: string[]) => string[] | void;

type GlobalPostProcessor = (argv: Argv) => void;

export type FlagSpec = FlagOption & {
	pre?: PreProcessor[];
	post?: PostProcessor[];
};
declare const _TRANSFORM: unique symbol;
declare const _ACTION: unique symbol;
declare const _GUARD: unique symbol;
declare const _KIND: unique symbol;

type Brand<in S extends symbol, out V = true> = { readonly [K in S]: V };

export type UnknownGuard = Brand<typeof _GUARD>;

type GuardToken = {
	kind: string;
	name?: string;
	rawName?: string;
};

type InternalUnknownGuard = UnknownGuard & ((tokens: readonly GuardToken[], options: ParseArgsOptionsConfig) => void);

type WithKind<out K extends string, out V = true> = Brand<typeof _KIND, readonly [K, V]>;

export type FlagTransformation = Brand<typeof _TRANSFORM>;

export type Transformation<K extends string = string, V = true> = FlagTransformation & WithKind<K, V>;

export type NumberTransformation = Transformation<"number">;

export type FlagAction = Brand<typeof _ACTION>;

export type Action<K extends string = string, V = true> = FlagAction & WithKind<K, V>;

export type AliasAction<S extends string = string> = Action<"alias", S>;

export type MultipleAction = Action<"multiple">;

export type FallbackAction<V = unknown> = Action<"fallback", V>;

export type PipeSpec<R extends FlagType, S extends readonly FlagStage[]> = FlagOption & {
	readonly type: R["type"];
	readonly __value: ValueFor<R, S>;
	readonly __required: HasKindOf<S, "fallback">;
	readonly __shorts: ShortsOfStages<S>;
};

type Internal<T> = T & {
	readonly apply: (spec: FlagSpec) => void;
};

type InternalStage = Internal<FlagTransformation> | Internal<FlagAction>;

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

type KindOf<T> = T extends { readonly [_KIND]: readonly [infer K, unknown] } ? (string extends K ? never : K) : never;

type HasMultiple<S extends readonly FlagStage[]> = HasKindOf<S, "multiple">;

type ExpectedDefault<R extends FlagType, S extends readonly FlagStage[]> =
	HasMultiple<S> extends true ? (R["type"] extends "string" ? string[] : boolean[]) : R["type"] extends "string" ? string : boolean;

type IsValidFallback<S extends readonly FlagStage[], Expected> = [
	ValueOf<Extract<S[number], { readonly [_KIND]: readonly ["fallback", unknown] }>>,
] extends [Expected]
	? true
	: false;

type HasDuplicateKind<S extends readonly FlagStage[]> = S extends readonly [
	infer Head extends FlagStage,
	...infer Rest extends readonly FlagStage[],
]
	? [KindOf<Head>] extends [never]
		? HasDuplicateKind<Rest>
		: [Extract<Rest[number], { readonly [_KIND]: readonly [KindOf<Head>, unknown] }>] extends [never]
			? HasDuplicateKind<Rest>
			: true
	: false;

type ValueOf<T> = T extends { readonly [_KIND]: readonly [unknown, infer V] } ? V : never;

type HasKindOf<S extends readonly FlagStage[], K extends string> = [
	Extract<S[number], { readonly [_KIND]: readonly [K, unknown] }>,
] extends [never]
	? false
	: true;

type CoreFor<R extends FlagType, S extends readonly FlagStage[]> = R["type"] extends "string"
	? HasKindOf<S, "number"> extends true
		? string | number
		: string
	: boolean;

type ValueFor<R extends FlagType, S extends readonly FlagStage[]> = HasKindOf<S, "multiple"> extends true ? CoreFor<R, S>[] : CoreFor<R, S>;

type ShortsOfStages<S extends readonly FlagStage[]> = S extends readonly [
	infer Head extends FlagStage,
	...infer Rest extends readonly FlagStage[],
]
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

const ob = Object;

const mapFlag =
	(fn: (value: unknown) => unknown) =>
	(argv: Argv, name: string): void => {
		const value = argv[name];
		if (Array.isArray(value)) for (let index = 0; index < value.length; index++) value[index] = fn(value[index]);
		else if (value !== undefined) argv[name] = fn(value);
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
	}) as Internal<StringFlagType>;

const coerceBoolean = (value: unknown): boolean => (typeof value === "boolean" ? value : String(value).toLowerCase() !== "false");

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
			(spec.post ??= []).push(mapFlag(coerceBoolean));
		},
	}) as Internal<BooleanFlagType>;

const coerceNumber = (value: unknown): unknown => (typeof value === "string" && +value * 0 === 0 ? +value : value);

export const number = (): NumberTransformation =>
	({
		apply: (spec) => {
			(spec.post ??= []).push(mapFlag(coerceNumber));
		},
	}) as Internal<NumberTransformation>;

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

export const multiple = (): MultipleAction => ({ apply: (spec) => void (spec.multiple = true) }) as Internal<MultipleAction>;

export const fallback = <V>(value: V): FallbackAction<V> =>
	({ apply: (spec) => void (spec.default = value as FlagOption["default"]) }) as Internal<FallbackAction<V>>;

export const pipe = <R extends FlagType, S extends readonly FlagStage[]>(
	root: R,
	...stages: S &
		(IsOrdered<S> extends true
			? HasDuplicateKind<S> extends true
				? never
				: IsValidFallback<S, ExpectedDefault<R, S>> extends true
					? unknown
					: never
			: never)
): PipeSpec<R, S> => {
	const spec = {} as FlagSpec;
	(root as unknown as Internal<FlagType>).apply(spec);
	for (const stage of stages as readonly InternalStage[]) stage.apply(spec);
	return spec as unknown as PipeSpec<R, S>;
};

export const transformation = <K extends string>(_kind: K, apply: (spec: FlagSpec) => void): Transformation<K> =>
	({ apply }) as unknown as Internal<Transformation<K>>;

export const action = <K extends string>(_kind: K, apply: (spec: FlagSpec) => void): Action<K> =>
	({ apply }) as unknown as Internal<Action<K>>;

const expandClusters = (args: string[], shortNames: ReadonlyMap<string, string>): string[] => {
	let out: string[] | undefined;
	for (let index = 0; index < args.length; index++) {
		const token = args[index];
		if (token === "--") {
			if (out) out.push(...args.slice(index));
			break;
		}
		if (typeof token !== "string" || token.length <= 2 || token[0] !== "-" || token[1] === "-") {
			out?.push(token);
			continue;
		}
		const eq = token.indexOf("=");
		const end = eq === -1 ? token.length : eq;
		if (end === 1) {
			out?.push(token);
			continue;
		}
		out ??= args.slice(0, index);
		for (let pos = 1; pos < end; pos++) {
			if (pos === end - 1 && eq !== -1) {
				const canonical = shortNames.get(token[pos]);
				out.push(canonical === undefined ? `-${token[pos]}${token.slice(eq)}` : `--${canonical}${token.slice(eq)}`);
			} else out.push(`-${token[pos]}`);
		}
	}
	return out ?? args;
};

export const schema = <C extends SchemaConfig>(config: C): Schema<C> => {
	const options: ParseArgsOptionsConfig = {};
	const shortNames = new Map<string, string>();
	const _pre: GlobalPreProcessor[] = [(args) => expandClusters(args, shortNames)];
	const _post: GlobalPostProcessor[] = [];

	for (const name in config) {
		const spec = config[name] as FlagSpec | undefined;
		if (!spec) continue;
		const short = spec.short ?? (name.length === 1 ? name : undefined);
		if (short !== undefined && !shortNames.has(short)) shortNames.set(short, name);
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
		if (postProcessors) for (const fn of postProcessors) _post.push((argv) => fn(argv, name, short));
	}

	return { options, _pre, _post };
};

export const guard = (onUnknown: (flag: string) => void): UnknownGuard =>
	((tokens: readonly GuardToken[], options: ParseArgsOptionsConfig): void => {
		for (const token of tokens) {
			if (token.kind === "option" && token.name !== undefined && !ob.hasOwn(options, token.name)) onUnknown(token.rawName!);
		}
	}) as unknown as UnknownGuard;

export const parse = <T = Default>(config: Partial<Schema> = {}, args: string[] = [], unknown?: UnknownGuard): Argv<T> => {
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

	const argv = parsed.values as Argv<T>;
	argv._ = parsed.positionals;
	ob.setPrototypeOf(argv, ob.prototype);

	if (_post) for (const fn of _post) fn(argv);
	return argv;
};
