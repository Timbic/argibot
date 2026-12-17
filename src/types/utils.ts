import type { FlagType, StageDescriptor, StageInput } from "~/types";
import { makeStage } from "~/utils";

export type FlagTypeOf<T extends FlagType["type"] = FlagType["type"]> = {
	readonly type: T;
};

export const flagType = <T extends FlagType["type"], const D extends StageInput = StageInput>(
	type: T,
	stage?: D,
): FlagTypeOf<T> & (D extends StageDescriptor ? D : object) =>
	({ type, ...(stage ? makeStage(type, stage) : {}) }) as unknown as FlagTypeOf<T> & (D extends StageDescriptor ? D : object);
