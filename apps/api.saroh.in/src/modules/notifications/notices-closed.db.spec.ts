/**
 * DEC-290 against a real Postgres: a closed card-expiry banner is kept on
 * the person's own row, read back on any device, never another member's,
 * and closes past ~3 months are dropped on the next write. The key's shape
 * is the DTO's to refuse (400).
 *
 * Runs in the integration project (TEST_DATABASE_URL).
 */
import { prisma } from "@saroh/database";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import type { OrganizationContext } from "../../common/types/organization-context";
import { CloseNoticeDto } from "./notices-closed.dto";
import { NoticesClosedService } from "./notices-closed.service";

let n = 0;
const uniq = (p: string) => `${p}-${process.pid}-${++n}`;
const notices = new NoticesClosedService();

async function business() {
    const org = await prisma.organization.create({
        data: { name: "Rye & Co", slug: uniq("notices") },
    });
    const [owner, admin] = await Promise.all(
        ["priya", "aditya"].map((name) =>
            prisma.user.create({
                data: { email: `${uniq(name)}@rye.in`, name },
            }),
        ),
    );
    await prisma.membership.createMany({
        data: [
            { organizationId: org.id, userId: owner.id, role: "OWNER" },
            { organizationId: org.id, userId: admin.id, role: "ADMIN" },
        ],
    });
    const as = (userId: string, role: "OWNER" | "ADMIN") =>
        ({
            organizationId: org.id,
            userId,
            role,
            roleKey: role,
        }) satisfies OrganizationContext;
    return { owner: as(owner.id, "OWNER"), admin: as(admin.id, "ADMIN") };
}

const KEY = "card-expiring:cm1mandate01:2027-01-08";

describe("closed notices (real database)", () => {
    it("a close is kept on the person and read back; another member's is untouched", async () => {
        const b = await business();
        expect(await notices.read(b.owner)).toEqual({ closed: [] });
        await notices.close(b.owner, KEY);
        expect(await notices.read(b.owner)).toEqual({ closed: [KEY] });
        expect(await notices.read(b.admin)).toEqual({ closed: [] });
    });

    it("drops closes older than ~3 months on the next write", async () => {
        const b = await business();
        const old = "card-expiring:cm1mandate01:2026-09-01";
        await notices.close(b.owner, old, new Date("2026-08-20T00:00:00Z"));
        const view = await notices.close(
            b.owner,
            KEY,
            new Date("2026-12-16T00:00:00Z"),
        );
        expect(view.closed).toEqual([KEY]);
        const row = await prisma.user.findUniqueOrThrow({
            where: { id: b.owner.userId },
            select: { noticesClosed: true },
        });
        expect(Object.keys(row.noticesClosed as object)).toEqual([KEY]);
    });

    it("refuses any key but the card-expiry shape", async () => {
        const bad = [
            "",
            "anything",
            "card-expiring:abc",
            "card-expiring:abc:8 Jan 2027",
            "card-expiring:a/b:2027-01-08",
            `card-expiring:${"x".repeat(65)}:2027-01-08`,
            "plan-ending:abc:2027-01-08",
        ];
        for (const key of bad) {
            const errors = await validate(
                plainToInstance(CloseNoticeDto, { key }),
            );
            expect(errors.length).toBeGreaterThan(0);
        }
        expect(
            await validate(plainToInstance(CloseNoticeDto, { key: KEY })),
        ).toEqual([]);
    });
});
