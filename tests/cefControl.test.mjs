import test from "node:test";
import assert from "node:assert/strict";
import { parseCefUi } from "../src/cefControl.ts";

test("cef-ui search requests are parsed, anything else ignored", () => {
  assert.deepEqual(parseCefUi({ action: "search", query: "  lofi beats " }), { action: "search", query: "lofi beats" });
  assert.equal(parseCefUi({ action: "search", query: "   " }), null);
  assert.equal(parseCefUi({ action: "delete", query: "x" }), null);
  assert.equal(parseCefUi("search"), null);
  assert.equal(parseCefUi(null), null);
  assert.equal(parseCefUi({ action: "search", query: "x".repeat(500) }).query.length, 200);
});
