# MCP Chat

A React/Next.js web app that gives you a browser chat UI for an LLM running
on the server (via [Ollama](https://ollama.com)), with the model able to call
tools exposed by a Node MCP server.

Under the hood, the web app:

1. Connects to the MCP server ([src/server.js](src/server.js)) over the Streamable HTTP transport.
2. Reads its available tools.
3. Sends those tool definitions to a small local model via Ollama.
4. Executes any tool calls the model requests, via the MCP server.
5. Feeds the tool results back to the model and returns the final reply.

## Architecture

```
 browser                Next.js server                    other processes
┌────────┐  fetch   ┌──────────────────┐   MCP (Streamable HTTP,   ┌─────────────┐
│  page  │ ───────▶ │  /api/chat route │ ────  POST :3939/mcp  ──▶ │ src/server.js│
└────────┘  same-   │  (route.js)      │       (list/call tools)   │ (MCP server) │
            origin   │                  │                          └─────────────┘
                     │                  │   plain HTTP (not MCP),
                     │                  │   POST :11434/api/chat
                     │                  │ ────────────────────────▶ ┌─────────────┐
                     └──────────────────┘                           │   Ollama    │
                                                                     │  (the LLM)  │
                                                                     └─────────────┘
```

**The MCP server and Ollama never talk to each other directly — neither one even knows the other exists.** They're two independent processes, each with no dependency on the other:

- `src/server.js` is a pure MCP server. It only speaks the MCP protocol and only knows about `tools.js`. It has no Ollama client code, no knowledge of the model, nothing.
- Ollama is a separate daemon (`ollama serve`, port `11434`) that only knows how to run a model and answer plain HTTP chat-completion requests. It has no idea tools or an MCP server exist.

The only thing that talks to **both** is the Next.js `/api/chat` route ([web/src/app/api/chat/route.js](web/src/app/api/chat/route.js)), which holds two separate HTTP connections and shuttles data between them:

1. It connects to `src/server.js` over MCP ([web/src/lib/mcpClient.js](web/src/lib/mcpClient.js)) to `listTools()` and later `callTool()`.
2. It POSTs to Ollama's `/api/chat` ([web/src/lib/ollamaLoop.js](web/src/lib/ollamaLoop.js)) with the conversation *and* the tool definitions it got from MCP, formatted the way Ollama expects (`{type: "function", function: {...}}`).
3. When Ollama's response includes `tool_calls`, the route calls the corresponding tool back over MCP (step 1's connection), and sends the result back to Ollama as a `role: "tool"` message — looping until Ollama replies with plain text.

So Ollama only ever sees tool *definitions* and tool *results* as plain JSON in the chat messages — it never calls MCP itself, and the MCP server never calls Ollama itself. The API route is the sole bridge.

## Available tools

Defined in [src/tools.js](src/tools.js), exposed to the model via the MCP server:

- `get_current_time` — current server date/time.
- `calculate` — evaluates a basic arithmetic expression.
- `list_directory` — lists files/folders relative to the server's working directory.
- `read_readme` — reads this README (or `web/README.md`), so the model can explain how the app works, its architecture, or how to run it.

## Setup

```bash
npm install
cd web && npm install && cd ..

# install Ollama (macOS): https://ollama.com/download
brew install ollama
ollama serve &                # starts the Ollama daemon on :11434
ollama pull llama3.2:3b       # small model with tool-calling support
```

Other small tool-capable models that work too: `qwen2.5:3b`, `mistral-nemo`.
Override with `OLLAMA_MODEL=qwen2.5:3b`.

## Run the MCP server

```bash
npm run server
```

Starts the MCP server on `http://localhost:3939/mcp` (Streamable HTTP transport).

## Run the web chat

```bash
cd web && npm run dev
```

Open `http://localhost:3000`. The page posts to its own `/api/chat` route,
which connects to the MCP server, lists tools, and runs the Ollama loop.
Requires `npm run server` (above) and Ollama to be running.

## Files

- [src/tools.js](src/tools.js) — tool definitions/handlers, registered on the MCP server.
- [src/server.js](src/server.js) — the MCP server (Streamable HTTP transport, `/mcp`).
- [web/src/app/page.js](web/src/app/page.js) — top-level page, renders `ChatWindow`.
- [web/src/app/api/chat/route.js](web/src/app/api/chat/route.js) — Next.js API route: MCP client + Ollama loop, server-side.
- [web/src/lib/mcpClient.js](web/src/lib/mcpClient.js) / [web/src/lib/ollamaLoop.js](web/src/lib/ollamaLoop.js) — the web app's MCP-connect and tool-calling-loop logic.
- [web/src/hooks/useChat.js](web/src/hooks/useChat.js) — conversation state + `/api/chat` calls, used by `ChatWindow`.
- [web/src/components/ChatWindow.jsx](web/src/components/ChatWindow.jsx) — assembles the chat UI from `MessageList` + `ChatInput`.
- [web/src/components/MessageList.jsx](web/src/components/MessageList.jsx) / [ChatMessage.jsx](web/src/components/ChatMessage.jsx) / [WelcomeMessage.jsx](web/src/components/WelcomeMessage.jsx) — message history rendering.
- [web/src/components/ChatInput.jsx](web/src/components/ChatInput.jsx) — the textarea + Send/Cancel form.

## Testing

```bash
npm test              # MCP server + tools (Node's built-in test runner)
cd web && npm test     # React components + useChat hook (Vitest + Testing Library)
```

- [src/tools.test.js](src/tools.test.js) / [src/server.test.js](src/server.test.js) — tool handlers, and an integration test that spins up the MCP server on an ephemeral port and talks to it over real Streamable HTTP.
- `web/src/**/*.test.jsx` / `*.test.js` — component and hook tests, colocated with the code they test.

## Environment variables

- `OLLAMA_HOST` (default `http://localhost:11434`)
- `OLLAMA_MODEL` (default `llama3.2:3b`)
- `PORT` (default `3939`) — MCP server port.
- `MCP_SERVER_URL` (default `http://localhost:3939/mcp`) — used by `web/`'s `/api/chat` route.
