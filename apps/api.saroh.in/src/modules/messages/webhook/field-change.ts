/** One stored change of a business's webhook, as a field handler gets it. */
export interface FieldChange {
    organizationId: string;
    channelId: string;
    /** The change's `value`, as Meta sent it. */
    value: unknown;
}
