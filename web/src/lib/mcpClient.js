import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const MCP_SERVER_URL = process.env.MCP_SERVER_URL || "http://localhost:3939/mcp";
const TOOLS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let cachedTools = null;
let cachedAt = 0;

/**
 * Opens a short-lived MCP connection (stateless server, so one per request
 * is cheap), runs `fn(client)`, and always closes the connection after.
 */
export async function withMcpClient(fn) {
  const transport = new StreamableHTTPClientTransport(new URL(MCP_SERVER_URL));
  const client = new Client({ name: "mcp-chat-web", version: "1.0.0" });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

/**
 * Returns the MCP server's tool list, cached in memory for TOOLS_CACHE_TTL_MS
 * so we don't re-fetch it on every chat request. Cache lives for the life of
 * the Node process and is shared across requests.
 */
export async function getCachedTools(client) {
  const isStale = Date.now() - cachedAt > TOOLS_CACHE_TTL_MS;
  if (!cachedTools || isStale) {
    const { tools } = await client.listTools();
    cachedTools = tools;
    cachedAt = Date.now();
  }
  return cachedTools;
}
