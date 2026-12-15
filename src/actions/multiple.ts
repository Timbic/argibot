import type { MultipleAction } from "~/types";

export const multiple = (): MultipleAction => ({ multiple: true }) as unknown as MultipleAction;
