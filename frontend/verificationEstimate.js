// Turn the guess count from our local simulator into an estimate of the
// verification work for the independently measured backend algorithms.
// These are not measured cracking times.
const ALGORITHMS = ["SHA-256", "Salted SHA-256", "Argon2id"];

export function estimateVerificationWork(attempts, results) {
  if (!Number.isSafeInteger(attempts) || attempts < 0) {
    throw new RangeError("Attempts must be a non-negative whole number");
  }
  if (!Array.isArray(results) || results.length !== ALGORITHMS.length) {
    throw new TypeError("Expected three hashing benchmark results");
  }

  const byAlgorithm = new Map();
  for (const item of results) {
    if (
      !item ||
      !ALGORITHMS.includes(item.algorithm) ||
      byAlgorithm.has(item.algorithm) ||
      typeof item.average_ms !== "number" ||
      !Number.isFinite(item.average_ms) ||
      item.average_ms < 0
    ) {
      throw new TypeError("Invalid hashing benchmark result");
    }
    byAlgorithm.set(item.algorithm, item.average_ms);
  }

  if (byAlgorithm.size !== ALGORITHMS.length) {
    throw new TypeError("Missing a hashing benchmark algorithm");
  }

  return ALGORITHMS.map(algorithm => ({
    algorithm,
    attempts,
    average_ms: byAlgorithm.get(algorithm),
    estimated_ms: attempts * byAlgorithm.get(algorithm)
  }));
}

export function formatEstimatedDuration(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    throw new RangeError("Duration must be non-negative and finite");
  }
  if (milliseconds === 0) return "0 ms";
  if (milliseconds < 1) return `${(milliseconds * 1000).toPrecision(3)} µs`;
  if (milliseconds < 1000) return `${milliseconds.toFixed(milliseconds < 10 ? 2 : 1)} ms`;
  if (milliseconds < 60000) return `${(milliseconds / 1000).toFixed(2)} s`;
  return `${(milliseconds / 60000).toFixed(2)} min`;
}
