import type { FlagAction, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

export type Action<K extends string = string, V = true> = FlagAction & WithKind<K, V>;

export const action = makeStage as unknown as <K extends string>(_kind: K, stage: StageInput) => Action<K>;
