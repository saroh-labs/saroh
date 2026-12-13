import type * as BlockContract from "@saroh/block-contract";

/**
 * The Look row's tests drive every look, as if DEC-295's hidden list were
 * emptied (the owner will bring the looks back). Set `offered.all` false
 * to test the real rule. Use from a test file:
 *
 *     vi.mock("@saroh/block-contract", async (original) =>
 *         (await import("./every-look-offered.test-kit")).everyLookOffered(original));
 */
export const offered = { all: true };

export async function everyLookOffered(
    original: () => Promise<typeof BlockContract>,
): Promise<typeof BlockContract> {
    const actual = await original();
    return {
        ...actual,
        isLookOffered: (choice) => offered.all || actual.isLookOffered(choice),
    };
}
