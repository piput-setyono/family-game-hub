// Registri game 3D: menyiapkan, menilai selesai, dan menghitung hasil. Semuanya fungsi murni.
import { motoTrack, raceRules } from "./moto.js";
import { kartTrack } from "./superkart.js";

export const G3 = { moto: raceRules(motoTrack), superkart: raceRules(kartTrack) };
