import { defineConfig } from "tsdown";

export default defineConfig({
	entry: ["src/mri.ts", "src/argi.ts"],
	target: "node22",
	minify: true,
	fixedExtension: false,
	deps: { onlyBundle: false },
	inputOptions: { resolve: { mainFields: ["module", "main"] } },
});
