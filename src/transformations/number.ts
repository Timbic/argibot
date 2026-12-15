import { mapFlag } from "~/utils";
import { transformation } from "./utils";

const coerceNumber = (value: unknown): unknown => (typeof value === "string" && +value * 0 === 0 ? +value : value);

export const number = () => transformation("number", mapFlag(coerceNumber));
