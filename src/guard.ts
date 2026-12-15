import type { UnknownHandler } from "./types";
import { obj } from "./utils";

export const guard =
	(onUnknown: (flag: string) => void): UnknownHandler =>
	(tokens, options) => {
		for (const token of tokens) {
			if (token.kind === "option" && !obj.hasOwn(options, token.name)) onUnknown(token.rawName);
		}
	};
