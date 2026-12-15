import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    deps: { resolveDepSubpath: true },
    dts: {
      generator: "tsrs",
    },
    exports: true,
  },
  lint: {},
  fmt: {},
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
