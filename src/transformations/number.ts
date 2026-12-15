import type { Internal, NumberTransformation } from "~/types";
import { mapFlag } from "~/utils";

const coerceNumber = (value: unknown): unknown => (typeof value === "string" && +value * 0 === 0 ? +value : value);

export const number = (): NumberTransformation =>
	({
		apply: (spec) => {
			(spec.post ??= []).push(mapFlag(coerceNumber));
		},
	}) as Internal<NumberTransformation>;
