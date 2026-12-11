import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const reviewPrompt = readFileSync(
  new URL("../prompts/review-plan.md", import.meta.url),
  "utf8",
);
const reviewerAgent = readFileSync(
  new URL("../agents/plan-reviewer.md", import.meta.url),
  "utf8",
);

test("the review template requires plain step titles", () => {
  assert.match(reviewPrompt, /plain imperative title/i);
  assert.match(reviewPrompt, /only name/i);
});

test("the reviewer runs the presentation check", () => {
  assert.match(reviewerAgent, /Presentation check/i);
  assert.match(reviewerAgent, /identified only by a code/i);
  assert.match(reviewerAgent, /Step names use codes/i);
});
