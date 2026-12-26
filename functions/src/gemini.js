// Pemanggilan Gemini lewat REST. Kunci hanya ada di Secret Manager / .secret.local.
import { MISSION_TYPES } from "../shared/config.js";
import { THEMES, validateMission } from "./mission-logic.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

const SAFETY = ["HARASSMENT", "HATE_SPEECH", "SEXUALLY_EXPLICIT", "DANGEROUS_CONTENT"].map((c) => ({ category: `HARM_CATEGORY_${c}`, threshold: "BLOCK_LOW_AND_ABOVE" }));

/** Coba tiap model berurutan. `parse` memvalidasi hasil dan mengembalikan null bila tidak layak. */
export async function callGemini({ apiKey, models, system, prompt, schema, parse, fetchFn = fetch, timeoutMs = 6000, log = console.warn }) {
  if (!apiKey || apiKey.length < 20) return null;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], safetySettings: SAFETY,
    generationConfig: { temperature: 1, maxOutputTokens: 4096, responseMimeType: "application/json", responseSchema: schema },
  });
  for (const model of models) {
    try {
      const res = await fetchFn(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, body, signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) { log(`Gemini ${model}: HTTP ${res.status}`); continue; }
      const data = await res.json();
      const out = parse(JSON.parse(data?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? ""));
      if (out) return out;
      log(`Gemini ${model}: hasil tidak lolos validasi`);
    } catch (e) {
      log(`Gemini ${model}: ${e.name}`);
    }
  }
  return null;
}

/** Misi untuk Kart Racing; null berarti pemanggil memakai misi cadangan. */
export function askGemini({ theme, ...opts }) {
  const limits = Object.entries(MISSION_TYPES).map(([k, v]) => `${k} (${v.min}-${v.max})`).join(", ");
  return callGemini({
    ...opts, parse: validateMission,
    system: "Kamu menulis misi untuk game balap kart anak usia 6-12 tahun. Bahasa Indonesia sederhana, ceria, dan positif. " +
      "Dilarang: kekerasan, hal menakutkan, merek, orang nyata, data pribadi, tautan, ajakan melakukan sesuatu di luar game.",
    prompt: `Buat satu misi bertema ${THEMES[theme]}. Pilih type dan target dari: ${limits}. ` +
      "title: maksimal 5 kata. story: satu kalimat, maksimal 18 kata. Jangan menulis angka di title maupun story. " +
      `Variasi: ${Math.random().toString(36).slice(2, 7)}`,
    schema: {
      type: "OBJECT", required: ["type", "target", "title", "story"],
      properties: { type: { type: "STRING", enum: Object.keys(MISSION_TYPES) }, target: { type: "INTEGER" }, title: { type: "STRING" }, story: { type: "STRING" } },
    },
  });
}
