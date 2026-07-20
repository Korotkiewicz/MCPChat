# MCP Chat

A small Node.js demo that:

1. Connects to a Node MCP server ([src/server.js](src/server.js)).
2. Reads its available tools.
3. Sends those tool definitions to a small local model via [Ollama](https://ollama.com).
4. Executes any tool calls the model requests.
5. Feeds the tool results back to the model and returns the final reply.

## Setup

```bash
npm install

# install Ollama (macOS): https://ollama.com/download
brew install ollama
ollama serve &                # starts the Ollama daemon on :11434
ollama pull llama3.2:3b       # small model with tool-calling support
```

Other small tool-capable models that work too: `qwen2.5:3b`, `mistral-nemo`.
Override with `OLLAMA_MODEL=qwen2.5:3b`.

## Run the interactive chat client

```bash
npm run client
```

This spawns `src/server.js` as an MCP server over stdio, lists its tools
(`get_current_time`, `calculate`, `list_directory`), and starts a REPL. Every
message is sent to Ollama along with the tool definitions; any tool calls the
model makes are executed against the MCP server and the results are sent
back to the model automatically.

## Chat over plain HTTP

`src/server.js` also starts a small Express server (default port `3939`)
with a `/chat` endpoint that does the same tool-calling loop directly,
without going through the MCP client:

```bash
npm run server

curl -X POST http://localhost:3939/chat \
  -H 'Content-Type: application/json' \
  -d '{"message": "What time is it, and what is 12 * 7?"}'
```

Pass back `history` from a previous response to continue the conversation:

```bash
curl -X POST http://localhost:3939/chat \
  -H 'Content-Type: application/json' \
  -d '{"message": "and divide that by 4", "history": [...]}'
```

## Files

- [src/tools.js](src/tools.js) — tool definitions/handlers shared by both the MCP server and the HTTP endpoint.
- [src/server.js](src/server.js) — MCP server (stdio transport) + HTTP `/chat` endpoint.
- [src/ollama.js](src/ollama.js) — talks to Ollama's `/api/chat`, runs the tool-call loop.
- [src/client.js](src/client.js) — CLI chat client that connects to the MCP server.

## Environment variables

- `OLLAMA_HOST` (default `http://localhost:11434`)
- `OLLAMA_MODEL` (default `llama3.2:3b`)
- `PORT` (default `3939`) — HTTP server port.
