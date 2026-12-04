import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../lib/server/password";

test("password hashes verify against the original value", async () => {
  const hash = await hashPassword("CorrectHorse42!");
  assert.match(hash, /^scrypt\$16384\$8\$1\$/);
  assert.equal(await verifyPassword("CorrectHorse42!", hash), true);
  assert.equal(await verifyPassword("CorrectHorse43!", hash), false);
});

test("hashes use a unique salt per password", async () => {
  const first = await hashPassword("SamePassword42");
  const second = await hashPassword("SamePassword42");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("SamePassword42", first), true);
  assert.equal(await verifyPassword("SamePassword42", second), true);
});

test("malformed hashes are rejected without throwing", async () => {
  assert.equal(await verifyPassword("anything", ""), false);
  assert.equal(await verifyPassword("anything", "scrypt$bad"), false);
});
