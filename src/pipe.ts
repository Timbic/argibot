import type {
	ExpectedDefault,
	FlagSpec,
	FlagType,
	HasDuplicateKind,
	IsOrdered,
	IsValidFallback,
	PipeSpec,
	StageData,
	StageDescriptor,
	WithKind,
} from "./types";
import { arr, obj } from "./utils";

type FlagStage = WithKind<"transformation", string, unknown> | WithKind<"action", string, unknown>;

export type PipeStage = FlagStage | StageDescriptor;

type HasTypeStage<S extends readonly unknown[]> = [Extract<S[number], { readonly type: string }>] extends [never] ? false : true;

export const pipe = <R extends FlagType, const S extends readonly PipeStage[]>(
	root: R,
	...stages: S &
		(HasTypeStage<S> extends true
			? never
			: IsOrdered<S> extends true
				? HasDuplicateKind<S> extends true
					? never
					: IsValidFallback<S, ExpectedDefault<R, S>> extends true
						? unknown
						: never
				: never)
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
