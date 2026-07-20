import { withMcpClient, getCachedTools } from "@/lib/mcpClient";
import { chatWithOllama } from "@/lib/ollamaLoop";

export async function POST(request) {
  const { message, history = [] } = await request.json();

  if (!message || typeof message !== "string") {
    return Response.json({ error: "Body must include a string 'message'" }, { status: 400 });
  }

  try {
    const result = await withMcpClient(async (client) => {
      const mcpTools = await getCachedTools(client);
      const tools = mcpTools.map((t) => ({
        name: t.name,
        description: t.description ?? "",
        jsonSchema: t.inputSchema,
      }));

      const executeTool = async (name, args) => {
        const toolResult = await client.callTool({ name, arguments: args });
        const textPart = toolResult.content?.find((c) => c.type === "text");
        return textPart ? JSON.parse(textPart.text) : toolResult.content;
      };

      const messages = [...history, { role: "user", content: message }];
      return chatWithOllama({ messages, tools, executeTool });
    });

    return Response.json({
      reply: result.reply,
      toolCalls: result.toolCalls,
      history: result.messages,
    });
  } catch (err) {
    console.error("[api/chat] error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
