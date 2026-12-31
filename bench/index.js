import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Bench } from "tinybench";

// Cold-start matters for CLI parsers (imported once per process), and must be
// measured in a fresh subprocess: in-process first imports conflate OS cache
// state, loader warmup from earlier imports, and package resolution.
console.log("Cold-start load times (fresh process, median of 5):");
const coldSpecs = {
	"argi": "../dist/index.js",
	"commander": "commander",
	"minimist": "minimist",
	"mri": "mri",
	"nopt": "nopt",
	"yargs-parser": "yargs-parser",
};
for (const [name, spec] of Object.entries(coldSpecs)) {
	const times = [];
	for (let round = 0; round < 5; round++) {
		const { stdout } = spawnSync(
			process.execPath,
			[
				"--input-type=module",
				"-e",
				`const t = performance.now(); await import(${JSON.stringify(spec)}); console.log(performance.now() - t);`,
			],
			{ cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8" },
		);
		times.push(Number.parseFloat(stdout));
	}
	times.sort((a, b) => a - b);
	console.log(`${name}: ${times[2].toFixed(2)}ms (min ${times[0].toFixed(2)}ms)`);
}

const argi = await import("../dist/index.js");
const { Command } = await import("commander");
const minimist = (await import("minimist")).default;
const mri = (await import("mri")).default;
const nopt = (await import("nopt")).default;
const yargsParser = (await import("yargs-parser")).default;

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
	.add("argibot (parse)        ", () => argi.parse(argiSchema, args))
	.add("argibot (browserParse) ", () => argi.browserParse(argiSchema, args))
	.add("commander              ", () => {
		commander.parse(args, { from: "user" });
		return commander.opts();
	})
	.add("minimist               ", () => minimist(args))
	.add("mri                    ", () => mri(args))
	.add("nopt                   ", () => nopt({ bool: Boolean, meep: Boolean, multi: String }, { b: "--bool" }, args, 0))
	.add("yargs-parser           ", () => yargsParser(args));

await bench.run();
console.table(bench.table());
