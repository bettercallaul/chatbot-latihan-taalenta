import assert from "node:assert/strict";
import test from "node:test";
import { accountProgress, answerXP, sessionXP } from "../src/lib/xp.ts";

test("legacy profiles start at zero and each threshold advances exactly once", () => {
  assert.equal(accountProgress().remaining, 100);
  for (const [i, xp] of [100, 250, 500, 1000, 2000, 3500].entries()) {
    assert.equal(accountProgress(xp - 1).level, i + 1);
    assert.equal(accountProgress(xp).level, i + 2);
  }
  assert.equal(accountProgress(325).percent, 30);
  assert.equal(accountProgress(5000).percent, 100);
  assert.equal(accountProgress(5000).remaining, 0);
});

test("answers and resolved mistakes earn XP without penalties", () => {
  assert.equal(answerXP("benar", 2), 20);
  assert.equal(answerXP("kurang", 0), 5);
  assert.equal(answerXP("salah", 0), 0);
  assert.equal(answerXP("bukan_jawaban", 1), 0);
});

test("session bonus requires a graded answer and cannot repeat", () => {
  assert.equal(sessionXP({}), 0);
  assert.equal(sessionXP({ hasAnswer: true }), 20);
  assert.equal(sessionXP({ hasAnswer: true, bonusPaid: true }), 0);
});
