import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MessageList } from "./MessageList";

describe("MessageList", () => {
  it("shows the welcome message when there are no messages", () => {
    render(<MessageList messages={[]} loading={false} />);
    expect(screen.getByText(/small local model/i)).toBeInTheDocument();
  });

  it("renders provided messages instead of the welcome message", () => {
    render(<MessageList messages={[{ role: "user", content: "Hi there" }]} loading={false} />);
    expect(screen.getByText("Hi there")).toBeInTheDocument();
    expect(screen.queryByText(/small local model/i)).not.toBeInTheDocument();
  });

  it("shows a thinking indicator while loading", () => {
    render(<MessageList messages={[]} loading={true} />);
    expect(screen.getByText("Thinking...")).toBeInTheDocument();
  });

  it("does not show the thinking indicator when not loading", () => {
    render(<MessageList messages={[]} loading={false} />);
    expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
  });
});
