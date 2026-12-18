# argibot

<p>
  <a href="https://www.npmjs.com/package/argibot"><img src="https://img.shields.io/npm/v/argibot.svg?logo=nodedotjs" alt="npm package"></a>
  <a href="https://github.com/Timbic/argibot"><img src="https://img.shields.io/badge/Github-gray.svg?logo=github" alt="github repo"></a>
  <a href="https://npmx.dev/package/argibot"><img src="https://img.shields.io/badge/npmx.dev-black?logo=npm" alt="view on npmx"></a>
</p>

## Installation

with NPM:

```bash
npm install argibot
```

with PNPM:

```bash
pnpm add argibot
```

## Usage

```ts
import * as a from "argibot"

// define a schema
const schema = a.schema({
    template: a.pipe(a.string(), a.multiple(), a.alias("t"))
    count: a.pipe(a.string(), a.number(), a.fallback("10"))
    help: a.pipe(a.boolean(), a.alias("h"))
})

// (optional) Infer the type
type Schema = InferOutput<typeof schema>;
// { template?: string[]; count: string | number; help?: boolean; _: string[] }

// parse the arguments
const args = parse<Schema>(schema, process.argv.slice(2));
```

## API

### schema(config)

Return: `Object`

Return a schema object to be used inside [`parse()`](#parse)

#### config

Type: `Object`

Flag definitions keyed by long flag name (without `--`).

### parse(config, args, unknown)

Return: `Object`

#### config

Type: `Object` <br> Default: `{}`

A schema created with [`schema()`](#schema)

#### args

Type: `Array` <br> Default: `[]`

An array of arguments to parse. For CLI usage, send `process.argv.slice(2)`. See
[`process.argv`](https://nodejs.org/docs/latest/api/process.html#process_process_argv) for info.

#### unknown

Type: `Function`

Optional handler called with the parsed tokens and resolved options after parsing. [`guard()`](#guard) is the recommended way to report
unknown flags

### pipe(root, ...stages)

Return: `Object`

Combines a flag type with stages into a single flag spec for [`schema()`](#schema)

#### root

// help

#### ...stages

// help

### guard(onUnknown)

Return: `Function`

Creates an unknown-flag handler for [`parse()`](#parse)

#### onUnknown

Type: `Function`

// help

### flagType(type, stage)

Return: `Object`

Creates a custom flag type for use as the root of [`pipe()`](#pipe)

#### type

Type: `String`

The underlying `parseArgs` type, `"string"` or `"boolean"`

#### stage

// help

### transformation(_kind, stage)

// help

#### _kind

// help

#### stage

// help

### action(_kind, stage)

// help

#### _kind

// help

#### stage

// help

**TYPES:**

### boolean()

## Advanced Usage

## Known limitations

## Comparison

## Benchmarks

## License

Released under the [MIT License](./LICENSE).
