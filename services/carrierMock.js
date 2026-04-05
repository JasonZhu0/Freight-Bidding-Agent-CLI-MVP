import { logDistribution } from "../utils/logger.js";

const MOCK_CARRIER_NAMES = [
  "Speedy Freight",
  "SafeTransit Logistics",
  "Continental Haul",
  "BlueLine Carriers",
  "NorthStar Freight Co.",
];

function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulates async fan-out to carriers and returns mock quotes.
 * @param {Record<string, unknown>} shipmentDetails — used for future realism; ignored in mock MVP
 */
export async function fetchMockQuotes(shipmentDetails) {
  logDistribution(
    "Fan-out: requesting quotes from",
    MOCK_CARRIER_NAMES.length,
    "carriers...",
  );

  const waitMs = 1000 + Math.random() * 500;
  await delayMs(waitMs);

  return MOCK_CARRIER_NAMES.map((carrierName) => ({
    carrierName,
    rate: randomIntInclusive(100, 500),
    transitDays: randomIntInclusive(1, 5),
  }));
}
