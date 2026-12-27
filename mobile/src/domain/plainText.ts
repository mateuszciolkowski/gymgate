/** A text without long dashes: descriptions of built-in exercises in the database have them ("Na maszynie — izolacja" → "Na maszynie, izolacja"). */
export const noDashes = (text: string): string => text.replace(/\s*[—–]\s*/g, ", ");
