import type { Internal, MultipleAction } from "~/types";

export const multiple = (): MultipleAction => ({ apply: (spec) => void (spec.multiple = true) }) as Internal<MultipleAction>;
