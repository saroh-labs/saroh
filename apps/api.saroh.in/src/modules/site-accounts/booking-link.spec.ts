import {
    bookingLinkPath,
    signBookingLink,
    verifyBookingLink,
} from "./booking-link";

const SECRET = "test-secret";

describe("the reminder's booking link", () => {
    it("names its booking", () => {
        const token = signBookingLink(SECRET, "ckbooking0001");
        expect(verifyBookingLink(SECRET, token)).toEqual({
            bookingId: "ckbooking0001",
        });
        expect(bookingLinkPath(token)).toBe(`/b/${token}`);
    });

    it("refuses a forged or changed token", () => {
        const token = signBookingLink(SECRET, "ckbooking0001");
        expect(verifyBookingLink("other", token)).toBeNull();
        expect(
            verifyBookingLink(
                SECRET,
                token.replace("ckbooking0001", "ckbooking0002"),
            ),
        ).toBeNull();
        expect(verifyBookingLink(SECRET, "nonsense")).toBeNull();
        expect(verifyBookingLink(SECRET, 42)).toBeNull();
    });
});
