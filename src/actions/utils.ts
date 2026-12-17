import type { StageDescriptor, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

/**
 * An action stage with the given kind.
 *
 * `K` identifies the stage within `pipe()` (each kind may appear only
 * once), and `V` carries the stage's payload type for inference.
 */
export type Action<K extends string = string, V = true> = WithKind<"action", K, V>;

/**
 * Creates a custom action stage for `pipe()`.
 *
 * Actions run after parsing and after all transformations, and typically
 * derive additional values from the parsed flag (for example, copying it
 * under another key). Pass a post-processor directly, or a descriptor
 * with `pre` processors (run before parsing, may rewrite the argument
 * list), `post` processors, and option fields such as `short`,
 * `multiple`, and `default`.
 *
 * @param kind - Unique name identifying this stage within a `pipe()` call.
 * @param stage - A post-processor, or a `{ pre?, post? }` descriptor.
 * @returns An action stage carrying the given kind.
 *
 * @example
 * ```ts
 * const tag = () =>
 * 	action("tag", (argv, name) => {
 * 		argv.tagged = argv[name];
 * 	});
 * ```
 */
export const action = makeStage as unknown as <K extends string, const D extends StageInput = StageInput>(
	_kind: K,
	stage: D,
) => Action<K> & (D extends StageDescriptor ? D : object);
