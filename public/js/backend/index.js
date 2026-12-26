// Semua aksi permainan, dipanggil lewat call("nama", data).
import { connect, uid } from "../firebase/client.js";
import * as rooms from "./rooms.js";
import * as race from "./race.js";
import * as face from "./face.js";
import * as match from "./match.js";

const actions = { ...rooms, ...race, ...face, ...match };
export async function call(name, data = {}) {
  await connect();
  return actions[name](data, uid);
}
