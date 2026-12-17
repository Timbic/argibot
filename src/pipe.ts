import type { BaseTypeMap, FlagSpec, FlagType, Has, HasMultiple, StageData, StageDescriptor, ValueOfKind, WithKind } from "./types";
import type { PipeSpec } from "./infer";
import { arr, obj } from "./utils";

type PipeStage = WithKind<"transformation", string, unknown> | WithKind<"action", string, unknown> | StageDescriptor;

type IsOrdered<S extends readonly unknown[]> = S extends readonly [
	WithKind<"action", string, unknown>,
	...infer Rest extends readonly unknown[],
]
	? [Extract<Rest[number], WithKind<"transformation", string, unknown>>] extends [never]
		? IsOrdered<Rest>
		: false
	: S extends readonly [unknown, ...infer Rest extends readonly unknown[]]
		? IsOrdered<Rest>
		: true;

type HasDuplicateInClass<Head, Rest extends readonly unknown[]> =
	Head extends WithKind<infer Cls extends string, infer K extends string, unknown>
		? string extends K
			? false
			: [Extract<Rest[number], WithKind<Cls, K, unknown>>] extends [never]
				? false
				: true
		: false;

type HasDuplicateKind<S extends readonly unknown[]> = S extends readonly [infer Head, ...infer Rest extends readonly unknown[]]
	? HasDuplicateInClass<Head, Rest> extends true
		? true
		: HasDuplicateKind<Rest>
	: false;

type ExpectedDefault<R extends FlagType, S extends readonly unknown[]> =
	HasMultiple<readonly [R, ...S]> extends true ? BaseTypeMap[R["type"]][] : BaseTypeMap[R["type"]];

type ValidStages<R extends FlagType, S extends readonly unknown[]> =
	Has<S, { readonly type: string }> extends true
		? never
		: IsOrdered<S> extends true
			? HasDuplicateKind<S> extends true
				? never
				: [ValueOfKind<S, "fallback">] extends [ExpectedDefault<R, S>]
					? unknown
					: never
			: never;

export const pipe = <R extends FlagType, const S extends readonly PipeStage[]>(
	root: R,
	...stages: S & ValidStages<R, S>
): PipeSpec<R, S> => {
	const spec = {} as FlagSpec;
	for (const part of [root, ...stages] as unknown as (StageData & { type?: FlagSpec["type"] })[]) {
		const { pre, post, ...options } = part;
		obj.assign(spec, options);
		if (pre) (spec.pre ??= []).push(...(arr.isArray(pre) ? pre : [pre]));
		if (post) (spec.post ??= []).push(...(arr.isArray(post) ? post : [post]));
	}
	return spec as unknown as PipeSpec<R, S>;
};
