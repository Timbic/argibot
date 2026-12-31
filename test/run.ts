import { browserParse } from "~/browser.ts";
import { parse } from "~/index.ts";

export const methods = ["parse", "browserParse"] as const;
type Method = (typeof methods)[number];

type Parse = typeof parse;

export function run(method: Method): Parse {
	return function (config, args, unknown) {
		return method === "browserParse" ? browserParse(config, args, unknown) : parse(config, args, unknown);
	};
}
