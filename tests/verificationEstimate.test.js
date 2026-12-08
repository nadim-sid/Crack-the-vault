import test from "node:test";
import assert from "node:assert/strict";
import { estimateVerificationWork, formatEstimatedDuration } from "../frontend/verificationEstimate.js";

const measurements = [
  { algorithm: "SHA-256", average_ms: 0.000701 },
  { algorithm: "Salted SHA-256", average_ms: 0.000972 },
  { algorithm: "Argon2id", average_ms: 26.787565 }
];

test("uses the real attack count with each benchmark average", () => {
  const result = estimateVerificationWork(1000, measurements);
  assert.deepEqual(result.map(item => item.algorithm), ["SHA-256", "Salted SHA-256", "Argon2id"]);
  assert.ok(Math.abs(result[0].estimated_ms - 0.701) < 1e-10);
  assert.ok(Math.abs(result[1].estimated_ms - 0.972) < 1e-10);
  assert.ok(Math.abs(result[2].estimated_ms - 26787.565) < 1e-7);
});

test("works for successful attacks with only two guesses", () => {
  const result = estimateVerificationWork(2, measurements);
  assert.ok(Math.abs(result[2].estimated_ms - 53.57513) < 1e-8);
});

test("handles no attempts without inventing cost", () => {
  assert.deepEqual(estimateVerificationWork(0, measurements).map(x => x.estimated_ms), [0, 0, 0]);
});

test("works regardless of benchmark result order", () => {
  const result = estimateVerificationWork(1, [...measurements].reverse());
  assert.deepEqual(result.map(x => x.algorithm), ["SHA-256", "Salted SHA-256", "Argon2id"]);
});

test("rejects invalid guess counts", () => {
  for (const n of [-1, 1.5, NaN, Infinity, "1000"]) {
    assert.throws(() => estimateVerificationWork(n, measurements));
  }
});

test("rejects missing, duplicate, or invalid algorithms", () => {
  assert.throws(() => estimateVerificationWork(1, measurements.slice(0,2)));
  assert.throws(() => estimateVerificationWork(1, [measurements[0], measurements[0], measurements[2]]));
  assert.throws(() => estimateVerificationWork(1, [{algorithm:"SHA-256",average_ms:-1}, ...measurements.slice(1)]));
  assert.throws(() => estimateVerificationWork(1, [{algorithm:"SHA-256",average_ms:NaN}, ...measurements.slice(1)]));
});

test("formats tiny and large estimates without calling them crack times", () => {
  assert.equal(formatEstimatedDuration(0), "0 ms");
  assert.equal(formatEstimatedDuration(0.001402), "1.40 µs");
  assert.equal(formatEstimatedDuration(53.57513), "53.6 ms");
  assert.equal(formatEstimatedDuration(26787.565), "26.79 s");
  assert.throws(() => formatEstimatedDuration(-1));
});
