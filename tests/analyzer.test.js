
import test from "node:test";
import assert from "node:assert/strict";
import { analyzePassword } from "../modules/analyzer.js";

const labels = ["Very Weak", "Weak", "Fair", "Good", "Strong"];

test("returns the fields expected by CONTRACTS.md", () => {
  const result = analyzePassword("Blue!Sun7Mango");

  assert.deepEqual(
    Object.keys(result),
    ["basic", "smart", "warnings", "suggestions"]
  );

  assert.equal(typeof result.basic.score, "number");
  assert.equal(typeof result.smart.score, "number");
  assert.ok(Array.isArray(result.warnings));
  assert.ok(Array.isArray(result.suggestions));
});

test("empty password is very weak", () => {
  const result = analyzePassword("");

  assert.equal(result.basic.score, 0);
  assert.equal(result.smart.score, 0);
  assert.equal(result.smart.label, "Very Weak");
  assert.ok(result.warnings.length > 0);
});

test("basic checker counts length and character types", () => {
  assert.equal(analyzePassword("abcdefgh").basic.score, 1);
  assert.equal(analyzePassword("Abcdef12!").basic.score, 3);
  assert.equal(analyzePassword("Mango!River7Cloud").basic.score, 4);
});

test("smart checker penalizes common passwords", () => {
  const result = analyzePassword("Password123!");

  assert.equal(result.basic.score, 4);
  assert.ok(result.smart.score <= 1);
  assert.ok(result.warnings.some((w) => w.includes("common")));
});

test("smart checker recognizes letter substitutions", () => {
  const result = analyzePassword("P@ssw0rd123!");

  assert.ok(result.smart.score <= 1);
  assert.ok(result.warnings.some((w) => w.includes("common")));
});

test("smart checker detects repeated characters", () => {
  const result = analyzePassword("AAAA1111!");

  assert.ok(result.warnings.some((w) => w.includes("repeated")));
  assert.ok(result.smart.score < result.basic.score);
});

test("smart checker detects sequences", () => {
  const passwords = ["Abc123!XYZ", "River123!Hill"];

  for (const password of passwords) {
    const result = analyzePassword(password);

    assert.ok(result.warnings.some((w) => w.includes("sequence")));
    assert.ok(result.smart.score <= 2);
  }
});

test("smart checker detects keyboard patterns", () => {
  const result = analyzePassword("Qwerty789!");

  assert.ok(result.warnings.some((w) => w.includes("pattern")));
});

test("short passwords receive a warning", () => {
  const result = analyzePassword("Dog7!");

  assert.ok(result.warnings.some((w) => w.includes("short")));
  assert.ok(result.smart.score <= 1);
});

test("long mixed password can receive a strong score", () => {
  const result = analyzePassword("Mango!River7Cloud");

  assert.equal(result.basic.score, 4);
  assert.equal(result.smart.score, 4);
  assert.equal(result.smart.label, "Strong");
});

test("all scores and labels are valid", () => {
  const samples = [
    "", "dog", "password", "Password123!",
    "P@ssw0rd123!", "AAAA1111!", "abc123!",
    "qwerty2026", "Blue!Sun7Mango",
    "Mango!River7Cloud"
  ];

  for (const password of samples) {
    const result = analyzePassword(password);

    for (const checker of [result.basic, result.smart]) {
      assert.ok(Number.isInteger(checker.score));
      assert.ok(checker.score >= 0 && checker.score <= 4);
      assert.equal(checker.label, labels[checker.score]);
    }
  }
});

test("rejects input that is not a string", () => {
  assert.throws(() => analyzePassword(null), TypeError);
  assert.throws(() => analyzePassword(12345), TypeError);
});
