import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import { tools } from "./tools.js";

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

export function startServer(port = HTTP_PORT) {
  return app.listen(port, () => {
    console.error(`[mcp-server] Streamable HTTP endpoint on http://localhost:${port}/mcp`);
  });
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  startServer();
}
