import { logBenchmark, logError, logMarkup } from "../utils/logger.js";

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

/**
 * PRD §5.D — customer-specific markup (%).
 * @param {string} customerId
 * @returns {number}
 */
function resolveMarkupPercentage(customerId) {
  const key = String(customerId ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (key === "customer a" || key === "a") return 5;
  if (key === "customer b" || key === "b") return 12;
  if (key === "customer c" || key === "c") return 30;
  return 15;
}

/**
 * PRD §5.C benchmark + §5.D markup.
 * @param {{ carrierName: string, rate: number, transitDays: number }[]} mockQuotes
 * @param {string} customerId
 * @returns {{
 *   winningCarrier: string,
 *   baseCost: number,
 *   markupPercentage: number,
 *   marginAmount: number,
 *   finalSellRate: number,
 *   transitDays: number
 * }}
 */
export function processPricing(mockQuotes, customerId) {
  if (!Array.isArray(mockQuotes) || mockQuotes.length === 0) {
    logError("processPricing: mockQuotes must be a non-empty array.");
    throw new Error("mockQuotes must be a non-empty array");
  }

  const winner = mockQuotes.reduce((best, q) =>
    Number(q.rate) < Number(best.rate) ? q : best,
  );

  const baseCost = roundMoney(winner.rate);

  logBenchmark(
    "Lowest rate:",
    winner.carrierName,
    "at base cost",
    baseCost,
    "(USD).",
  );

  const markupPercentage = resolveMarkupPercentage(customerId);
  const marginAmount = roundMoney(baseCost * (markupPercentage / 100));
  const finalSellRate = roundMoney(baseCost + marginAmount);

  logMarkup(
    `Applied markup: ${markupPercentage}% -> final sell rate: ${finalSellRate} (margin ${marginAmount}).`,
  );

  return {
    winningCarrier: winner.carrierName,
    baseCost,
    markupPercentage,
    marginAmount,
    finalSellRate,
    transitDays: winner.transitDays,
  };
}

/**
 * For verbose CLI: apply the same customer markup to every mock row
 * (as if that row were the benchmark winner).
 * @param {{ carrierName: string, rate: number, transitDays: number }[]} mockQuotes
 * @param {string} customerId
 */
export function previewAllQuotes(mockQuotes, customerId) {
  if (!Array.isArray(mockQuotes) || mockQuotes.length === 0) return [];

  const markupPercentage = resolveMarkupPercentage(customerId);

  return mockQuotes.map((q) => {
    const baseCost = roundMoney(q.rate);
    const marginAmount = roundMoney(baseCost * (markupPercentage / 100));
    const finalSellRate = roundMoney(baseCost + marginAmount);
    return {
      carrierName: q.carrierName,
      rate: q.rate,
      transitDays: q.transitDays,
      markupPercentage,
      marginAmount,
      finalSellRate,
    };
  });
}
