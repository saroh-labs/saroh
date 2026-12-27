import baseConfig from "@saroh/eslint-config/base";
import reactConfig from "@saroh/eslint-config/react";

/** @type {import('typescript-eslint').Config} */
export default [
    { ignores: ["dist/**", "build.mjs", "tailwind.config.cjs"] },
    ...baseConfig,
    ...reactConfig,
];
