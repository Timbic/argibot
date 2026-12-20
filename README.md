# argibot

<p>
  <a href="https://www.npmjs.com/package/argibot"><img src="https://img.shields.io/npm/v/argibot.svg?logo=nodedotjs" alt="npm package"></a>
  <a href="https://github.com/Timbic/argibot"><img src="https://img.shields.io/badge/Github-gray.svg?logo=github" alt="github repo"></a>
  <a href="https://npmx.dev/package/argibot"><img src="https://img.shields.io/badge/npmx.dev-black?logo=npm" alt="view on npmx"></a>
</p>

## Installation

With NPM:

```bash
npm install argibot
```

With PNPM:

```bash
pnpm add argibot
```

## Usage

```ts
import * as a from "argibot";

// define a schema
const schema = a.schema({
	template: a.pipe(a.string(), a.multiple(), a.alias("t")),
	count: a.pipe(a.string(), a.number(), a.fallback("10")),
	help: a.pipe(a.boolean(), a.alias("h")),
});

// (optional) Infer the type
type Schema = a.InferOutput<typeof schema>;
// { template?: string[]; t?: string[]; count: string | number; help?: boolean; h?: boolean }

// parse the arguments
const args = a.parse<Schema>(schema, process.argv.slice(2));
```

## API

### schema(config)

Return: `Object`

