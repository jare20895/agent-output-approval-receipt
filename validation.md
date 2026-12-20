# Validation

Validated locally on 2026-05-24.

## Automated Checks

Command:

```bash
npm test
```

Output:

```text
tests 7
pass 7
fail 0
```

Why this demonstrates correctness: the test suite builds the TypeScript source, verifies deterministic JSON receipt generation, Markdown rendering, conditional approval validation, boundary-field rejection, and CLI validation errors.

Command:

```bash
npm run lint
```

Output:

```text
tsc -p tsconfig.json --noEmit
```

The command exited successfully, demonstrating the TypeScript source type-checks under strict compiler settings.

## Demo: JSON Receipt

Command:

```bash
node dist/cli.js examples/happy_path.json
```

Input: `examples/happy_path.json`

Output excerpt:

```json
{
  "receipt_id": "aor-79d0604a3023",
  "title": "Draft supplier risk summary",
  "decision": "approved",
  "risk_level": "medium",
  "reviewer": "Jordan Avery",
  "conditions": [],
  "boundary": "Receipt generator only; no workflow routing."
}
```

Why this demonstrates correctness: the CLI accepted the documented happy-path input and emitted the expected machine-readable receipt with deterministic ID, reviewer decision, evidence summary, and safe-boundary statement.

## Demo: Markdown Receipt

Command:

```bash
node dist/cli.js examples/conditional_approval.json --format markdown
```

Input: `examples/conditional_approval.json`

Output excerpt:

```markdown
# Agent Output Approval Receipt: aor-5bde4b9f6f0c

- Decision: approved_with_conditions
- Risk level: high

## Conditions
- Replace the estimated date with the confirmed publication date before sharing.
- Keep the reviewer note attached to the final briefing packet.
```

Why this demonstrates correctness: the CLI rendered the same receipt data as human-readable Markdown and preserved required conditional-approval conditions.

## Demo: Invalid Input

Command:

```bash
node dist/cli.js examples/invalid_missing_review.json
```

Input: `examples/invalid_missing_review.json`

Output:

```json
{
  "error": {
    "type": "ValidationError",
    "issues": [
      "review must be an object",
      "review.reviewer must be a non-empty string",
      "review.reviewed_at must be a non-empty string",
      "review.decision must be a non-empty string"
    ]
  }
}
```

Exit code: `2`

Why this demonstrates correctness: invalid input fails closed with a machine-readable error shape and specific field-level issues.
