import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ChatMessage } from "./ChatMessage";

describe("ChatMessage", () => {
  it("renders the message content", () => {
    render(<ChatMessage role="user" content="Hello there" />);
    expect(screen.getByText("Hello there")).toBeInTheDocument();
  });

  it("aligns user messages to the right", () => {
    const { container } = render(<ChatMessage role="user" content="Hi" />);
    expect(container.firstChild).toHaveClass("justify-end");
  });

  it("aligns assistant messages to the left", () => {
    const { container } = render(<ChatMessage role="assistant" content="Hi" />);
    expect(container.firstChild).toHaveClass("justify-start");
  });
});
