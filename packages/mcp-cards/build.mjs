// Builds dist/cards.html: one self-contained page (script and styles inline,
// no network) that MCP Apps hosts draw for Saroh's tool results (DEC-308).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
mkdirSync(dist, { recursive: true });

const js = await build({
    entryPoints: [join(here, "src/main.tsx")],
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
    target: "es2020",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "warning",
});

const require = createRequire(import.meta.url);
const tailwind = join(
    dirname(require.resolve("tailwindcss/package.json")),
    "lib/cli.js",
);
const cssOut = join(dist, "cards.css");
execFileSync(
    process.execPath,
    [
        tailwind,
        "-c",
        join(here, "tailwind.config.cjs"),
        "-i",
        join(here, "src/cards.css"),
        "-o",
        cssOut,
        "--minify",
    ],
    { cwd: here, stdio: ["ignore", "ignore", "inherit"] },
);

// `</` can't end the inline script or style early.
const inline = (text) => text.replace(/<\/(script|style)/gi, "<\\/$1");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Saroh</title>
<style>${inline(readFileSync(cssOut, "utf8"))}</style>
</head>
<body>
<div id="root"></div>
<script>${inline(js.outputFiles[0].text)}</script>
</body>
</html>
`;
writeFileSync(join(dist, "cards.html"), html);
console.log(`cards.html ${Math.round(html.length / 1024)} KB`);
