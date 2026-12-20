#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import {
  ValidationError,
  generateReceipt,
  parseApprovalInput,
  renderMarkdown
} from "./receipt.js";

interface CliOptions {
  inputPath: string;
  format: "json" | "markdown";
}

function usage(): string {
  return [
    "Usage: agent-output-approval-receipt <input.json> [--format json|markdown]",
    "",
    "Generates a local receipt for human-reviewed AI output."
  ].join("\n");
}

function parseArgs(argv: string[]): CliOptions {
  const args = [...argv];
  const inputPath = args.shift();
  let format: "json" | "markdown" = "json";

  if (!inputPath || inputPath === "--help" || inputPath === "-h") {
    throw new ValidationError([usage()]);
  }

  while (args.length > 0) {
    const arg = args.shift();
    if (arg === "--format") {
      const value = args.shift();
      if (value !== "json" && value !== "markdown") {
        throw new ValidationError(["--format must be either json or markdown"]);
      }
      format = value;
      continue;
    }
    throw new ValidationError([`unknown argument: ${arg}`]);
  }

  return { inputPath, format };
}

export function run(argv: string[]): number {
  try {
    const options = parseArgs(argv);
    const raw = JSON.parse(readFileSync(options.inputPath, "utf8")) as unknown;
    const input = parseApprovalInput(raw);
    const receipt = generateReceipt(input);
    const output =
      options.format === "markdown" ? renderMarkdown(receipt) : `${JSON.stringify(receipt, null, 2)}\n`;
    process.stdout.write(output);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const issues = error instanceof ValidationError ? error.issues : [message];
    process.stderr.write(
      `${JSON.stringify({ error: { type: error instanceof Error ? error.name : "Error", issues } }, null, 2)}\n`
    );
    return 2;
  }
}

if (basename(process.argv[1] ?? "") === "cli.js") {
  process.exitCode = run(process.argv.slice(2));
}
