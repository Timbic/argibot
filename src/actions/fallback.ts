import type { FallbackAction, FlagOption, Internal } from "~/types";

export const fallback = <V>(value: V): FallbackAction<V> =>
	({ apply: (spec) => void (spec.default = value as FlagOption["default"]) }) as Internal<FallbackAction<V>>;
