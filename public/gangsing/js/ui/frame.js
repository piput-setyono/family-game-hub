/** Bingkai nama dari toko hiasan; dipakai di kampung, Papan Hadir, dan kartu perkenalan. */
export function frameOn(node, id) { if ((node.dataset.bingkai ?? "") !== (id ?? "")) { if (id) node.dataset.bingkai = id; else delete node.dataset.bingkai; } return node; }
