import withTimbic from "@timbic/core-utils/prettier";

export default withTimbic({ overrides: [{ files: "README.md", options: { useTabs: false, tabWidth: 2 } }] }, { oxc: true, yaml: true });
