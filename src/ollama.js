const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";
const MAX_TOOL_ROUNDS = 5;

function toOllamaTools(tools) {
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.jsonSchema,
    },
  }));
}

async function callOllama(messages, ollamaTools) {
  const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      tools: ollamaTools,
      stream: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`Ollama request failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.message;
}

/**
 * Runs a full tool-calling loop against Ollama: send messages + tool defs,
 * execute any requested tool calls, feed results back, repeat until the
 * model replies with plain text (or MAX_TOOL_ROUNDS is hit).
 */
export async function chatWithOllama({ messages, tools, executeTool }) {
  const ollamaTools = toOllamaTools(tools);
  const conversation = [...messages];
  const toolCalls = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const assistantMessage = await callOllama(conversation, ollamaTools);
    conversation.push(assistantMessage);

    if (!assistantMessage.tool_calls || assistantMessage.tool_calls.length === 0) {
      return { reply: assistantMessage.content, messages: conversation, toolCalls };
    }

    for (const call of assistantMessage.tool_calls) {
      const name = call.function.name;
      const args =
        typeof call.function.arguments === "string"
          ? JSON.parse(call.function.arguments)
          : call.function.arguments ?? {};

      let toolResult;
      try {
        toolResult = await executeTool(name, args);
      } catch (err) {
        toolResult = { error: err.message };
      }

      toolCalls.push({ name, args, result: toolResult });
      conversation.push({
        role: "tool",
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    reply: "Reached max tool-call rounds without a final answer.",
    messages: conversation,
    toolCalls,
  };
}
