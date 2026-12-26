// Pemanggilan Gemini lewat REST. Kunci hanya ada di Secret Manager / .secret.local.
import { MISSION_TYPES } from "../shared/config.js";
import { THEMES, validateMission } from "./mission-logic.js";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

function buildBody(theme) {
  const limits = Object.entries(MISSION_TYPES).map(([k, v]) => `${k} (${v.min}-${v.max})`).join(", ");
  return {
    systemInstruction: { parts: [{ text:
      "Kamu menulis misi untuk game balap kart anak usia 6-12 tahun. Bahasa Indonesia sederhana, ceria, dan positif. " +
      "Dilarang: kekerasan, hal menakutkan, merek, orang nyata, data pribadi, tautan, ajakan melakukan sesuatu di luar game." }] },
    contents: [{ role: "user", parts: [{ text:
      `Buat satu misi bertema ${THEMES[theme]}. Pilih type dan target dari: ${limits}. ` +
      "title: maksimal 5 kata. story: satu kalimat, maksimal 18 kata. Jangan menulis angka di title maupun story. " +
      `Variasi: ${Math.random().toString(36).slice(2, 7)}` }] }],
    generationConfig: {
      temperature: 1, maxOutputTokens: 1024, responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT", required: ["type", "target", "title", "story"],
        properties: {
          type: { type: "STRING", enum: Object.keys(MISSION_TYPES) }, target: { type: "INTEGER" },
          title: { type: "STRING" }, story: { type: "STRING" },
        },
      },
    },
    safetySettings: ["HARASSMENT", "HATE_SPEECH", "SEXUALLY_EXPLICIT", "DANGEROUS_CONTENT"]
      .map((c) => ({ category: `HARM_CATEGORY_${c}`, threshold: "BLOCK_LOW_AND_ABOVE" })),
  };
}

/** Coba tiap model berurutan; null bila semuanya gagal (pemanggil memakai misi cadangan). */
export async function askGemini({ apiKey, models, theme, fetchFn = fetch, timeoutMs = 6000, log = console.warn }) {
  if (!apiKey || apiKey.length < 20) return null;
  for (const model of models) {
    try {
      const res = await fetchFn(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(buildBody(theme)),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) { log(`Gemini ${model}: HTTP ${res.status}`); continue; }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("") ?? "";
      const mission = validateMission(JSON.parse(text));
      if (mission) return mission;
      log(`Gemini ${model}: hasil tidak lolos validasi`);
    } catch (e) {
      log(`Gemini ${model}: ${e.name}`);
    }
  }
  return null;
}
