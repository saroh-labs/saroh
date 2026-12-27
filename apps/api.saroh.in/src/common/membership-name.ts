/** "Gold membership", and "Yearly membership" as it is: never the word twice. */
export function membershipNamed(plan: string): string {
    return /\bmembership$/i.test(plan.trim()) ? plan : `${plan} membership`;
}
