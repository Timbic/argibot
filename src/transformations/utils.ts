import type { StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

export type Transformation<K extends string = string, V = true> = WithKind<"transformation", K, V>;

export const transformation = makeStage as unknown as <K extends string>(_kind: K, stage: StageInput) => Transformation<K>;
