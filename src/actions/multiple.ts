import { action } from "./utils";

/**
 * Allows a flag to be repeated, collecting all values into an array.
 *
 * @returns An action stage for use inside `pipe()`.
 */
export const multiple = () => action("multiple", { multiple: true });
