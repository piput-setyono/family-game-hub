import { initializeApp } from "firebase-admin/app";

// Di emulator, samakan nama database dengan yang dipakai klien dan security rules.
const dbEmulator = process.env.FUNCTIONS_EMULATOR === "true" && process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT;
if (dbEmulator) initializeApp({ projectId, databaseURL: `http://${dbEmulator}?ns=${projectId}-default-rtdb` });
else initializeApp();

export { createRoom, joinRoom, leaveRoom, claimHost, setGame, kickPlayer, cleanupRooms } from "./src/rooms.js";
export { startRace, submitEvents, finishRace, rematch, generateMission } from "./src/race.js";
export { faceTick, faceAsk, faceAnswer, faceHint, saveQuestion, deleteQuestion, draftQuestions } from "./src/face.js";
export { getLeaderboard } from "./src/match.js";
