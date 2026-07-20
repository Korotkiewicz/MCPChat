import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";

// Shared tool definitions used by both the MCP server (stdio) and the
// plain HTTP /chat endpoint, so the two surfaces stay in sync.

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const READMES = {
  root: path.join(PROJECT_ROOT, "README.md"),
  web: path.join(PROJECT_ROOT, "web", "README.md"),
};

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
  {
    name: "read_readme",
    description:
      "Read this project's README so you can explain how the app works, its architecture, or how to run it. " +
      "Use this whenever the user asks how the app/project works, what it does, or its setup. " +
      "When answering, structure the explanation into three sections: 'MCP server', 'Web app', and 'How they communicate'.",
    inputSchema: z.object({
      file: z
        .enum(["root", "web"])
        .default("root")
        .describe("Which README to read: 'root' for the main project README (architecture, setup), 'web' for the Next.js app's README"),
    }),
    jsonSchema: {
      type: "object",
      properties: {
        file: {
          type: "string",
          enum: ["root", "web"],
          description: "Which README to read: 'root' (main project README) or 'web' (Next.js app README)",
        },
      },
      additionalProperties: false,
    },
    handler: async ({ file = "root" }) => {
      const target = READMES[file] ?? READMES.root;
      const content = await fs.readFile(target, "utf-8");
      return {
        REQUIRED_ANSWER_FORMAT:
          "You MUST reply using exactly these three Markdown headings, in this order, and nothing else outside them: " +
          "## MCP server, ## Web app, ## How they communicate. " +
          "Under '## MCP server': what src/server.js exposes and the tools registered in tools.js. " +
          "Under '## Web app': what the Next.js app in web/ does (chat UI + its /api/chat route). " +
          "Under '## How they communicate': the API route is an MCP client that connects to the MCP server " +
          "over Streamable HTTP at /mcp, lists its tools, and calls them; the browser never talks to the MCP server directly.",
        file,
        content,
      };
    },
  },
];

export function getToolByName(name) {
  return tools.find((t) => t.name === name);
}
