import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ValidationError,
  generateReceipt,
  parseApprovalInput,
  renderMarkdown
} from "../dist/receipt.js";

function fixture(path) {
  return JSON.parse(readFileSync(new URL(`../examples/${path}`, import.meta.url), "utf8"));
}

test("generates a deterministic approval receipt", () => {
  const input = parseApprovalInput(fixture("happy_path.json"));
  const receipt = generateReceipt(input);

  assert.equal(receipt.receipt_id, "aor-79d0604a3023");
  assert.equal(receipt.decision, "approved");
  assert.equal(receipt.boundary, "Receipt generator only; no workflow routing.");
  assert.deepEqual(receipt.conditions, []);
  assert.match(renderMarkdown(receipt), /## Safe Public Boundary/);
});

test("requires conditions for conditional approval", () => {
  const raw = fixture("conditional_approval.json");
  const input = parseApprovalInput(raw);
  const receipt = generateReceipt(input);

  assert.equal(receipt.decision, "approved_with_conditions");
  assert.equal(receipt.conditions.length, 2);

  raw.review.conditions = [];
  assert.throws(() => parseApprovalInput(raw), ValidationError);
});

test("rejects missing review data with machine-readable issues", () => {
  assert.throws(
    () => parseApprovalInput(fixture("invalid_missing_review.json")),
    (error) =>
      error instanceof ValidationError &&
      error.issues.includes("review must be an object") &&
      error.issues.includes("review.reviewer must be a non-empty string")
  );
});

test("rejects workflow routing fields outside the public boundary", () => {
  const raw = fixture("happy_path.json");
  raw.route_to = "approval-queue";

  assert.throws(
    () => parseApprovalInput(raw),
    (error) =>
      error instanceof ValidationError &&
      error.issues.includes("route_to is outside the safe public boundary for this receipt generator")
  );
});
