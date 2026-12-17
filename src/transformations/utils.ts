import type { StageDescriptor, StageInput, WithKind } from "~/types";
import { makeStage } from "~/utils";

/**
 * A transformation stage with the given kind.
 *
 * `K` identifies the stage within `pipe()` (each kind may appear only
 * once), and `V` carries the stage's payload type for inference.
 */
export type Transformation<K extends string = string, V = true> = WithKind<"transformation", K, V>;

/**
 * Creates a custom transformation stage for `pipe()`.
 *
 * Transformations run after parsing and before actions. Pass a
 * post-processor directly, or a descriptor with `pre` processors (run
 * before parsing, may rewrite the argument list), `post` processors, and
 * option fields such as `short`, `multiple`, and `default`.
 *
 * @param kind - Unique name identifying this stage within a `pipe()` call.
 * @param stage - A post-processor, or a `{ pre?, post? }` descriptor.
 * @returns A transformation stage carrying the given kind.
 *
 * @example
 * ```ts
 * const upper = () =>
 * 	transformation("upper", (argv, name) => {
 * 		const value = argv[name];
 * 		if (typeof value === "string") argv[name] = value.toUpperCase();
 * 	});
 * ```
 */
export const transformation = makeStage as unknown as <K extends string, const D extends StageInput = StageInput>(
	_kind: K,
	stage: D,
) => Transformation<K> & (D extends StageDescriptor ? D : object);
