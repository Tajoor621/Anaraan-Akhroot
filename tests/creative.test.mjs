import { test } from "node:test";
import assert from "node:assert/strict";
import {
  templates,
  dimensions,
  hashText,
  smooth,
} from "../src/lib/creative.ts";
test("creative catalog has distinct image, motion and two-image morph choices", () => {
  assert.equal(templates.length, 18);
  assert.equal(new Set(templates.map((t) => t.id)).size, 18);
  assert.equal(templates.filter((t) => t.kind === "morph").length, 3);
  assert.ok(templates.some((t) => t.id === "comic-motion"));
  assert.ok(templates.some((t) => t.id === "fashion"));
  assert.ok(templates.some((t) => t.id === "botanical"));
});
test("output dimensions are even and bounded; deterministic design seeds and transition endpoints", () => {
  assert.deepEqual(dimensions("9:16", 720), [720, 1280]);
  assert.deepEqual(dimensions("16:9", 1080), [1080, 608]);
  assert.equal(dimensions("1:1", 2000)[0], 1080);
  assert.equal(hashText("design", 1), hashText("design", 1));
  assert.notEqual(hashText("design", 1), hashText("design", 2));
  assert.equal(smooth(-1), 0);
  assert.equal(smooth(0.5), 0.5);
  assert.equal(smooth(2), 1);
});
