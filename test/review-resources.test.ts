import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const reviewPrompt = readFileSync(
  new URL("../prompts/plan-review.md", import.meta.url),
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

// The rounds run detached so that an interrupted wait cannot kill the reviewer.
// A foreground resume is bound to the caller's tool-call abort signal, and its
// stopped result reaches the model as a bare `No output.`. Anchors are the step
// headings, so the assertion survives rewording inside the section.
test("every review round resumes the reviewer detached and waits for it", () => {
  const start = reviewPrompt.indexOf("Review rounds:");
  const end = reviewPrompt.indexOf("A valid answer starts");
  assert.ok(start !== -1 && end > start, "review-rounds section not found");
  const rounds = reviewPrompt.slice(start, end);

  assert.match(rounds, /resume["\s\S]*run_in_background: true/);
  assert.match(
    rounds,
    /get_subagent_result\(\{ agent_id: "<id>", wait: true \}\)/,
    "the rounds section does not wait for the reviewer by id",
  );
  assert.doesNotMatch(
    reviewPrompt,
    /run_in_background: false/,
    "a round runs in the foreground again",
  );
});
