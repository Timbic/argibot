import { mapFlag } from "~/utils";
import { transformation, type Transformation } from "./utils";

const coerceNumber = (value: unknown): unknown => (typeof value === "string" && +value * 0 === 0 ? +value : value);

/**
 * Converts numeric string values to numbers.
 *
 * Non-numeric values are left unchanged, so the inferred output type is
 * `string | number`. Combined with `multiple()`, every collected value is
 * converted.
 *
 * @returns A transformation stage for use inside `pipe()`.
 */
export const number = (): Transformation<"number"> => transformation("number", mapFlag(coerceNumber));
