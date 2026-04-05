import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { logDistribution, logError, logIntake, logSuccess } from "./utils/logger.js";
import { validateIntakeForQuoting } from "./utils/requestValidator.js";
import { fetchMockQuotes } from "./services/carrierMock.js";
import { parseFreightRequest } from "./services/llmParser.js";
import { previewAllQuotes, processPricing } from "./services/pricingEngine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname);

function parseCliArgs(argv) {
  const raw = argv.slice(2);
  const verbose = raw.includes("--verbose") || raw.includes("-v");
  const help = raw.includes("--help") || raw.includes("-h");
  const demoParseError = raw.includes("--demo-parse-error");
  const fileArg = raw.find(
    (a) =>
      !a.startsWith("-") &&
      a !== "--verbose" &&
      a !== "-v" &&
      a !== "--help" &&
      a !== "-h" &&
      a !== "--demo-parse-error",
  );
  return { verbose, help, demoParseError, fileArg };
}

/**
 * Offline demo: mimics llmParser failing on JSON.parse (no API / no network).
 */
function runDemoParseError(samplePath) {
  logIntake(
    "Demo --demo-parse-error: skipping LLM API. Simulating model returning invalid JSON.",
  );
  logIntake(`(Would use input file: ${samplePath})`);
  const fakeModelOutput = '{ broken json, not an object }';
  try {
    JSON.parse(fakeModelOutput);
  } catch (err) {
    logError("parseFreightRequest failed:", err?.message ?? String(err));
    throw err;
  }
}

function resolveInputPath(fileArg) {
  const rel = fileArg ?? path.join("context", "sample_input.txt");
  return path.isAbsolute(rel) ? rel : path.join(projectRoot, rel);
}

function formatReceipt(parsedData, pricing) {
  const origin = String(parsedData?.origin ?? "-");
  const destination = String(parsedData?.destination ?? "-");
  const weight = String(parsedData?.weight ?? "-");
  const inner = 44;
  const bar = `+${"-".repeat(inner)}+`;
  const title = "OFFICIAL FREIGHT QUOTE";
  const titlePad = Math.max(0, Math.floor((inner - title.length) / 2));
  const titleLine = `|${" ".repeat(titlePad)}${title}${" ".repeat(inner - title.length - titlePad)}|`;

  /** @param {string} label @param {string} value */
  function row(label, value) {
    const left = `${label}:`.padEnd(17, " ");
    const text = ` ${left}${String(value)}`.slice(0, inner);
    return `|${text.padEnd(inner)}|`;
  }

  const transitLabel = `${pricing.transitDays} day${
    pricing.transitDays === 1 ? "" : "s"
  }`;

  return [
    bar,
    titleLine,
    bar,
    row("Origin", origin),
    row("Destination", destination),
    row("Weight", weight),
    `|${" ".repeat(inner)}|`,
    row("Winning Carrier", pricing.winningCarrier),
    row("Transit Time", transitLabel),
    row("Final Sell Rate", `USD ${pricing.finalSellRate.toFixed(2)}`),
    bar,
  ].join("\n");
}

function logVerbosePipeline(parsedData, quotes, customerId) {
  logIntake("--- Verbose: extracted structured request ---\n" + JSON.stringify(parsedData, null, 2));

  logDistribution("--- Verbose: mock carrier quotes (raw) ---\n" + JSON.stringify(quotes, null, 2));

  const previews = previewAllQuotes(quotes, customerId);
  const sorted = [...previews].sort((a, b) => Number(a.rate) - Number(b.rate));

  const tableLines = sorted.map((p, i) => {
    const rank = `${i + 1}.`.padEnd(4);
    return (
      `${rank}${p.carrierName.padEnd(26)} base USD ${String(p.rate).padStart(3)} | ` +
      `${p.transitDays}d transit | markup ${p.markupPercentage}% | ` +
      `margin USD ${p.marginAmount} | sell USD ${p.finalSellRate}`
    );
  });

  logDistribution(
    "--- Verbose: per-quote math (same customer markup applied to each carrier's base) ---\n" +
      tableLines.join("\n"),
  );

  logIntake(
    "--- Verbose: next lines are official [BENCHMARK] + [MARKUP] from pricingEngine (winner = lowest base in table above) ---",
  );
}

async function main() {
  const { verbose, help, demoParseError, fileArg } = parseCliArgs(process.argv);

  if (help) {
    console.log(`Usage: node index.js [input.txt] [--verbose|-v] [--demo-parse-error]

  input                 Path to freight request text (default: context/sample_input.txt)
  --verbose, -v         Print extracted JSON, mock quotes, per-quote pricing preview
  --demo-parse-error    Offline demo: simulate JSON.parse failure (no API call)
  --help, -h            Show this message

After LLM intake, required fields (PRD §5.A) must be present or the run stops
with follow-up instructions (no mock quotes / no SUCCESS receipt).

Examples:
  node index.js
  node index.js --verbose
  node index.js context/sample_incomplete.txt --verbose
  node index.js --demo-parse-error
`);
    return;
  }

  try {
    const samplePath = resolveInputPath(fileArg);

    if (demoParseError) {
      runDemoParseError(samplePath);
    }

    const text = readFileSync(samplePath, "utf8");

    const parsedData = await parseFreightRequest(text);

    const intakeCheck = validateIntakeForQuoting(parsedData);
    if (!intakeCheck.ok) {
      logError(
        "Quote workflow stopped: intake is incomplete. Without these fields, carriers cannot be quoted accurately (PRD §5.A).",
      );
      logError("Missing required fields:", intakeCheck.missing.join(" | "));
      if (verbose) {
        logIntake(
          "--- Verbose: extracted JSON (blocked - not sent to carriers) ---\n" +
            JSON.stringify(parsedData, null, 2),
        );
      }
      logIntake(
        "FOLLOW-UP: Do not request carrier rates or issue a formal quote until the customer provides the missing items below.",
      );
      logIntake(
        "Suggested items to request from the customer:\n" +
          intakeCheck.missing.map((line) => `  - ${line}`).join("\n"),
      );
      process.exitCode = 1;
      return;
    }

    const customerId = String(parsedData.customerId ?? "");

    const quotes = await fetchMockQuotes(parsedData);

    if (verbose) {
      logVerbosePipeline(parsedData, quotes, customerId);
    }

    const pricing = processPricing(quotes, customerId);

    logSuccess("\n" + formatReceipt(parsedData, pricing));
  } catch (err) {
    logError("Fatal error:", err?.message ?? String(err));
    process.exitCode = 1;
  }
}

main();
