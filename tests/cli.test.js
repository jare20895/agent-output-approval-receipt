import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

function runCli(args) {
  return spawnSync(process.execPath, ["dist/cli.js", ...args], {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8"
  });
}

test("CLI writes JSON receipt output", () => {
  const result = runCli(["examples/happy_path.json"]);

  assert.equal(result.status, 0);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.receipt_id, "aor-79d0604a3023");
  assert.equal(payload.reviewer, "Jordan Avery");
});

test("CLI writes Markdown receipt output", () => {
  const result = runCli(["examples/conditional_approval.json", "--format", "markdown"]);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /^# Agent Output Approval Receipt: /);
  assert.match(result.stdout, /Replace the estimated date/);
});

test("CLI returns structured validation errors", () => {
  const result = runCli(["examples/invalid_missing_review.json"]);

  assert.equal(result.status, 2);
  const payload = JSON.parse(result.stderr);
  assert.equal(payload.error.type, "ValidationError");
  assert.ok(payload.error.issues.includes("review must be an object"));
});
