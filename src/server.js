import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import express from "express";
import { tools, getToolByName } from "./tools.js";
import { chatWithOllama } from "./ollama.js";

const HTTP_PORT = process.env.PORT || 3939;

// --- MCP server (stdio transport) -----------------------------------------
// This is what MCP clients (e.g. src/client.js) connect to: it advertises
// the tools defined in tools.js and executes them on request.

const mcpServer = new McpServer({ name: "mcp-chat-demo-server", version: "1.0.0" });

for (const tool of tools) {
  mcpServer.registerTool(
    tool.name,
    { description: tool.description, inputSchema: tool.inputSchema.shape },
    async (args) => {
      const result = await tool.handler(args ?? {});
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    }
  );
}

async function startMcpStdioServer() {
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
  console.error("[mcp-server] listening on stdio");
}

// --- Plain HTTP /chat endpoint ---------------------------------------------
// A simple REST endpoint so you can chat with the model + tools without
// speaking the MCP protocol at all. It reuses the same tool implementations.

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.post("/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body ?? {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Body must include a string 'message'" });
    }

    const messages = [...history, { role: "user", content: message }];
    const { reply, messages: finalMessages, toolCalls } = await chatWithOllama({
      messages,
      tools,
      executeTool: async (name, args) => {
        const tool = getToolByName(name);
        if (!tool) throw new Error(`Unknown tool: ${name}`);
        return tool.handler(args);
      },
    });

    res.json({ reply, toolCalls, history: finalMessages });
  } catch (err) {
    console.error("[http /chat] error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

function startHttpServer() {
  app.listen(HTTP_PORT, () => {
    console.error(`[http-server] chat endpoint on http://localhost:${HTTP_PORT}/chat`);
  });
}

startHttpServer();
startMcpStdioServer();
