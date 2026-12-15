import type { FlagType, StageInput } from "~/types";
import { makeStage } from "~/utils";

export type FlagTypeOf<T extends FlagType["type"] = FlagType["type"]> = {
	readonly type: T;
};

export const flagType = <T extends FlagType["type"]>(type: T, stage?: StageInput): FlagTypeOf<T> =>
	({ type, ...(stage ? makeStage(type, stage) : {}) }) as unknown as FlagTypeOf<T>;
