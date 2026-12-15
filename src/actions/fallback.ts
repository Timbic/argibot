import type { FlagOption } from "~/types";
import { action, type Action } from "./utils";

export type FallbackAction<V = unknown> = Action<"fallback", V>;

export const fallback = <V extends FlagOption["default"]>(value: V): FallbackAction<V> =>
	action("fallback", { default: value }) as unknown as FallbackAction<V>;
