import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { useChat } from "./useChat";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useChat", () => {
  it("does nothing when sending an empty message", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useChat());
    await act(async () => {
      await result.current.sendMessage();
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);
  });

  it("sends the message to /api/chat and appends the reply", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        reply: "Hi there",
        history: [{ role: "user", content: "hello" }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useChat());
    act(() => result.current.setInput("hello"));

    await act(async () => {
      await result.current.sendMessage();
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/chat", expect.objectContaining({ method: "POST" }));
    expect(result.current.messages).toEqual([
      { role: "user", content: "hello" },
      { role: "assistant", content: "Hi there" },
    ]);
    expect(result.current.input).toBe("");
    expect(result.current.loading).toBe(false);
  });

  it("shows an error message when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));

    const { result } = renderHook(() => useChat());
    act(() => result.current.setInput("hello"));

    await act(async () => {
      await result.current.sendMessage();
    });

    expect(result.current.messages[1].content).toMatch(/Error/);
    expect(result.current.loading).toBe(false);
  });

  it("cancelRequest aborts the in-flight fetch and stops loading", async () => {
    let capturedSignal;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url, opts) => {
        capturedSignal = opts.signal;
        return new Promise((_resolve, reject) => {
          opts.signal.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      })
    );

    const { result } = renderHook(() => useChat());
    act(() => result.current.setInput("hello"));

    act(() => {
      result.current.sendMessage();
    });

    await waitFor(() => expect(result.current.loading).toBe(true));

    act(() => {
      result.current.cancelRequest();
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(capturedSignal.aborted).toBe(true);
    // aborted requests don't produce an error bubble
    expect(result.current.messages).toEqual([{ role: "user", content: "hello" }]);
  });
});
