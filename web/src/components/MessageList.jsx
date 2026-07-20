import { ChatMessage } from "./ChatMessage";
import { WelcomeMessage } from "./WelcomeMessage";

export function MessageList({ messages, loading }) {
  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      {messages.length === 0 && <WelcomeMessage />}
      {messages.map((m, i) => (
        <ChatMessage key={i} role={m.role} content={m.content} />
      ))}
      {loading && (
        <div className="flex justify-start">
          <div className="max-w-[80%] rounded-2xl bg-zinc-100 px-4 py-2 text-sm text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            Thinking...
          </div>
        </div>
      )}
    </div>
  );
}
