import type { FallbackAction, FlagOption } from "~/types";

export const fallback = <V>(value: V): FallbackAction<V> => ({ default: value as FlagOption["default"] }) as unknown as FallbackAction<V>;
