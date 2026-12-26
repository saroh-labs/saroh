/** The five gym website looks, in their templates' own colours (a merchant's, never Saroh's). */
export const LOOKS = [
    {
        id: "ironworks",
        name: "Ironworks",
        bg: "#0e0e0e",
        fg: "#f2f0ea",
        accent: "#d4ff3a",
        bar: "#111111",
        barFg: "#f7f4ec",
    },
    {
        id: "ring",
        name: "Ring",
        bg: "#b3201a",
        fg: "#fff6f0",
        accent: "#111111",
        bar: "#121212",
        barFg: "#f7f4ec",
    },
    {
        id: "flow",
        name: "Flow",
        bg: "#f1e2cf",
        fg: "#2a1c12",
        accent: "#a94a28",
        bar: "#fbf3ec",
        barFg: "#1c1c1a",
    },
    {
        id: "pulse",
        name: "Pulse",
        bg: "#2a1266",
        fg: "#ffffff",
        accent: "#ff3d8b",
        bar: "#170b38",
        barFg: "#f7f4ec",
    },
    {
        id: "club",
        name: "Club",
        bg: "#1f4d3a",
        fg: "#f6f2e6",
        accent: "#f3f0e8",
        bar: "#f5f2e9",
        barFg: "#1c1c1a",
    },
] as const;

/** Each hour's ground and ink, dawn to lights out. */
export const HOUR_COLOURS = [
    ["#15161c", "#f5f2ec"],
    ["#7a3a12", "#fff3e2"],
    ["#f3b64a", "#1c1c1a"],
    ["#e4dac7", "#1c1c1a"],
    ["#1f5c43", "#f1f7f2"],
    ["#f0c79a", "#1c1c1a"],
    ["#8a3c2b", "#fff3e8"],
    ["#121318", "#f5f2ec"],
] as const;

/** Where look `j` stands in the fan while look `k` is in front: -2 to 2. */
export const fanPlace = (j: number, k: number) => ((j - k + 7) % 5) - 2;
