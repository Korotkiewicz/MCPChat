import { ChatMessage } from "./ChatMessage";

export const WELCOME_TEXT = `Hi! I'm a small local model connected to a few tools. You can ask me to:
• tell you the current time
• do arithmetic ("what is 12 * 7?")
• list files in a directory on the server
• explain how this app works ("how does this app work?")
...or just chat normally.`;

export function WelcomeMessage() {
  return <ChatMessage role="assistant" content={WELCOME_TEXT} />;
}
