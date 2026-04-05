/**
 * CLI audit-trail logger with stage tags and ANSI colors.
 */

const RESET = "\x1b[0m";

const TAG_COLORS = {
  INTAKE: "\x1b[36m", // cyan
  DISTRIBUTION: "\x1b[33m", // yellow
  BENCHMARK: "\x1b[34m", // blue
  MARKUP: "\x1b[35m", // magenta
  SUCCESS: "\x1b[32m", // green
  ERROR: "\x1b[31m", // red
};

function formatTag(tag) {
  const color = TAG_COLORS[tag] ?? RESET;
  return `${color}[${tag}]${RESET}`;
}

function logWithTag(tag, ...args) {
  console.log(formatTag(tag), ...args);
}

export function logIntake(...args) {
  logWithTag("INTAKE", ...args);
}

export function logDistribution(...args) {
  logWithTag("DISTRIBUTION", ...args);
}

export function logBenchmark(...args) {
  logWithTag("BENCHMARK", ...args);
}

export function logMarkup(...args) {
  logWithTag("MARKUP", ...args);
}

export function logSuccess(...args) {
  logWithTag("SUCCESS", ...args);
}

export function logError(...args) {
  logWithTag("ERROR", ...args);
}
