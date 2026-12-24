/** The example gym's money in its edition's symbol and grouping: "₹1,500", "$1,602". */
export const moneyIn = (symbol: string, locale: string) => (n: number) =>
    symbol + n.toLocaleString(locale);
