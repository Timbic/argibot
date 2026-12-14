import { defineConfig } from "tsdown";

export default defineConfig({
	entry: ["src/index.ts", "src/mri.ts", "src/node.ts", "src/argi.ts"],
	target: "node22",
	minify: true,
	fixedExtension: false,
	deps: { onlyBundle: false },
	inputOptions: { resolve: { mainFields: ["module", "main"] } },
});
