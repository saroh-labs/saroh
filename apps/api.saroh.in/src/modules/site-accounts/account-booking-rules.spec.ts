import { ConflictException } from "@nestjs/common";

import type { Row } from "./account-booking-rules";
import { refuseUnchangeable } from "./account-booking-rules";

const NOW = new Date("2026-12-22T12:00:00Z");
const row = (over: Partial<Row>): Row =>
    ({
        status: "CONFIRMED",
        outcome: null,
        startAt: new Date("2026-12-22T13:00:00Z"),
        courseEnrollmentId: null,
        ...over,
    }) as Row;

describe("refuseUnchangeable", () => {
    it("lets a booking that hasn't started or been marked change", () => {
        expect(() => refuseUnchangeable(row({}), NOW)).not.toThrow();
    });

    it("refuses a booking the member already checked in for", () => {
        expect(() =>
            refuseUnchangeable(row({ outcome: "ATTENDED" }), NOW),
        ).toThrow(ConflictException);
    });
});
