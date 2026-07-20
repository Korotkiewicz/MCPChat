import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { startServer } from "./server.js";

async function withServer(fn) {
  const server = startServer(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  try {
    await fn(`http://localhost:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("GET /health responds ok", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    assert.deepEqual(await res.json(), { ok: true });
  });
});

test("MCP server exposes tools and executes calculate over Streamable HTTP", async () => {
  await withServer(async (baseUrl) => {
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    const client = new Client({ name: "test-client", version: "1.0.0" });
    await client.connect(transport);

    const { tools } = await client.listTools();
    assert.ok(tools.some((t) => t.name === "calculate"));
    assert.ok(tools.some((t) => t.name === "read_readme"));

    const result = await client.callTool({ name: "calculate", arguments: { expression: "6 * 7" } });
    const parsed = JSON.parse(result.content[0].text);
    assert.equal(parsed.result, 42);

    await client.close();
  });
});

test("POST /chat requires a string 'message'", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
  });
});
