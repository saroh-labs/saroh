// The shared Saroh preset, reading only the cards: the bundle carries just
// the classes they use.
const shared = require("../../tooling/tailwind-config/tailwind.config.ts");

module.exports = {
    ...(shared.default ?? shared),
    content: [
        "./src/**/*.{ts,tsx}",
        "../ui/src/components/ui/ai-cards/**/*.{ts,tsx}",
        "../ui/src/components/ui/{button,input,badge,avatar,skeleton,list-table}.tsx",
    ],
};
