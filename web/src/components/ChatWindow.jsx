"use client";

import { useChat } from "@/hooks/useChat";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";

export function ChatWindow() {
  const { messages, input, setInput, loading, sendMessage, cancelRequest } = useChat();

  return (
    <div className="flex h-[80vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">MCP Chat</h1>
      </header>

      <MessageList messages={messages} loading={loading} />

      <ChatInput
        value={input}
        onChange={setInput}
        onSubmit={sendMessage}
        onCancel={cancelRequest}
        loading={loading}
      />
    </div>
  );
}
