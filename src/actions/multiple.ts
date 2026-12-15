import type { Internal, MultipleAction } from "~/types";

export const multiple = (): MultipleAction => ({ multiple: true }) as Internal<MultipleAction>;
