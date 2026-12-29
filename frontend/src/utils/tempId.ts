let last = 0;

/** An id made on this device, unique also for two records added in the same millisecond: the server dedupes by it. */
export const newTempId = (kind: "workout" | "item" | "set"): string => {
  last = Math.max(Date.now(), last + 1);
  return `temp_${kind}_${last}`;
};
