import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";

// Shared tool definitions used by both the MCP server (stdio) and the
// plain HTTP /chat endpoint, so the two surfaces stay in sync.

function safeEvaluateArithmetic(expression) {
  if (!/^[\d\s+\-*/().]+$/.test(expression)) {
    throw new Error("Expression contains disallowed characters");
  }
  // eslint-disable-next-line no-new-func
  const result = Function(`"use strict"; return (${expression});`)();
  if (typeof result !== "number" || !Number.isFinite(result)) {
    throw new Error("Expression did not evaluate to a finite number");
  }
  return result;
}

export const tools = [
  {
    name: "get_current_time",
    description: "Get the current date and time on the server.",
    inputSchema: z.object({}),
    jsonSchema: { type: "object", properties: {}, additionalProperties: false },
    handler: async () => ({
      iso: new Date().toISOString(),
      readable: new Date().toString(),
    }),
  },
  {
    name: "calculate",
    description:
      "Evaluate a basic arithmetic expression (+, -, *, /, parentheses). Example: '(4 + 5) * 2'.",
    inputSchema: z.object({
      expression: z.string().describe("Arithmetic expression to evaluate"),
    }),
    jsonSchema: {
      type: "object",
      properties: {
        expression: { type: "string", description: "Arithmetic expression to evaluate" },
      },
      required: ["expression"],
      additionalProperties: false,
    },
    handler: async ({ expression }) => ({ expression, result: safeEvaluateArithmetic(expression) }),
  },
  {
    name: "list_directory",
    description: "List files and folders inside a directory relative to the server's working directory.",
    inputSchema: z.object({
      dirPath: z.string().default(".").describe("Directory path, relative to the server cwd"),
    }),
    jsonSchema: {
      type: "object",
      properties: {
        dirPath: { type: "string", description: "Directory path, relative to the server cwd" },
      },
      additionalProperties: false,
    },
    handler: async ({ dirPath = "." }) => {
      const target = path.resolve(process.cwd(), dirPath);
      if (!target.startsWith(process.cwd())) {
        throw new Error("Path escapes the server working directory");
      }
      const entries = await fs.readdir(target, { withFileTypes: true });
      return {
        dirPath,
        entries: entries.map((e) => ({ name: e.name, type: e.isDirectory() ? "dir" : "file" })),
      };
    },
  },
];

export function getToolByName(name) {
  return tools.find((t) => t.name === name);
}
