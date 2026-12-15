import type { StageInput, Transformation } from "~/types";
import { makeStage } from "~/utils";

export const transformation = makeStage as unknown as <K extends string>(_kind: K, stage: StageInput) => Transformation<K>;
