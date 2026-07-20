import test from "node:test";
import assert from "node:assert/strict";
import { tools, getToolByName } from "./tools.js";

test("all tools are registered with a name, description, and handler", () => {
  for (const tool of tools) {
    assert.equal(typeof tool.name, "string");
    assert.equal(typeof tool.description, "string");
    assert.equal(typeof tool.handler, "function");
  }
});

test("calculate evaluates basic expressions", async () => {
  const tool = getToolByName("calculate");
  const result = await tool.handler({ expression: "(4 + 5) * 2" });
  assert.equal(result.result, 18);
});

test("calculate rejects disallowed characters", async () => {
  const tool = getToolByName("calculate");
  await assert.rejects(() => tool.handler({ expression: "require('fs')" }));
});

test("calculate rejects expressions that don't evaluate to a finite number", async () => {
  const tool = getToolByName("calculate");
  await assert.rejects(() => tool.handler({ expression: "1 / 0" }));
});

test("get_current_time returns a valid ISO date", async () => {
  const tool = getToolByName("get_current_time");
  const result = await tool.handler();
  assert.ok(!Number.isNaN(Date.parse(result.iso)));
});

test("list_directory lists the project's src directory", async () => {
  const tool = getToolByName("list_directory");
  const result = await tool.handler({ dirPath: "src" });
  assert.ok(result.entries.some((e) => e.name === "tools.js"));
});

test("list_directory rejects paths that escape the working directory", async () => {
  const tool = getToolByName("list_directory");
  await assert.rejects(() => tool.handler({ dirPath: "../../../../../etc" }));
});

test("read_readme returns the root README content and answer-format instructions", async () => {
  const tool = getToolByName("read_readme");
  const result = await tool.handler({ file: "root" });
  assert.match(result.content, /# MCP Chat/);
  assert.match(result.REQUIRED_ANSWER_FORMAT, /MCP server/);
});

test("read_readme returns the web README when requested", async () => {
  const tool = getToolByName("read_readme");
  const result = await tool.handler({ file: "web" });
  assert.equal(result.file, "web");
  assert.ok(result.content.length > 0);
});
