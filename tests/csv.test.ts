import assert from "node:assert/strict";
import test from "node:test";
import { csvCell } from "../lib/utils";

test("csv cells are quoted and escaped", () => {
  assert.equal(csvCell('He said "hello"'), '"He said ""hello"""');
  assert.equal(csvCell("plain"), '"plain"');
});

test("csv cells neutralize spreadsheet formula injection", () => {
  for (const dangerous of ["=SUM(A1:A2)", "+1+1", "-2+3", "@cmd", "\tvalue", "\rvalue"]) {
    const cell = csvCell(dangerous);
    assert.ok(cell.startsWith('"\'') || cell.startsWith('"'), `expected a prefixed cell for ${dangerous}`);
    assert.ok(!/^"[=+\-@\t\r]/.test(cell), `formula was not neutralized: ${cell}`);
  }
});
