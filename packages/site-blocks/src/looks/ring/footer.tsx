import type { LookFooterProps } from "../chrome-types";
import { ColumnsFooter } from "../ironworks/footer";

/**
 * Ring's footer (board 14): Ironworks' columns in Ring's dress (Visit,
 * Train and Account, their labels in the bright red; the copyright under
 * a hairline), with its own lead: the name's first word set huge, the
 * rest and the business's line spaced under it.
 */
export function RingFooter(props: LookFooterProps) {
    const [mark = "", ...rest] = props.name.trim().split(/\s+/);
    return (
        <ColumnsFooter
            {...props}
            dress="ring"
            lead={
                <>
                    <span className="d" data-site-footer-name="">
                        {mark}
                    </span>
                    {rest.length > 0 || props.line ? (
                        <span className="lb">
                            {rest.join(" ")}
                            {rest.length > 0 && props.line ? " · " : null}
                            {props.line}
                        </span>
                    ) : null}
                </>
            }
        />
    );
}
