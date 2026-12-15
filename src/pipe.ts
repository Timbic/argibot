import type {
	ExpectedDefault,
	FlagSpec,
	FlagStage,
	FlagType,
	HasDuplicateKind,
	Internal,
	InternalStage,
	IsOrdered,
	IsValidFallback,
	PipeSpec,
} from "./types";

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
