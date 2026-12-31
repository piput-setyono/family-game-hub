// Moto Rush 3D: balapan motor. Adegan dan sesi dasarnya ada di games/common.
import { RaceScene } from "../common/race-scene.js";
import { RaceSession } from "../common/race-session.js";
import { preloadFiles } from "../common/session3d.js";
import { TRACKS, motoSpec, motoTrack } from "../../shared/moto.js";

const LAYOUT = { tilt: "steer", look: true, buttons: [
  { id: "left", label: "Kiri", icon: "◀", keys: ["ArrowLeft", "KeyA"], side: "left", big: true }, { id: "right", label: "Kanan", icon: "▶", keys: ["ArrowRight", "KeyD"], side: "left", big: true },
  { id: "reset", label: "Ulang", icon: "↩", keys: ["KeyR"] }, { id: "brake", label: "Rem", icon: "✋", keys: ["ArrowDown", "KeyS", "Space"] }, { id: "gas", label: "Gas", icon: "🔥", keys: ["ArrowUp", "KeyW"], big: true }] };
export const preload = () => preloadFiles(RaceScene.files("moto"));
export class GameSession extends RaceSession {
  constructor(room) { const { options } = room.data; super(room, { game: "moto", Scene: RaceScene, track: motoTrack(options.track), params: { theme: TRACKS[options.track]?.theme ?? options.track, seat: -0.5, wheel: 0.33, layout: LAYOUT, get spec() { return motoSpec(room.data.players[room.roster().find((p) => p.me)?.id]?.ride, options.kelas); } } }); }
}
