/** The Gmail accounts that may open the kitchen. Add or remove a line here, then mirror the list in firestore.rules. */
export type Role = "admin" | "cook" | "driver" | "waiter";

export const STAFF: Record<string, Role> = {
  "davidbyanmwijage@gmail.com": "admin",
  "mwijaydavie@gmail.com": "admin",
};

export const staffRole = (email: string | null | undefined): Role | null => {
  if (!email) return null;
  return STAFF[email.trim().toLowerCase()] ?? null;
};
