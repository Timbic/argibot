import type { ParseArgsOptionsConfig } from "node:util";
import type { GuardToken, UnknownGuard } from "./types";
import { obj } from "./utils";

export const guard = (onUnknown: (flag: string) => void): UnknownGuard =>
	((tokens: readonly GuardToken[], options: ParseArgsOptionsConfig): void => {
		for (const token of tokens) {
			if (token.kind === "option" && token.name !== undefined && !obj.hasOwn(options, token.name)) onUnknown(token.rawName!);
		}
	}) as unknown as UnknownGuard;
