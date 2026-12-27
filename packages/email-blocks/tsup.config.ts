import { defineConfig } from "tsup";

export default defineConfig((options) => ({
    // Clean only on a one-off build: a watcher that wipes dist leaves consumers
    // resolving the package to nothing (see @saroh/block-contract).
    clean: !options.watch,
    dts: true,
    entry: ["src/index.ts"],
    format: ["cjs", "esm"],
    minify: process.env.NODE_ENV === "production",
    sourcemap: true,
}));
