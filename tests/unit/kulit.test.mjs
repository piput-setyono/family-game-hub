import test from "node:test";
import assert from "node:assert/strict";
import { FX_CYCLE, TRAIT_FX, ELEMENT_FX, fxAt, petMaterial } from "../../public/monster/js/entities/pet-material.js";
import { strongest } from "../../public/monster/js/systems/mood.js";
import { TRAITS } from "../../public/monster/js/data/traits.js";
import { SPECIES } from "../../public/monster/js/data/species.js";
test("kulit: elemen dan sifat menyala bergantian, tidak pernah bersamaan, dan ada jedanya", () => { let e = 0, s = 0, off = 0; for (let t = 0; t < FX_CYCLE; t += 0.05) { const [a, b] = fxAt(t); assert.ok(a >= 0 && a <= 1 && b >= 0 && b <= 1); assert.ok(!(a && b)); e += a > 0; s += b > 0; off += !a && !b; } assert.ok(e && s && off > 40); });
test("kulit: sifat terkuat adalah yang paling sering; seri berarti yang terakhir", () => { assert.equal(strongest([]), null); assert.equal(strongest(undefined), null); assert.equal(strongest(["ceria"]), "ceria"); assert.equal(strongest(["ceria", "tenang"]), "tenang"); assert.equal(strongest(["ceria", "ceria", "tenang"]), "ceria"); });
test("kulit: semua elemen dan sifat punya corak; corak hanya untuk bentuk dewasa", () => { assert.deepEqual(Object.keys(TRAIT_FX).sort(), Object.keys(TRAITS).sort()); for (const s of Object.values(SPECIES)) for (const e of s.elements) assert.ok(ELEMENT_FX[e]); assert.equal(petMaterial({}, { element: "fire" }).defines?.PET_FX, undefined); assert.equal(petMaterial({}, { element: "fire", ultimate: true }).defines.PET_FX, 1); });
