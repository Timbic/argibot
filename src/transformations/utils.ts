import type { FlagSpec, Internal, Transformation } from "~/types";

export const transformation = <K extends string>(_kind: K, apply: (spec: FlagSpec) => void): Transformation<K> =>
	({ apply }) as unknown as Internal<Transformation<K>>;
