import { readFileSync } from "node:fs";
export const loadRules = () => JSON.parse(readFileSync(new URL("../database.rules.json", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, ""));
