/**
 * PRD §5.A — fields required before requesting carrier rates or issuing a quote.
 * Accessorials may be empty (means none). isHazmat is boolean; false is valid.
 */

/** @param {unknown} value */
function isMissing(value) {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) {
    if (value.length === 0) return true;
    return value.every((x) => String(x ?? "").trim() === "");
  }
  return String(value).trim() === "";
}

/**
 * Human-readable labels for CLI output (English).
 * Keys match llmParser JSON output (camelCase).
 */
const REQUIRED_FOR_QUOTING = [
  { key: "origin", label: "Origin (city, state/province, postal code)" },
  { key: "destination", label: "Destination (city, state/province, postal code)" },
  { key: "weight", label: "Total weight with unit (e.g. lbs)" },
  { key: "dimensions", label: "Dimensions (L x W x H with unit)" },
  { key: "freightClass", label: "Freight class (NMFC class)" },
  { key: "pickupDate", label: "Required pickup date" },
  { key: "customerId", label: "Customer ID (Customer A/B/C or account name)" },
];

/**
 * @param {Record<string, unknown>} parsed
 * @returns {{ ok: boolean, missing: string[], missingKeys: string[] }}
 */
export function validateIntakeForQuoting(parsed) {
  const missing = [];
  const missingKeys = [];

  for (const { key, label } of REQUIRED_FOR_QUOTING) {
    if (isMissing(parsed[key])) {
      missing.push(label);
      missingKeys.push(key);
    }
  }

  return { ok: missing.length === 0, missing, missingKeys };
}