Returns a schema object to be used inside [`parse()`](#parseconfig-args-unknown).

#### config

Type: `Object`

Flag definitions keyed by long flag name (without `--`). Every value must be a [`pipe()`](#piperoot-stages) spec. Plain option objects are
rejected at compile time.

### parse(config, args, unknown)

Return: `Object`

// help

#### config

Type: `Object` <br> Default: `{}`

A schema created with [`schema()`](#schemaconfig). If schema is undefined, short tokens are still normalized to long form (`-z=bar` behaves
as `--z=bar`, clusters split per character), but no alias canonicalization, coercion, or pre/post processing applies.

#### args

Type: `Array` <br> Default: `[]`

An array of arguments to parse. For CLI usage, send `process.argv.slice(2)`. See
[`process.argv`](https://nodejs.org/docs/latest/api/process.html#process_process_argv) for info.

#### unknown

Type: `Function`

Optional handler called with the parsed tokens and resolved options after parsing. [`guard()`](#guardonunknown) is the recommended way to
report unknown flags.

### pipe(root, ...stages)

Return: `Object`

Combines a flag type with stages into a single flag spec for [`schema()`](#schemaconfig).

#### root

Type: `Object`

The flag type defining the underlying value type: [`string()`](#string), [`boolean()`](#boolean), or a custom
[`flagType()`](#flagtypetype-stage).

#### ...stages

Type: `Array<Object>`

Transformation and action stages to apply in order. Each produced by a factory
([`transformation()`](#transformation_kind-stage)/[`action()`](#action_kind-stage) or a built-in like [`alias()`](#aliasshort)). Raw option
objects are not accepted here, wrap descriptors in a factory instead. Each stage kind may appear only once within its class. Violations are
compile-time errors.

### guard(onUnknown)

Return: `Function`

Creates an unknown-flag handler for [`parse()`](#parseconfig-args-unknown).

#### onUnknown

Type: `Function`

Called once for each parsed option that is not defined in the schema, by its parsed name (unknown shorts in long form, like `--z` for `-z`).

### scanExactFlag(args, name, short, rewrite)

Helper for writing custom preprocessors, so you don't have to scan tokens by hand. Calls `rewrite` for every exact `--name` (or `-short`)
token in `args`, stopping at the `--` terminator; attached `--name=value` tokens are not visited.

#### args

Type: `Array`

The argument list a preprocessor receives.

#### name

Type: `String`

The long flag name to look for (without `--`).

#### short

Type: `String`

The flag's single-character short alternative, if any (the `short` argument preprocessors receive).

#### rewrite

Type: `Function`

Called with `(args, index, next)` for each matching token — the argument list, the token's index, and the following token — and may mutate
the list in place, for example to replace the following token:

```ts
function upper() {
	return a.action("upper", {
		pre: (args, name, short) =>
			a.scanExactFlag(args, name, short, (input, index, next) => {
				if (typeof next === "string" && !next.startsWith("-")) {
					input[index + 1] = next.toUpperCase();
				}
			}),
	});
}
```

### flagType(type, stage)

Return: `Object`

Creates a custom flag type for use as the root of [`pipe()`](#piperoot-stages).

#### type

Type: `String`

The underlying `parseArgs` type, `"string"` or `"boolean"`.

#### stage

Type: `Function | Object`

Optional processing and option descriptor. Pass a post-processor directly, or a descriptor with `pre` processors (run before parsing, may
rewrite the argument list), `post` processors (run after parsing), and option fields such as `short`, `multiple`, and `default`.

### transformation(_kind, stage)

Return: `Object`

Creates a custom transformation stage for use in [`pipe()`](#piperoot-stages).

#### _kind

Type: `String`

Unique name identifying this stage within a [`pipe()`](#piperoot-stages) call. Each kind may appear only once among transformations in a
single `pipe()` call. Using the same kind name for an action is not a duplicate.

#### stage

Type: `Function | Object`

Optional processing and option descriptor. Pass a post-processor directly, or a descriptor with `pre` processors (run before parsing, may
rewrite the argument list), `post` processors (run after parsing), and option fields such as `short`, `multiple`, and `default`.

### action(_kind, stage)

Return: `Object`

Creates a custom action stage for use in [`pipe()`](#piperoot-stages).

#### _kind

Type: `String`

Unique name identifying this stage within a [`pipe()`](#piperoot-stages) call. Each kind may appear only once among actions in a single
`pipe()` call. Using the same kind name for a transformation is not a duplicate.

#### stage

Type: `Function | Object`

Optional processing and option descriptor. Pass a post-processor directly, or a descriptor with `pre` processors (run before parsing, may
rewrite the argument list), `post` processors (run after parsing), and option fields such as `short`, `multiple`, and `default`.

**TYPES:**

### boolean()

Return: `Object`

Defines a boolean flag for use as the root of [`pipe()`](#piperoot-stages). Accepts `--flag`, `--flag=<anything>`, and `--flag <anything>`:
the token following the flag is always consumed as its value unless it starts with `-`, coerced to `false` only when it is `false`
case-insensitively and to `true` otherwise. Also accepts the negated `--no-flag` form.

### string()

Return: `Object`

Defines a string-valued flag for use as the root of [`pipe()`](#piperoot-stages). Accepts `--flag <string>` or `--flag=<string>`.

Doesn't accept a following argument starting with `-` as the value: `--flag -42` leaves the flag empty (`{ flag: "" }`) and parses `-42` as
its own flags. Instead use `--flag=-42` to get `{ flag: "-42" }`.

**TRANSFORMATIONS:**

### number()

Return: `Object`

Converts numeric string values to numbers, for use inside [`pipe()`](#piperoot-stages). Non-numeric values are left unchanged, so the
inferred output type is `string | number`. Combined with [`multiple()`](#multiple), every collected value is converted.

**ACTIONS:**

### multiple()

Return: `Object`

Allows a flag to be repeated, collecting all values into an array, for use inside [`pipe()`](#piperoot-stages).

### fallback(value)

Return: `Object`

Supplies a default value used when the flag is absent, for use inside [`pipe()`](#piperoot-stages). A flag with a fallback is always present
in the inferred output.

#### value

Type: `String | Boolean | Array`

The default value. It must match the flag's type (an array when combined with [`multiple()`](#multiple)).

### alias(short)

Return: `Object`

Adds a single-character short alternative for a flag, for use inside [`pipe()`](#piperoot-stages). The parsed value is available under both
the flag name and the short key in the output.

Use each short only once per schema, and avoid shorts that collide with single-character flag names (`--x` gets `-x` by default). Such
collisions lead to undefined behavior: which flag receives `-x` input and which value the shared key holds depends on the actions and
transformations involved. Reusing the same short in separate schemas is fine.

#### short

Type: `String`

Exactly one character (`parseArgs` limitation).

## Advanced Usage

### Custom stages: actions, transformations, and flag types

The built-ins are not the whole story: [`transformation()`](#transformation_kind-stage), [`action()`](#action_kind-stage), and
[`flagType()`](#flagtypetype-stage) let you build your own stages with exactly the same shape. A stage is a post-processor function, or a
descriptor with `pre`/`post` processors and option fields (`short`, `multiple`, `default`):

```ts
import * as a from "argibot";

// a custom transformation: changes the data itself ("a,b" -> ["a", "b"])
function array() {
	return a.transformation("array", (argv, name) => {
		const value = argv[name];
		if (typeof value === "string") {
			argv[name] = value.split(",");
		}
	});
}

// a custom action
function tag() {
	return a.action("tag", (argv, name) => {
		argv.tagged = argv[name];
	});
}

const config = a.schema({
	foo: a.pipe(a.string(), array(), tag()),
});

a.parse(config, ["--foo", "a,b"]);
// { _: [], foo: ["a", "b"], tagged: ["a", "b"] }
```

The same pattern works for a custom flag type used as the root of [`pipe()`](#piperoot-stages):

```ts
// a custom `string` type
function shout() {
	return a.flagType("string", {
		post: (argv, name) => {
			const value = argv[name];
			if (typeof value === "string") argv[name] = value.toUpperCase();
		},
	});
}

const config = a.schema({
	foo: a.pipe(shout(), a.alias("f")),
});

a.parse(config, ["-f", "abc"]);
// { _: [], foo: "ABC", f: "ABC" }
```

### A custom unknown handler instead of `guard()`

[`guard()`](#guardonunknown) only reports each unknown flag by its parsed name. Passing your own `UnknownHandler` to
[`parse()`](#parseconfig-args-unknown) instead gives you every parsed token, options (with their name, raw form, and value), positionals,
the `--` terminator and the resolved options, so you can react however you like (here: fail fast):

```ts
import * as a from "argibot";

// a custom handler
function onUnknown(tokens, options): a.UnknownHandler {
	for (const token of tokens) {
		if (token.kind === "option" && !(token.name in options)) {
			throw new Error(`Unknown flag: ${token.rawName}`);
		}
	}
}

const config = a.schema({
	foo: a.pipe(a.string(), a.alias("f")),
});

a.parse(config, ["--foo", "bar", "--wat=1"], onUnknown); // throws Error: Unknown flag: --wat
```

### Hand-written and customized output types

By default you derive the result shape with `InferOutput<typeof config>`, but `parse<T>()` also accepts a type you write yourself. `_` (the
positionals) is always added as `string[]`:

```ts
const config = a.schema({
	foo: a.pipe(a.string()),
	n: a.pipe(a.string(), a.number()),
});

interface Args {
	foo: string;
	n: number;
}

const args = a.parse<Args>(config, ["--foo", "x", "--n", "42"]);
// args.foo: string, args.n: number, args._: string[]
```

This is only a type assertion. Nothing checks it against the schema or the actual input at runtime, so on missing input `argv.foo` will be
`undefined` despite the type.

You can also teach inference about a custom action by reusing a built-in kind, exactly as `alias()` does. Naming the action `"alias"` and
giving it a `short` makes `InferOutput` add the short key to the result type, no hand-written type needed:

```ts
function rename() {
	return a.action("alias", {
		short: "z",
		post: (argv, name, short) => {
			if (argv[name] !== undefined) argv[short!] = argv[name];
		},
	});
}

const config = a.schema({
	foo: a.pipe(a.string(), rename()),
});

type Out = a.InferOutput<typeof config>; // { foo?: string; z?: string }

a.parse<Out>(config, ["-z", "abc"]);
// { _: [], foo: "abc", z: "abc" }
```

The same idea applies to a custom transformation's payload type, by casting to `Transformation<K, V>` so that `InferOutput` uses `V` as the
flag's value type:

```ts
function date() {
	return a.transformation("date", (argv, name) => {
		argv[name] = new Date(argv[name] as string);
	}) as unknown as a.Transformation<"date", Date>;
}

const config = a.schema({
	when: a.pipe(a.string(), date()),
});

type Out = a.InferOutput<typeof config>; // { when?: Date }
```

## Known limitations

### By design:

- **Only `string` and `boolean` flag types**, as imposed by `parseArgs`. There is no native number, array, or object type (but there are
  transformations).
- **`--no-` negation only works for [`boolean()`](#boolean) flags.**
- **A [`boolean()`](#boolean) flag consumes the next non-dash token as its value** (coerced to `false` only when it is `false`
  case-insensitively), so `--verbose rest` does not leave `rest` as a positional.
- **Repeating a flag without [`multiple()`](#multiple) is last-wins**; earlier values are lost.
- **The `pipe()` rules are compile-time only.** Bypassing them from plain JavaScript leads to undefined behavior.
- **Values in `schema()` must be [`pipe()`](#piperoot-stages) specs.** Plain `{ type, short?, … }` objects are rejected at compile time (and
  remain undefined behavior from plain JavaScript). Likewise, calling `parse()` without a `schema()` (or with a hand-built partial config)
  skips alias canonicalization and pre/post processing — short tokens are only normalized to long form — and yields undefined behavior.
- **Short aliases are a single character** (`parseArgs` limitation). Colliding with a single-character flag name (which automatically acts
  as its own short) leads to undefined behavior.
- **No attached short values without `=`:** `-fbar` is parsed as a cluster of single-character flags, not as `-f` with value `"bar"` — use
  `-f=bar` or `-f bar`. Likewise, only the last character of a cluster may take a value (a separate token only when declared
  [`string()`](#string) or [`boolean()`](#boolean)). An unknown short carrying `=value` is normalized to long form, so `-z=bar` yields
  `{ z: "bar" }` even when `z` is not in the schema.
- **A [`string()`](#string) flag will not consume a following token starting with `-`** as its value (`--foo -42` yields `{ foo: "" }` and
  parses `-42` as its own flags); use `--foo=-42`. A missing value also yields `""` rather than `undefined` or an error.

### May change in future:

- **Node.js only.** Built on `node:util`'s `parseArgs` (build target `node22`); no browser support, and other runtimes are untested.
- **Flat flags only.** No nested/dotted objects (`--foo.bar` stays a literal `"foo.bar"` key), no subcommands, and no named/typed
  positionals — all positionals land undifferentiated under `_`. `_` is reserved for positionals and cannot be used as a flag name.
- **Each short may be used by only one flag per schema** (I already have an idea on how to solve this).

## Comparison

#### mri

- Flags are declared with their type up front ([`string()`](#string)/[`boolean()`](#boolean) instead of `opts.string`/`opts.boolean`), with
  no automatic number casting (instead: [`number()`](#number)) and last-wins repeats (instead: [`multiple()`](#multiple))
- Missing: multi-character/multiple aliases (instead: [`alias()`](#aliasshort)), type-driven defaults (instead:
  [`fallback()`](#fallbackvalue))
- Short clusters: each character is its own flag, and only a last character takes a value (a separate token only when declared
  [`string()`](#string) or [`boolean()`](#boolean); an attached `=value` always attaches, unlike `mri`)
- `options.unknown` is replaced by [`guard()`](#guardonunknown), except parsing continues instead of terminating
- Added: inferred output types and custom stages
  ([`transformation()`](#transformation_kind-stage)/[`action()`](#action_kind-stage)/[`flagType()`](#flagtypetype-stage))

#### minimist

- Flags must be declared with their type, numbers are not cast automatically (instead: [`number()`](#number)), and repeats are last-wins
  (instead: [`multiple()`](#multiple))
- Missing: `opts.stopEarly`, `opts['--']`, dot-notation nesting, and slash-breaks
- Short clusters: only a last character takes a value (a separate token only when declared [`string()`](#string) or [`boolean()`](#boolean);
  an attached `=value` always attaches), and no slash-breaks (`-I/foo/bar` splits into flags instead of `I: '/foo/bar'`)
- `opts.unknown` is replaced by [`guard()`](#guardonunknown), except unknown flags cannot be excluded from the output

#### yargs-parser

- Missing: `opts.config`/`configObjects`, `opts.configuration`, `opts.count`, `opts.envPrefix`, `opts.narg`, camel-case expansion,
  dot-notation nesting, and string input
- Replacements where available: `opts.array` → [`multiple()`](#multiple), `opts.coerce`/`opts.normalize` → a custom
  [`transformation()`](#transformation_kind-stage), `opts.number` → [`string()`](#string) + [`number()`](#number), `opts.default` →
  [`fallback()`](#fallbackvalue)
- Missing `parser.detailed()` (a custom [`UnknownHandler`](#parseconfig-args-unknown) is only a partial replacement)
- Short clusters are always split per character (no `short-option-groups` toggle), only a last character takes a value (a separate token
  only when declared [`string()`](#string) or [`boolean()`](#boolean); an attached `=value` always attaches), and no slash-breaks
  (`-I/foo/bar`)
- Added: [`guard()`](#guardonunknown) unknown-flag reporting, which `yargs-parser` does not have

## Benchmarks

> Running Node.js v24.22.1

```
Load Times:
  argibot       5.137ms
  commander     17.870ms
  minimist      4.443ms
  mri           4.325ms
  nopt          10.077ms
  yargs-parser  12.968ms

Benchmark:
  argibot       x    469,088 ops/sec ±0.02% (458,628 runs sampled)
  commander     x    354,327 ops/sec ±0.03% (346,318 runs sampled)
  minimist      x    494,830 ops/sec ±0.02% (485,038 runs sampled)
  mri           x  2,158,602 ops/sec ±0.02% (2,098,704 runs sampled)
  nopt          x    246,869 ops/sec ±0.04% (239,618 runs sampled)
  yargs-parser  x     50,927 ops/sec ±0.06% (50,273 runs sampled)
```

As you can see, argibot sits in the middle ground. I could have made it faster to perform better in the benchmarks, but that would have
required sacrificing either bundle size or flexibility.

## License

Released under the [MIT License](./LICENSE).
