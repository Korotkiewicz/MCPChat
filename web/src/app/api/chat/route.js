const MCP_SERVER_CHAT_URL = process.env.MCP_SERVER_CHAT_URL || "http://localhost:3939/chat";

// Thin same-origin proxy: the browser only ever talks to this route, and
// this route only ever talks to the MCP server (never to Ollama directly —
// the MCP server owns that connection internally, see src/server.js).
export async function POST(request) {
  const body = await request.text();

  try {
    const res = await fetch(MCP_SERVER_CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const data = await res.json();
    return Response.json(data, { status: res.status });
  } catch (err) {
    console.error("[api/chat] error:", err);
    return Response.json({ error: err.message }, { status: 502 });
  }
}
