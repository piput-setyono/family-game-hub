// Semua aksi permainan, dipanggil lewat call("nama", data).
import { connect, uid } from "../firebase/client.js";
import * as rooms from "./rooms.js";
import * as race from "./race.js";
import * as face from "./face.js";
import * as match from "./match.js";
import * as accounts from "./accounts.js";
import { nagaAct, getRecords } from "./naga.js";
import { g3Bots, g3Claim, g3Next, g3Put, g3Report } from "./g3.js";

const actions = { ...rooms, ...race, ...face, ...match, ...accounts, nagaAct, getRecords, g3Bots, g3Report, g3Claim, g3Next, g3Put };
export async function call(name, data = {}) {
  await connect();
  return actions[name](data, uid);
}
