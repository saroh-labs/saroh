import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BlockText } from "./block-text";

const noop = () => undefined;

describe("BlockText", () => {
    it("draws a long field as a text box that grows", () => {
        const html = renderToStaticMarkup(
            <BlockText
                block="enquiry"
                field="replyLine"
                value="We reply within a day."
                onChange={noop}
            />,
        );
        expect(html).toMatch(/^<textarea/);
        expect(html).toContain("[field-sizing:content]");
        expect(html).toContain("We reply within a day.");
    });

    it("keeps a short field a one-line input", () => {
        const html = renderToStaticMarkup(
            <BlockText
                block="enquiry"
                field="submitLabel"
                value="Send"
                onChange={noop}
            />,
        );
        expect(html).toMatch(/^<input/);
    });

    it("decides a shared field by its key and length", () => {
        const long = renderToStaticMarkup(
            <BlockText
                field="intro"
                maxLength={600}
                value=""
                onChange={noop}
            />,
        );
        const short = renderToStaticMarkup(
            <BlockText
                field="title"
                maxLength={160}
                value=""
                onChange={noop}
            />,
        );
        expect(long).toMatch(/^<textarea/);
        expect(short).toMatch(/^<input/);
    });
});
