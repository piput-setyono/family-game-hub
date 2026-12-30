// Registri game 3D: menyiapkan, menilai selesai, dan menghitung hasil. Semuanya fungsi murni.
import { motoTrack, raceRules } from "./moto.js";
import { kartTrack } from "./superkart.js";
import { skyRules } from "./sky.js";
import { runnerRules } from "./runner.js";
import { arenaRules } from "./arena.js";
import { trafficRules } from "./traffic.js";
import { trailTrack } from "./trail.js";
import { atletikRules } from "./atletik.js";
import { ninjaRules } from "./ninja.js";
import { hamsterRules } from "./hamster.js";
import { aimRules } from "./panah.js";
import { carromRules } from "./karambol.js";
import { hopRules } from "./petualang.js";
import { zumaRules } from "./zuma.js";
import { fortRules } from "./benteng.js";
import { stuntRules } from "./ekstrem.js";
import { sportRules } from "./olahraga.js";
import { rakitRules } from "./rakit.js";

export const G3 = { moto: raceRules(motoTrack), superkart: raceRules(kartTrack), sky: skyRules, runner: runnerRules, arena: arenaRules, traffic: trafficRules, trail: raceRules(trailTrack, (o) => `${o.track}-${o.laps}-${o.level}`), atletik: atletikRules, ninja: ninjaRules, hamster: hamsterRules, panah: aimRules, karambol: carromRules, petualang: hopRules, zuma: zumaRules, benteng: fortRules, ekstrem: stuntRules, olahraga: sportRules, rakit: rakitRules };
