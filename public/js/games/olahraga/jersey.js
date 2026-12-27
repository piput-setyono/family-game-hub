// Seragam tim: karakter dengan baju berwarna tim, untuk pemain sungguhan maupun komputer.
import { Actor } from "../../core/actor.js";
import { avatarLook, packAvatar, randomAvatar, unpackAvatar } from "../../core/avatar.js";
import { disposeMaterial, paletteMaterial } from "../../core/palette.js";
import { mulberry32 } from "../../shared/track.js";

export function teamActor(gltf, info, color) { const a = new Actor(gltf, info), c = a.char, old = c.material; c.material = paletteMaterial({ ...avatarLook(unpackAvatar(info.look)).colors, shirt: color }); c.root.traverse((o) => { if (o.isMesh) o.material = c.material; }); disposeMaterial(old); return a; }
export const botLook = (seed) => packAvatar(randomAvatar(mulberry32(seed)));
