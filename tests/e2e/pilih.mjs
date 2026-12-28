// Memilih permainan lewat katalog: kartu di beranda, lalu jenisnya di lobby.
import { CARDS, CARD_IDS } from "../../public/js/shared/catalog.js";
export function place(game, opts = {}) { for (const card of CARD_IDS) { const i = CARDS[card].play.findIndex((p) => p.game === game && Object.entries(p.set ?? {}).every(([k, v]) => (opts[k] ?? v) === v)); if (i >= 0) return { card, i, many: CARDS[card].play.length > 1, set: CARDS[card].play[i].set ?? {} }; } throw new Error(`game ${game} tidak ada di katalog`); }
const settle = (page, game, set) => page.waitForFunction(([g, s]) => { const d = window.__fk.room?.data; return d?.meta?.game === g && Object.entries(s).every(([k, v]) => d.options?.[k] === v); }, [game, set], { timeout: 20000 });
/** Buat room dari beranda. */
export async function create(page, game, opts) { const p = place(game, opts); await page.click(`[data-create=${p.card}]`); await page.waitForFunction(() => document.body.dataset.screen === "lobby" && window.__fk.room?.data.meta, null, { timeout: 30000 }); if (p.many) await page.click(`#playTabs [data-play="${p.i}"]`); await settle(page, game, p.set); return p; }
/** Ganti permainan di lobby. */
export async function switchTo(page, game, opts) { const p = place(game, opts); await page.click(`#gameTabs [data-card=${p.card}]`); if (p.many) { await page.waitForFunction((c) => document.querySelector(`#gameTabs [data-card=${c}]`)?.getAttribute("aria-pressed") === "true", p.card); await page.click(`#playTabs [data-play="${p.i}"]`); } await settle(page, game, p.set); return p; }
