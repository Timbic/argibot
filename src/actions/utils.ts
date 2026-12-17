import type { StageDescriptor, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

export type Action<K extends string = string, V = true> = WithKind<"action", K, V>;

export const action = makeStage as unknown as <K extends string, const D extends StageInput = StageInput>(
	_kind: K,
	stage: D,
) => Action<K> & (D extends StageDescriptor ? D : object);
