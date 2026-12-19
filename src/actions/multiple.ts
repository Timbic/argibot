import { action, type Action } from "./utils";

/**
 * Allows a flag to be repeated, collecting all values into an array.
 *
 * @returns An action stage for use inside `pipe()`.
 */
export const multiple = (): Action<"multiple"> => action("multiple", { multiple: true });
