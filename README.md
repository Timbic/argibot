# argibot

<p>
  <a href="https://www.npmjs.com/package/argibot"><img src="https://img.shields.io/npm/v/argibot.svg?logo=nodedotjs" alt="npm package"></a>
  <a href="https://github.com/Timbic/argibot"><img src="https://img.shields.io/badge/Github-gray.svg?logo=github" alt="github repo"></a>
  <a href="https://npmx.dev/package/argibot"><img src="https://img.shields.io/badge/npmx.dev-black?logo=npm" alt="view on npmx"></a>
</p>

**`argibot`** is a TypeScript schema-based CLI parser, built on three pillars: **Speed**, **Size**, and **Flexibility**. It provides an API
and mental model similar to [**Valibot**](https://www.npmjs.com/package/valibot), and is structured around Node's built-in `parseArgs`
utility. This package is ESM-only and can be easily tree-shaken (minimal usage size is around 1.8 kB, or 1 kB if using it schemaless).

> Note: it is advised to not use **argibot** without **TypeScript**.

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

## Key concepts

The main power of **argibot** is its `schema()` function: it allows you to declare every flag of your CLI in a single object and get a fully
typed result out of [`parse()`](#parseconfig-args-unknown), with no manual `argv` plumbing. Each value in the schema is built with
[`pipe()`](#piperoot-stages), which composes one flag as a pipeline in a fixed order:

_**type**_ -> _**transformations**_ -> _**actions**_

- **type** - a root flag type defining the underlying value type ([`string()`](#string), [`boolean()`](#boolean), or a custom
  [`flagType()`](#flagtypetype-stage)).
- **transformations** - they change the data itself (for example [`number()`](#number) converts a numeric string to a number).
- **actions** - they shape how the data is presented or derive additional values (for example [`alias()`](#aliasshort),
  [`multiple()`](#multiple), [`fallback()`](#fallbackvalue)).

The order above is enforced by TypeScript. Stages are produced by factories
([`transformation()`](#transformation_kind-stage)/[`action()`](#action_kind-stage) or a built-in). A factory stage can be a bare
post-processor, or a descriptor carrying `pre` processors (run before parsing, may rewrite the argument list), `post` processors, and option
fields, so custom stages hook into every phase of parsing, not just the result. That is what gives you full control over custom flags
without leaving the pipeline: build your own types, transformations and actions, and the schema treats them exactly like the built-ins.
`InferOutput<typeof schema>` then derives the parsed shape for you.

## API

### schema(config)

Return: `Object`

Returns a schema object to be used inside [`parse()`](#parseconfig-args-unknown).

#### config

Type: `Object`

Flag definitions keyed by long flag name (without `--`). Every value must be a [`pipe()`](#piperoot-stages) spec. Plain option objects are
rejected by TypeScript.

### parse(config, args, unknown)

Return: `Object`

Parses `args` against the schema and returns the parsed values, with positional arguments under `_`. The input array is not mutated. In
order, it:

1. Captures everything after the first `--` terminator verbatim (appended to `_` in step 5). It then protects declared flag tokens in one
   pass: single-char `-c=value` tokens are split at `=` for a declared short (rewritten to `--c=value` for unknown ones), a declared
   `string` flag with no following value gets `--name=`, and a declared `boolean` flag's following non-dash token is attached as
   `--name=value`. Clusters are passed to `parseArgs` as-is.
2. Runs each flag's `pre` processors in schema order. Each receives the argument list being built, the flag name, and its short (if any),
   and may mutate the list or return a replacement.
3. Tokenizes with `node:util`'s `parseArgs` using the schema's options. Unknown flags are kept in the output.
4. If an `unknown` handler was passed, calls it with the parsed tokens and the resolved options, before post-processing.
5. Adds the positionals under `_` and runs each flag's `post` processors in schema order (transformations, then actions, as built by
   [`pipe()`](#piperoot-stages)).

#### config

Type: `Object` <br> Default: `{}`

A schema created with [`schema()`](#schemaconfig); hand-made partial configs are not accepted. If schema is undefined, tokens go straight to
`parseArgs` with no options: that means no alias canonicalization, coercion, or pre/post processing applies.

#### args

Type: `Array` <br> Default: `[]`

An array of arguments to parse. For CLI usage, send `process.argv.slice(2)`. See
[`process.argv`](https://nodejs.org/docs/latest/api/process.html#process_process_argv) for info.

#### unknown

Type: `Function`

Optional handler called with the parsed tokens and resolved options after parsing, before post-processing. [`guard()`](#guardonunknown) is
the recommended way to report unknown flags.

### pipe(root, ...stages)

Combines a flag type with stages into a single flag spec for [`schema()`](#schemaconfig).

#### root

The flag type defining the underlying value type: [`string()`](#string), [`boolean()`](#boolean), or a custom
[`flagType()`](#flagtypetype-stage).

#### ...stages

Transformation and action stages to apply in order. Each produced by a factory
([`transformation()`](#transformation_kind-stage)/[`action()`](#action_kind-stage) or a built-in like [`alias()`](#aliasshort)). Raw option
objects are not accepted here, wrap descriptors in a factory instead. Each stage kind may appear only once within its class. Violations are
TypeScript errors.

### guard(onUnknown)

Return: `Function`

Creates an unknown-flag handler for [`parse()`](#parseconfig-args-unknown).

#### onUnknown

Type: `Function`

Called once for each parsed option that is not defined in the schema, by its parsed name (unknown shorts in long form, like `--z` for `-z`).

### flagType(type, stage)

Return: `Object`

Creates a custom flag type for use as the root of [`pipe()`](#piperoot-stages).

#### type

Type: `String`

The underlying `parseArgs` type, `"string"` or `"boolean"`.

#### stage

Type: `Function | Object`

Optional processing and option descriptor: pass a descriptor, or a post-processor directly.

### transformation(_kind, stage)

Return: `Object`

Creates a custom transformation stage for use in [`pipe()`](#piperoot-stages).

#### _kind

Type: `String`

Unique name identifying this stage within a [`pipe()`](#piperoot-stages) call. Each kind may appear only once among transformations in a
single `pipe()` call. Using the same kind name for an action is not a duplicate.

#### stage

Type: `Function | Object`

Optional processing and option descriptor: pass a descriptor, or a post-processor directly.

### action(_kind, stage)

Return: `Object`

Creates a custom action stage for use in [`pipe()`](#piperoot-stages).

#### _kind

Type: `String`

Unique name identifying this stage within a [`pipe()`](#piperoot-stages) call. Each kind may appear only once among actions in a single
`pipe()` call. Using the same kind name for a transformation is not a duplicate.

#### stage

Type: `Function | Object`

Optional processing and option descriptor: pass a descriptor, or a post-processor directly.

**-------TYPES-------**

### boolean()

Defines a boolean flag for use as the root of [`pipe()`](#piperoot-stages). Accepts `--flag`, `--flag=<value>`, and `--flag <value>`: the
token following the flag is always consumed as its value unless it starts with `-`, coerced to `false` only when it is `false`
case-insensitively and to `true` otherwise. Also accepts the negated `--no-flag` form.

### string()

Defines a string-valued flag for use as the root of [`pipe()`](#piperoot-stages). Accepts `--flag <value>` or `--flag=<value>`.

Doesn't accept a following argument starting with `-` as the value: `--flag -42` leaves the flag empty (`{ flag: "" }`) and parses `-42` as
its own flags. Instead use `--flag=-42` to get `{ flag: "-42" }`.

### linkedString(target)

Defines a string-valued flag linked to another flag in the same schema for use as the root of [`pipe()`](#piperoot-stages). Declare the
linked flag after its target so the copy sees transformed values. `InferOutput` types the linked flag after its target. The target must be
present in the schema with the same type (enforced by TypeScript). For more info see [Advanced usage](#linked-flags).

#### target

Type: `String`

Name of the other flag in the same schema to link to (its long name, without `--`).

### linkedBoolean(target)

Boolean counterpart of [`linkedString()`](#linkedstringtarget). For more info see [Advanced usage](#linked-flags).

#### target

Type: `String`

Name of the other flag in the same schema to link to (its long name, without `--`).

**--------TRANSFORMATIONS--------**

### number()

Converts numeric string values to numbers, for use inside [`pipe()`](#piperoot-stages). Non-numeric values are left unchanged, so the
inferred output type is `string | number`. Combined with [`multiple()`](#multiple), every collected value is converted.

**---------ACTIONS---------**

### multiple()

Allows a flag to be repeated, collecting all values into an array, for use inside [`pipe()`](#piperoot-stages).

### fallback(value)

Supplies a default value used when the flag is absent, for use inside [`pipe()`](#piperoot-stages). A flag with a fallback is always present
in the inferred output.

#### value

Type: `String | Boolean | Array`

The default value. It must match the flag's type (an array when combined with [`multiple()`](#multiple)).

### alias(short)

Adds a single-character short alternative for a flag, for use inside [`pipe()`](#piperoot-stages). The parsed value is available under both
the flag name and the short key in the output.

Use each short only once per schema, and avoid shorts that collide with single-character flag names (`--x` gets `-x` by default). Such
collisions lead to undefined behavior. Reusing the same short in separate schemas is fine.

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

// a custom transformation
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
      if (typeof value === "string") {
        argv[name] = value.toUpperCase();
      }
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
[`parse()`](#parseconfig-args-unknown) instead gives you every token parsed from before any `--` terminator (options, with their name, raw
form, and value, plus positionals) and the resolved options, so you can react however you like:

```ts
import * as a from "argibot";

// a custom handler
const onUnknown: a.UnknownHandler = (tokens, options) => {
  for (const token of tokens) {
    if (token.kind === "option" && !(token.name in options)) {
      throw new Error(`Unknown flag: ${token.rawName}`);
    }
  }
};

const config = a.schema({
  foo: a.pipe(a.string(), a.alias("f")),
});

a.parse(config, ["--foo", "bar", "--wat=1"], onUnknown); // throws Error: Unknown flag: --wat
```

### Linked flags

> Note: this feature is still experimental, some behavior may change in the future.

**argibot** provides two type functions: linkedString() and linkedBoolean(), which can be used to make some crazy things!!! The most common
use case is giving one flag several names: `parseArgs` allows only one short alias per flag, but any number of linked flags can point at the
same root key:

```ts
const config = a.schema({
  foo: a.pipe(a.string(), a.alias("f")),
  baz: a.pipe(a.linkedString("foo")),
  qux: a.pipe(a.linkedString("foo")),
});

a.parse(config, ["--qux", "v"]); // { foo: "v", f: "v", baz: "v", qux: "v", _: [] }
a.parse(config, ["-f", "v"]); // same result
```

Linking directly to the root key always works, however many links point at it. Linking to another _link_ (`qux` -> `baz` -> `foo`) is not
guaranteed: propagation depends on declaration order, so always link to the root key instead of chaining links.

Declaration order decides what the copy sees, because post-processors run in schema order. Declaring the linked flag **after** its target
copies the transformed value, so both keys stay in sync. Declaring it **before** copies _before_ the target's transformations run, so the
linked key intentionally keeps the raw value while the target is transformed:

```ts
const config = a.schema({
  copies: a.pipe(a.linkedString("count")),
  count: a.pipe(a.string(), a.number()),
});

a.parse(config, ["--count", "42"]); // { count: 42, copies: "42" }
```

Transformations can also be declared on the linked flag itself, and then apply only to the linked key, after the copy:

```ts
const config = a.schema({
  count: a.pipe(a.string()),
  copies: a.pipe(a.linkedString("count"), a.number()),
});

a.parse(config, ["--count", "42"]); // { count: "42", copies: 42 }
a.parse(config, ["--copies", "42"]); // same result
```

The target must be present in the schema with the same underlying type as the link (`linkedString` <-> `string`, `linkedBoolean` <->
`boolean`). Both violations are TypeScript errors:

```ts
a.schema({ muted: a.pipe(a.linkedBoolean("username")) }); // TypeScript error: target "username" is missing or is not boolean
```

From plain JavaScript (no type checking) a missing target is not fatal: the rewrite lands on an unknown flag and the linked key mirrors
whatever `parseArgs` makes of it.

`InferOutput` types a linked flag after its target: value type and requiredness follow the target spec, recursively through chains of links
regardless of declaration order. Note the caveat above: when a link is declared before its target, the runtime value is the
pre-transformation copy, while the inferred type still describes the target's transformed value, so:

```ts
const config = a.schema({
  copies: a.pipe(a.linkedString("count")),
  count: a.pipe(a.string(), a.number()),
});

type Out = a.InferOutput<typeof config>; // {copies?: string | number; count?: string | number}
```

However `copies` cannot be a number type.

### Hand-written and customized output types

By default you derive the result shape with `InferOutput`, but `parse()` also accepts a type you write yourself. `_` (the positionals) is
always added as `string[]`:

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
      if (argv[name] !== undefined) {
        argv[short!] = argv[name];
      }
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

- **Only `string` and `boolean` flag types**, as imposed by `parseArgs`.
- **The `pipe()` rules are TypeScript-only.** Bypassing them from plain JavaScript leads to undefined behavior.
- **Values in `schema()` must be [`pipe()`](#piperoot-stages) specs.** Plain `{ type, short?, … }` objects are rejected by TypeScript (and
  remain undefined behavior from plain JavaScript).
- **Short aliases are a single character** (`parseArgs` limitation). Colliding with a single-character flag name (which automatically acts
  as its own short) leads to undefined behavior.
- **Short clusters are handled by `parseArgs` natively:** boolean/unknown clusters split per character, but string flags in clusters follow
  `parseArgs` rules (greedy rest-of-token: `-fbar` yields `foo: "bar"`), and boolean values after a cluster are not coerced (`-vf false`
  leaves `false` positional). A single short `-f=bar` is split at `=` and works, except dash-prefixed values (`-f=-x` loses `-x` to flag
  parsing). Use long forms (`--foo=bar`, `--foo bar`, `--flag=false`) for values.

### May change in future:

- **Node.js only.** Built on `node:util`'s `parseArgs` (build target `node22`). No browser support.
- **Flat flags only.** No nested/dotted objects (`--foo.bar` stays a literal `"foo.bar"` key), no subcommands, and no named/typed
  positionals. All positionals land undifferentiated under `_`.

## Comparison

#### mri

- No automatic number casting (use [`number()`](#number) instead)
- No automatic multiple flags (use [`multiple()`](#multiple) instead)
- Aliases can only be one character long (`parseArgs` limitation)
- Short clusters: split per character by `parseArgs` like `mri`, but a following token is only taken by a declared `string` last character
  (`mri` gives it to the last character regardless)
- Added linked flags

#### minimist

- No automatic number casting (use [`number()`](#number) instead)
- No automatic multiple flags (use [`multiple()`](#multiple) instead)
- Missing: `opts.stopEarly`, `opts['--']`, dot-notation nesting, and slash-breaks
- Short clusters: split per character by `parseArgs`. A following token is only taken by a declared `string` last character (`minimist`
  gives it to the last character regardless), and no slash-breaks (`-I/foo/bar` splits into flags instead of `I: '/foo/bar'`)
- Unknown flags cannot be excluded from the output
- Added linked flags

#### yargs-parser

- Missing: `opts.config`/`configObjects`, `opts.configuration`, `opts.array` (kinda replacement: [`multiple()`](#multiple)),
  `opts.coerce`/`opts.normalize`, `opts.count`, `opts.envPrefix`, `opts.narg`, camel-case expansion, dot-notation nesting, and string input
- Missing `parser.detailed()` (a custom [`UnknownHandler`](#parseconfig-args-unknown) is only a partial replacement)
- Short clusters are split per character by `parseArgs` (no `short-option-groups` toggle). A following token is only taken by a declared
  `string` last character (`yargs-parser` gives it to the last character regardless), and no slash-breaks (`-I/foo/bar`)
- Added unknown-flag reporting
- Added linked flags

## Benchmarks

> Running Node.js v24.22.1

```
Load Times:
  minimist      4.33ms
  mri           4.35ms
  argibot       5.13ms
  nopt          10.12ms
  yargs-parser  14.48ms
  commander     17.96ms

Benchmark:
  mri           x  2,240,574 ops/sec ±0.02% (2,173,379 runs sampled)
  minimist      x    531,055 ops/sec ±0.02% (522,765 runs sampled)
  argibot       x    501,824 ops/sec ±0.02% (491,581 runs sampled)
  commander     x    368,453 ops/sec ±0.02% (363,378 runs sampled)
  nopt          x    246,307 ops/sec ±0.03% (242,760 runs sampled)
  yargs-parser  x     50,789 ops/sec ±0.05% (50,282 runs sampled)
```

As you can see, argibot sits in the middle ground. I could have made it faster to perform better in the benchmarks, but that would have
required sacrificing either bundle size or flexibility.

## License

Released under the [MIT License](./LICENSE).
