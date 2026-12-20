# agent-output-approval-receipt

`agent-output-approval-receipt` is a local TypeScript CLI that generates a lightweight receipt for human-reviewed AI output.

It is intentionally narrow: it records what a human reviewed, the decision they made, the evidence references used, and any conditions attached to approval.

## Safe Public Boundary

Receipt generator only; no workflow routing. The tool does not approve work automatically, notify people, assign tasks, call services, store records, or move outputs through a production workflow.

## Install

```bash
npm install
npm run build
```

## Usage

Generate a machine-readable receipt:

```bash
node dist/cli.js examples/happy_path.json
```

Generate a human-readable receipt:

```bash
node dist/cli.js examples/conditional_approval.json --format markdown
```

Run tests and type checks:

```bash
npm test
npm run lint
```

## Input Contract

```json
{
  "agent_output": {
    "title": "Draft supplier risk summary",
    "summary": "Short description of what the AI produced.",
    "output_ref": "local://examples/supplier-risk-summary.md",
    "risk_level": "medium"
  },
  "review": {
    "reviewer": "Jordan Avery",
    "reviewed_at": "2026-05-24T18:30:00Z",
    "decision": "approved",
    "conditions": [],
    "notes": "Optional reviewer note."
  },
  "approval_basis": {
    "criteria_met": [
      "Output cites the supplied source notes."
    ],
    "evidence_refs": [
      "local://examples/source-note-index.json"
    ]
  }
}
```

Required fields:

- `agent_output.title`
- `agent_output.summary`
- `agent_output.output_ref`
- `agent_output.risk_level`: `low`, `medium`, or `high`
- `review.reviewer`
- `review.reviewed_at`
- `review.decision`: `approved`, `approved_with_conditions`, or `rejected`
- `approval_basis.criteria_met`: at least one item
- `approval_basis.evidence_refs`: at least one item

`review.conditions` is required when `review.decision` is `approved_with_conditions`.

## Output Contract

JSON output includes:

- `receipt_id`: deterministic ID derived from title, output reference, reviewer, review timestamp, and decision
- `title`
- `output_ref`
- `decision`
- `risk_level`
- `reviewer`
- `reviewed_at`
- `summary`
- `criteria_met`
- `evidence_refs`
- `conditions`
- `notes`
- `boundary`

Validation failures return exit code `2` and write structured JSON to stderr:

```json
{
  "error": {
    "type": "ValidationError",
    "issues": [
      "review must be an object"
    ]
  }
}
```

## Fixtures

- `examples/happy_path.json`: approved output with reviewer notes
- `examples/conditional_approval.json`: approved output with required conditions
- `examples/invalid_missing_review.json`: invalid input used to demonstrate validation

## Non-Goals

- No hosted service or account integration
- No database or durable audit store
- No autonomous approval
- No workflow routing or notification engine
- No credential handling or live customer data processing
