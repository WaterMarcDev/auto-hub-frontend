// Shared rules for the CRM "Add Part Request" and "Add Junk Car" forms.
// The server checks the same (partRequest.controller.js / junkCar.controller.js).

export const MIN_YEAR = 1900;

// Name box on both forms: optional, at most 15 characters.
export const LEAD_NAME_MAX_LENGTH = 15;

const isBlank = (value) => value === undefined || value === null || String(value).trim() === "";

// Year: 4 digits from 1900 to the current year (no future years).
export const yearRule = {
    validator: (_, value) => {
        if (isBlank(value)) return Promise.resolve();
        const maxYear = new Date().getFullYear();
        const text = String(value).trim();
        return /^\d{4}$/.test(text) && Number(text) >= MIN_YEAR && Number(text) <= maxYear
            ? Promise.resolve()
            : Promise.reject(new Error(`Enter a year from ${MIN_YEAR} to ${maxYear}`));
    },
};

// Name (required, shown with *): it can't be empty or only spaces, and it
// is at most LEAD_NAME_MAX_LENGTH characters. Phone and Email are optional.
// The server checks the same for the CRM forms.
export const leadNameRules = [
    { required: true, whitespace: true, message: "Name is required" },
    { max: LEAD_NAME_MAX_LENGTH, message: `Name can be at most ${LEAD_NAME_MAX_LENGTH} characters` },
];

// Trimmed text with inner spaces collapsed, or undefined when blank (so it
// isn't sent).
export const cleanText = (value) => {
    if (typeof value !== "string") return value;
    const text = value.trim().replace(/\s+/g, " ");
    return text || undefined;
};
