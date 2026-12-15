import { Bench } from "tinybench";

console.log("Load Times:");

console.time("argi");
const argi = await import("../dist/index.js");
console.timeEnd("argi");

console.time("commander");
const { Command } = await import("commander");
console.timeEnd("commander");

console.time("minimist");
const minimist = (await import("minimist")).default;
console.timeEnd("minimist");

console.time("mri");
const mri = (await import("mri")).default;
console.timeEnd("mri");

console.time("nopt");
const nopt = (await import("nopt")).default;
console.timeEnd("nopt");

console.time("yargs-parser");
const yargsParser = (await import("yargs-parser")).default;
console.timeEnd("yargs-parser");

const argiSchema = argi.schema({
	bool: argi.pipe(argi.boolean(), argi.alias("b")),
	meep: argi.pipe(argi.boolean()),
	multi: argi.pipe(argi.string()),
});

const commander = new Command();
commander.exitOverride();
commander.option("-b, --bool").option("--meep").option("--no-meep").option("--multi <value>");

console.log("\nBenchmark:");
const bench = new Bench();
const args = ["-b", "--bool", "--no-meep", "--multi=baz"];

bench
	.add("argi         ", () => argi.parse(argiSchema, args))
	.add("commander    ", () => {
		commander.parse(args, { from: "user" });
		return commander.opts();
	})
	.add("minimist     ", () => minimist(args))
	.add("mri          ", () => mri(args))
	.add("nopt         ", () => nopt({ bool: Boolean, meep: Boolean, multi: String }, { b: "--bool" }, args, 0))
	.add("yargs-parser ", () => yargsParser(args));

await bench.run();
console.table(bench.table());
