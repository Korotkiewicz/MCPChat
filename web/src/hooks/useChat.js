"use client";

import { useCallback, useRef, useState } from "react";

const DEFAULT_ENDPOINT = "/api/chat";

/**
 * Owns the chat conversation state and talks to the /api/chat route.
 * `messages` is what's rendered; `history` is the full MCP/Ollama
 * conversation (including tool calls/results) sent back on each request.
 */
export function useChat({ endpoint = DEFAULT_ENDPOINT } = {}) {
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  const sendMessage = useCallback(async () => {
    const message = input.trim();
    if (!message || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
        signal: controller.signal,
      });

      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data = await res.json();

      setHistory(data.history ?? []);
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      if (err.name !== "AbortError") {
        setMessages((prev) => [...prev, { role: "assistant", content: `Error: ${err.message}` }]);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [input, loading, history, endpoint]);

  const cancelRequest = useCallback(() => {
    abortRef.current?.abort();
    setLoading(false);
  }, []);

  return { messages, input, setInput, loading, sendMessage, cancelRequest };
}
