// What every list / detail view shows for a value that was not provided.
export const NOT_AVAILABLE = "N/A";

// Placeholders the server or older code stores for "not provided".
const EMPTY_PLACEHOLDERS = new Set(["", "none", "-", "—", "n/a", "null", "undefined"]);

// True when the value was not provided (missing, blank, only spaces, or a
// stored placeholder such as "none").
export const isNotProvided = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && EMPTY_PLACEHOLDERS.has(value.trim().toLowerCase()));

// The value itself, or "N/A" when it was not provided.
export const orNA = (value) => (isNotProvided(value) ? NOT_AVAILABLE : value);
