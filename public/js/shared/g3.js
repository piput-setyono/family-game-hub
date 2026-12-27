// Registri game 3D: menyiapkan, menilai selesai, dan menghitung hasil. Semuanya fungsi murni.
import { motoTrack, raceRules } from "./moto.js";
import { kartTrack } from "./superkart.js";
import { skyRules } from "./sky.js";
import { runnerRules } from "./runner.js";
import { arenaRules } from "./arena.js";
import { trafficRules } from "./traffic.js";

export const G3 = { moto: raceRules(motoTrack), superkart: raceRules(kartTrack), sky: skyRules, runner: runnerRules, arena: arenaRules, traffic: trafficRules };
