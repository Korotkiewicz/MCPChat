import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { ChatInput } from "./ChatInput";

function setup(overrides = {}) {
  const props = {
    value: "",
    onChange: vi.fn(),
    onSubmit: vi.fn(),
    onCancel: vi.fn(),
    loading: false,
    ...overrides,
  };
  render(<ChatInput {...props} />);
  return props;
}

describe("ChatInput", () => {
  it("disables Send when the input is empty", () => {
    setup({ value: "" });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("enables Send when there is input and it's not loading", () => {
    setup({ value: "hi" });
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
  });

  it("disables Send while loading, even with input", () => {
    setup({ value: "hi", loading: true });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("only enables Cancel while loading", () => {
    const { rerender } = render(
      <ChatInput value="" onChange={() => {}} onSubmit={() => {}} onCancel={() => {}} loading={false} />
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    rerender(<ChatInput value="" onChange={() => {}} onSubmit={() => {}} onCancel={() => {}} loading={true} />);
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  it("calls onSubmit when Send is clicked", async () => {
    const props = setup({ value: "hello" });
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("calls onSubmit on Enter but not on Shift+Enter", async () => {
    const props = setup({ value: "hello" });
    const textarea = screen.getByPlaceholderText("Type a message...");

    await userEvent.type(textarea, "{Enter}");
    expect(props.onSubmit).toHaveBeenCalledTimes(1);

    await userEvent.type(textarea, "{Shift>}{Enter}{/Shift}");
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when Cancel is clicked while loading", async () => {
    const props = setup({ loading: true });
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("calls onChange as the user types", async () => {
    const props = setup({ value: "" });
    await userEvent.type(screen.getByPlaceholderText("Type a message..."), "h");
    expect(props.onChange).toHaveBeenCalledWith("h");
  });
});
