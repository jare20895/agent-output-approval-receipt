import { createHash } from "node:crypto";

export type ReviewDecision = "approved" | "approved_with_conditions" | "rejected";
export type RiskLevel = "low" | "medium" | "high";

export interface ApprovalInput {
  agent_output: {
    title: string;
    summary: string;
    output_ref: string;
    risk_level: RiskLevel;
  };
  review: {
    reviewer: string;
    reviewed_at: string;
    decision: ReviewDecision;
    conditions?: string[];
    notes?: string;
  };
  approval_basis: {
    criteria_met: string[];
    evidence_refs: string[];
  };
}

export interface ApprovalReceipt {
  receipt_id: string;
  title: string;
  output_ref: string;
  decision: ReviewDecision;
  risk_level: RiskLevel;
  reviewer: string;
  reviewed_at: string;
  summary: string;
  criteria_met: string[];
  evidence_refs: string[];
  conditions: string[];
  notes?: string;
  boundary: string;
}

export class ValidationError extends Error {
  public readonly issues: string[];

  constructor(issues: string[]) {
    super(issues.join("; "));
    this.name = "ValidationError";
    this.issues = issues;
  }
}

const DECISIONS = new Set<ReviewDecision>([
  "approved",
  "approved_with_conditions",
  "rejected"
]);
const RISK_LEVELS = new Set<RiskLevel>(["low", "medium", "high"]);
const BLOCKED_BOUNDARY_FIELDS = new Set([
  "workflow_route",
  "route_to",
  "execute_after_approval",
  "notify",
  "assignee"
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(
  value: unknown,
  path: string,
  issues: string[],
  options: { optional?: boolean } = {}
): string | undefined {
  if (value === undefined && options.optional) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim() === "") {
    issues.push(`${path} must be a non-empty string`);
    return undefined;
  }
  return value.trim();
}

function stringList(value: unknown, path: string, issues: string[]): string[] {
  if (!Array.isArray(value)) {
    issues.push(`${path} must be an array of non-empty strings`);
    return [];
  }

  const clean = value
    .filter((item): item is string => typeof item === "string" && item.trim() !== "")
    .map((item) => item.trim());

  if (clean.length !== value.length || clean.length === 0) {
    issues.push(`${path} must contain at least one non-empty string`);
  }

  return clean;
}

function rejectBoundaryFields(input: Record<string, unknown>, issues: string[]): void {
  for (const key of Object.keys(input)) {
    if (BLOCKED_BOUNDARY_FIELDS.has(key)) {
      issues.push(`${key} is outside the safe public boundary for this receipt generator`);
    }
  }
}

export function parseApprovalInput(raw: unknown): ApprovalInput {
  const issues: string[] = [];

  if (!isRecord(raw)) {
    throw new ValidationError(["input must be a JSON object"]);
  }

  rejectBoundaryFields(raw, issues);

  const agentOutput = raw.agent_output;
  const review = raw.review;
  const approvalBasis = raw.approval_basis;

  if (!isRecord(agentOutput)) {
    issues.push("agent_output must be an object");
  }
  if (!isRecord(review)) {
    issues.push("review must be an object");
  }
  if (!isRecord(approvalBasis)) {
    issues.push("approval_basis must be an object");
  }

  const outputRecord = isRecord(agentOutput) ? agentOutput : {};
  const reviewRecord = isRecord(review) ? review : {};
  const basisRecord = isRecord(approvalBasis) ? approvalBasis : {};

  const title = stringField(outputRecord.title, "agent_output.title", issues) ?? "";
  const summary = stringField(outputRecord.summary, "agent_output.summary", issues) ?? "";
  const outputRef = stringField(outputRecord.output_ref, "agent_output.output_ref", issues) ?? "";
  const riskLevel = stringField(outputRecord.risk_level, "agent_output.risk_level", issues) ?? "";

  if (riskLevel !== "" && !RISK_LEVELS.has(riskLevel as RiskLevel)) {
    issues.push("agent_output.risk_level must be one of: low, medium, high");
  }

  const reviewer = stringField(reviewRecord.reviewer, "review.reviewer", issues) ?? "";
  const reviewedAt = stringField(reviewRecord.reviewed_at, "review.reviewed_at", issues) ?? "";
  const decision = stringField(reviewRecord.decision, "review.decision", issues) ?? "";

  if (reviewedAt !== "" && Number.isNaN(Date.parse(reviewedAt))) {
    issues.push("review.reviewed_at must be an ISO-8601 compatible date string");
  }
  if (decision !== "" && !DECISIONS.has(decision as ReviewDecision)) {
    issues.push("review.decision must be one of: approved, approved_with_conditions, rejected");
  }

  const conditions =
    reviewRecord.conditions === undefined
      ? []
      : stringList(reviewRecord.conditions, "review.conditions", issues);
  const notes = stringField(reviewRecord.notes, "review.notes", issues, { optional: true });
  const criteriaMet = stringList(basisRecord.criteria_met, "approval_basis.criteria_met", issues);
  const evidenceRefs = stringList(basisRecord.evidence_refs, "approval_basis.evidence_refs", issues);

  if (decision === "approved_with_conditions" && conditions.length === 0) {
    issues.push("review.conditions is required when decision is approved_with_conditions");
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }

  return {
    agent_output: {
      title,
      summary,
      output_ref: outputRef,
      risk_level: riskLevel as RiskLevel
    },
    review: {
      reviewer,
      reviewed_at: reviewedAt,
      decision: decision as ReviewDecision,
      conditions,
      notes
    },
    approval_basis: {
      criteria_met: criteriaMet,
      evidence_refs: evidenceRefs
    }
  };
}

export function generateReceipt(input: ApprovalInput): ApprovalReceipt {
  const stablePayload = [
    input.agent_output.title,
    input.agent_output.output_ref,
    input.review.reviewer,
    input.review.reviewed_at,
    input.review.decision
  ].join("|");
  const digest = createHash("sha256").update(stablePayload).digest("hex").slice(0, 12);

  return {
    receipt_id: `aor-${digest}`,
    title: input.agent_output.title,
    output_ref: input.agent_output.output_ref,
    decision: input.review.decision,
    risk_level: input.agent_output.risk_level,
    reviewer: input.review.reviewer,
    reviewed_at: input.review.reviewed_at,
    summary: input.agent_output.summary,
    criteria_met: input.approval_basis.criteria_met,
    evidence_refs: input.approval_basis.evidence_refs,
    conditions: input.review.conditions ?? [],
    notes: input.review.notes,
    boundary: "Receipt generator only; no workflow routing."
  };
}

export function renderMarkdown(receipt: ApprovalReceipt): string {
  const lines = [
    `# Agent Output Approval Receipt: ${receipt.receipt_id}`,
    "",
    `- Title: ${receipt.title}`,
    `- Decision: ${receipt.decision}`,
    `- Risk level: ${receipt.risk_level}`,
    `- Reviewer: ${receipt.reviewer}`,
    `- Reviewed at: ${receipt.reviewed_at}`,
    `- Output reference: ${receipt.output_ref}`,
    "",
    "## Human-Readable Summary",
    receipt.summary,
    "",
    "## Approval Basis",
    ...receipt.criteria_met.map((criterion) => `- ${criterion}`),
    "",
    "## Evidence References",
    ...receipt.evidence_refs.map((reference) => `- ${reference}`),
    "",
    "## Conditions",
    ...(receipt.conditions.length > 0
      ? receipt.conditions.map((condition) => `- ${condition}`)
      : ["- None"]),
    "",
    "## Notes",
    receipt.notes ?? "None",
    "",
    "## Safe Public Boundary",
    receipt.boundary
  ];

  return `${lines.join("\n")}\n`;
}
