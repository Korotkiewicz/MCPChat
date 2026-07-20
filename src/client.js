import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { chatWithOllama } from "./ollama.js";

async function main() {
  // 1. Connect to the MCP server (spawned as a child process over stdio).
  const transport = new StdioClientTransport({
    command: "node",
    args: ["src/server.js"],
  });
  const client = new Client({ name: "mcp-chat-client", version: "1.0.0" });
  await client.connect(transport);
  console.error("[client] connected to MCP server");

  // 2. Read available tools from the server.
  const { tools: mcpTools } = await client.listTools();
  console.error(
    "[client] tools:",
    mcpTools.map((t) => t.name).join(", ")
  );

  const tools = mcpTools.map((t) => ({
    name: t.name,
    description: t.description ?? "",
    jsonSchema: t.inputSchema,
  }));

  const executeTool = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    const textPart = result.content?.find((c) => c.type === "text");
    return textPart ? JSON.parse(textPart.text) : result.content;
  };

  const rl = readline.createInterface({ input: stdin, output: stdout });
  const history = [];

  console.log("MCP chat client ready. Type a message (or 'exit').\n");

  while (true) {
    const message = await rl.question("you> ");
    if (!message || message.trim().toLowerCase() === "exit") break;

    history.push({ role: "user", content: message });

    // 3-5. Send tool defs + history to the model, execute any requested
    // tool calls, and feed the results back until we get a final answer.
    const { reply, messages, toolCalls } = await chatWithOllama({
      messages: history,
      tools,
      executeTool,
    });

    history.length = 0;
    history.push(...messages);

    for (const call of toolCalls) {
      console.log(`  [tool] ${call.name}(${JSON.stringify(call.args)}) -> ${JSON.stringify(call.result)}`);
    }
    console.log(`bot> ${reply}\n`);
  }

  rl.close();
  await client.close();
}

main().catch((err) => {
  console.error("[client] fatal error:", err);
  process.exit(1);
});
