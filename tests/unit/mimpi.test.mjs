import test from "node:test";
import assert from "node:assert/strict";
import { cleanSave, startSave } from "../../public/monster/js/systems/save.js";
import { SPECIES } from "../../public/monster/js/data/species.js";
test("markah mimpi tersimpan dan dibatasi", () => { const s = startSave({ sp: Object.keys(SPECIES)[0], name: "Bara", now: 1000 }); assert.equal(cleanSave({ ...s, prog: { ...s.prog, dream: 21 } }).prog.dream, 21); const { dream, ...old } = s.prog; assert.equal(dream, 0); assert.equal(cleanSave({ ...s, prog: old }).prog.dream, 0); assert.ok(cleanSave({ ...s, prog: { ...s.prog, dream: 1e9 } }).prog.dream <= 255); });
