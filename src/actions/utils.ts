import type { Action, FlagSpec, Internal } from "~/types";

export const action = <K extends string>(_kind: K, apply: (spec: FlagSpec) => void): Action<K> =>
	({ apply }) as unknown as Internal<Action<K>>;
