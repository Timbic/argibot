import type { Action, StageInput } from "~/types";
import { makeStage } from "~/utils";

export const action = makeStage as unknown as <K extends string>(_kind: K, stage: StageInput) => Action<K>;
