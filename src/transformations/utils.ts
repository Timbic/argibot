import type { StageDescriptor, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

export type Transformation<K extends string = string, V = true> = WithKind<"transformation", K, V>;

export const transformation = makeStage as unknown as <K extends string, const D extends StageInput = StageInput>(
	_kind: K,
	stage: D,
) => Transformation<K> & (D extends StageDescriptor ? D : object);
