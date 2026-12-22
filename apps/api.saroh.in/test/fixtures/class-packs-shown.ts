import type * as Registry from "../../src/modules/capabilities/module-registry";

type FlagReader = Parameters<typeof Registry.moduleRolledOut>[0];

/**
 * The module registry, with Class packs rolled out by its flag alone.
 *
 * Class packs were hidden from every business under DEC-099, when
 * `moduleRolledOut` said no whatever the flag, and the site's pack sale
 * specs mocked the registry with this. They are offered again (DEC-320), so
 * this now says what the registry itself says; the specs keep it:
 *
 *     jest.mock("../capabilities/module-registry", () =>
 *         jest
 *             .requireActual("../../../test/fixtures/class-packs-shown")
 *             .registryShowingClassPacks(),
 *     );
 */
export function registryShowingClassPacks(): typeof Registry {
    const actual = jest.requireActual<typeof Registry>(
        "../../src/modules/capabilities/module-registry",
    );
    return {
        ...actual,
        moduleRolledOut: (
            flags: FlagReader,
            key: Registry.ModuleKey,
            organizationId: string,
        ) => {
            const descriptor = actual.MODULE_BY_KEY.get(key);
            if (key !== "CLASS_PACKS" || !flags || !descriptor)
                return actual.moduleRolledOut(flags, key, organizationId);
            return flags.isEnabled(descriptor.rolloutFlag, organizationId);
        },
    };
}
