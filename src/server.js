import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import { tools, getToolByName } from "./tools.js";
import { chatWithOllama } from "./ollamaLoop.js";

const HTTP_PORT = process.env.PORT || 3939;

function buildMcpServer() {
  const server = new McpServer({ name: "mcp-chat-demo-server", version: "1.0.0" });
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema.shape },
      async (args) => {
        const result = await tool.handler(args ?? {});
        return { content: [{ type: "text", text: JSON.stringify(result) }] };
      }
    );
  }
  return server;
}

// A single Node process exposes the MCP server over the Streamable HTTP
// transport at POST/GET/DELETE /mcp. Every request gets its own McpServer +
// transport pair (stateless mode) since the tools have no per-session state.
const app = express();
app.use(express.json());

app.all("/mcp", async (req, res) => {
  const server = buildMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });
  res.on("close", () => {
    transport.close();
    server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.get("/health", (_req, res) => res.json({ ok: true }));

// Plain HTTP chat endpoint used by the web app. This is where Ollama is
// actually called — the MCP server owns that connection entirely; nothing
// outside this process ever talks to Ollama directly. Tool defs/execution
// come straight from tools.js (in-process), no self-directed MCP round-trip.
const chatToolDefs = tools.map((t) => ({
  name: t.name,
  description: t.description,
  jsonSchema: t.jsonSchema,
}));

app.post("/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body ?? {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Body must include a string 'message'" });
    }

    const messages = [...history, { role: "user", content: message }];
    const executeTool = async (name, args) => {
      const tool = getToolByName(name);
      if (!tool) throw new Error(`Unknown tool: ${name}`);
      return tool.handler(args ?? {});
    };

    const result = await chatWithOllama({ messages, tools: chatToolDefs, executeTool });
    res.json({ reply: result.reply, toolCalls: result.toolCalls, history: result.messages });
  } catch (err) {
    console.error("[mcp-server] /chat error:", err);
    res.status(500).json({ error: err.message });
  }
});

export function startServer(port = HTTP_PORT) {
  return app.listen(port, () => {
    console.error(`[mcp-server] Streamable HTTP endpoint on http://localhost:${port}/mcp`);
  });
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  startServer();
}
