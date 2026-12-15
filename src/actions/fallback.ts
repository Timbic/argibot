import type { FallbackAction, FlagOption, Internal } from "~/types";

export const fallback = <V>(value: V): FallbackAction<V> => ({ default: value as FlagOption["default"] }) as Internal<FallbackAction<V>>;
