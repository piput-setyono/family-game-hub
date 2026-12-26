import { initializeApp } from "firebase-admin/app";

initializeApp();

export { createRoom, joinRoom, leaveRoom, claimHost, cleanupRooms } from "./src/rooms.js";
export { startRace, submitEvents, finishRace, rematch, generateMission } from "./src/race.js";
