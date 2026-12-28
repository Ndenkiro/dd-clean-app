// Leistungsarten, Raumtypen und Aufgaben – aus dem Prototyp übernommen.
// Aufgabe "AUEG|Text": A = Airbnb/Hotel, U = Unterhalt wöchentlich, E = Endreinigung, G = Grundreinigung

export type Service = "airbnb" | "weekly" | "final" | "deep";
export type PropertyType = "apartment" | "house" | "studio" | "room" | "office" | "industry";
export type RoomKey = "bedroom" | "bath" | "wc" | "kitchen" | "living" | "hall" | "stairs" | "balcony" | "cellar" | "windows" | "office" | "meeting" | "production";
export type RoomCounts = Partial<Record<RoomKey, number>>;

const CODE: Record<Service, string> = { airbnb: "A", weekly: "U", final: "E", deep: "G" };

export const SERVICES: Record<Service, { name: string; short: string; desc: string }> = {
  airbnb: { name: "Airbnb / Hotel-Wechsel", short: "Airbnb/Hotel", desc: "Gästewechsel, Wäsche, Nachfüllen" },
  weekly: { name: "Unterhaltsreinigung", short: "Unterhalt", desc: "Regelmäßige Reinigung Wohnung, Büro, Gewerbe" },
  final: { name: "Endreinigung", short: "Endreinigung", desc: "Auszug / Wohnungsübergabe" },
  deep: { name: "Grundreinigung", short: "Grundreinigung", desc: "Intensiv: Kalk, Fugen, Schränke innen" },
};

export const ROOMS: Record<RoomKey, { name: string; icon: string; max: number; toggle?: boolean; items: string[] }> = {
  bedroom: { name: "Schlafzimmer", icon: "🛏️", max: 8, items: [
    "A|Bettwäsche & Kissenbezüge wechseln", "AU|Bett einwandfrei & ordentlich machen", "AUEG|Alle Oberflächen & Nachttische entstauben",
    "A|Unter dem Bett & in Schränken prüfen (Fundsachen)", "EG|Schränke innen & außen auswischen", "EG|Heizkörper, Türen & Fußleisten abwischen",
    "AUEG|Spiegel & Türgriffe reinigen", "AUEG|Boden saugen und feucht wischen"] },
  bath: { name: "Badezimmer", icon: "🚿", max: 5, items: [
    "AUEG|Dusche / Badewanne & Glaswand desinfizieren", "AUEG|Waschbecken & Armaturen reinigen / entkalken", "AUEG|WC desinfizieren (Becken, Sitz, Spültaste)",
    "AUEG|Spiegel streifenfrei reinigen", "A|Handtücher & Duschvorleger austauschen", "AU|Mülleimer leeren und desinfizieren",
    "A|Toilettenpapier & Seife auffüllen", "EG|Fliesen & Fugen entkalken", "EG|Spiegelschrank & Schränke innen reinigen", "G|Abflüsse reinigen",
    "AUEG|Boden feucht wischen"] },
  wc: { name: "Gäste-WC", icon: "🚽", max: 3, items: [
    "AUEG|WC desinfizieren (Becken, Sitz, Spültaste)", "AUEG|Waschbecken & Armaturen reinigen", "AUEG|Spiegel streifenfrei reinigen",
    "A|Toilettenpapier & Seife auffüllen", "EG|Fliesen entkalken", "AUEG|Boden feucht wischen"] },
  kitchen: { name: "Küche & Essbereich", icon: "🍳", max: 2, items: [
    "AUEG|Kochfeld reinigen und entfetten", "AUEG|Mikrowelle innen & außen reinigen", "A|Kühlschrank leeren und desinfizieren",
    "EG|Kühlschrank & Gefrierfach abtauen und reinigen", "AUEG|Spüle, Wasserhahn & Arbeitsplatte reinigen", "A|Spülmaschine ausräumen & Geschirr wegräumen",
    "AG|Kaffeemaschine & Wasserkocher entkalken/reinigen", "EG|Backofen innen & Bleche reinigen", "EG|Dunstabzugshaube & Filter entfetten",
    "EG|Küchenschränke innen & außen auswischen", "A|Schwamm & Geschirrtuch austauschen", "AU|Mülleimer leeren & neuen Müllbeutel einsetzen",
    "AUEG|Boden feucht wischen"] },
  living: { name: "Wohnzimmer", icon: "🛋️", max: 3, items: [
    "AUEG|TV-Möbel, Tische & Regale entstauben", "AUG|Sofa absaugen / ausklopfen & Kissen richten", "AUG|Fernbedienungen & Lichtschalter reinigen",
    "EG|Heizkörper, Türen & Fußleisten abwischen", "A|Glühbirnen & Geräte auf Funktion prüfen", "AUEG|Boden saugen und feucht wischen",
    "AU|Müll entsorgen (Mülltrennung beachten)", "AUEG|Raum während der Reinigung lüften"] },
  hall: { name: "Flur & Eingang", icon: "🚪", max: 3, items: [
    "AUEG|Garderobe & Ablagen entstauben", "AUEG|Eingangstür & Türgriffe reinigen", "EG|Lichtschalter & Fußleisten abwischen",
    "A|Schlüssel & Gästemappe prüfen", "AUEG|Boden saugen und feucht wischen"] },
  stairs: { name: "Treppe / Treppenhaus", icon: "🪜", max: 3, items: [
    "AUEG|Stufen saugen & feucht wischen", "AUEG|Geländer & Handlauf abwischen", "EG|Fußleisten & Wandflächen abwischen"] },
  balcony: { name: "Balkon / Terrasse", icon: "🌿", max: 3, items: [
    "AUEG|Boden fegen & Blätter/Schmutz entfernen", "AUG|Gartenmöbel / Tisch & Stühle abwischen", "A|Aschenbecher leeren (falls erlaubt)",
    "AUEG|Balkonglastür / Scheibe reinigen", "EG|Geländer & Abfluss reinigen"] },
  cellar: { name: "Keller / Abstellraum", icon: "📦", max: 3, items: [
    "AUEG|Boden fegen & feucht wischen", "EG|Regale & Ablagen auswischen", "EG|Spinnweben entfernen"] },
  office: { name: "Büroraum / Arbeitsplatz", icon: "💼", max: 30, items: [
    "AUEG|Papierkörbe leeren & Müllbeutel wechseln", "AUEG|Schreibtische (freie Flächen) feucht abwischen", "AUEG|Telefone, Tastaturen & Lichtschalter desinfizieren",
    "AUEG|Türen, Türgriffe & Glaseinsätze reinigen", "AUG|Fensterbänke & Regale entstauben", "EG|Schränke & Rollcontainer außen abwischen",
    "EG|Heizkörper & Fußleisten abwischen", "AUEG|Boden saugen bzw. feucht wischen"] },
  meeting: { name: "Besprechungsraum / Empfang", icon: "🗂️", max: 10, items: [
    "AUEG|Tische & Stühle abwischen, Stühle ausrichten", "AUEG|Geschirr abräumen", "AUEG|Whiteboard / Bildschirm reinigen",
    "AUEG|Empfangstresen & Theke reinigen", "AUEG|Glastüren & Trennwände von Fingerabdrücken befreien", "AUEG|Boden saugen bzw. feucht wischen"] },
  production: { name: "Halle / Produktion / Lager", icon: "🏭", max: 10, items: [
    "AUEG|Verkehrs- und Laufwege kehren bzw. maschinell reinigen", "AUEG|Abfallbehälter leeren & Wertstoffe trennen",
    "UEG|Sozial- und Pausenbereiche reinigen", "EG|Maschinenumfeld (ohne Maschinen) reinigen", "EG|Regale, Rolltore & Ablagen entstauben",
    "G|Öl- und Fettflecken mit Industriereiniger entfernen", "EG|Spinnweben & Staub in Höhen entfernen (soweit erreichbar)", "AUEG|Bodenmarkierungen sauber halten"] },
  windows: { name: "Fenster & Glasflächen", icon: "🪟", max: 1, toggle: true, items: [
    "AU|Fingerabdrücke von Scheiben & Glas reinigen", "AUEG|Fensterbänke & Rollos/Jalousien entstauben",
    "AEG|Fensterfronten streifenfrei reinigen (innen/außen)", "EG|Fensterrahmen & Dichtungen reinigen"] },
};

export const ROOM_ORDER: RoomKey[] = ["bedroom", "bath", "wc", "kitchen", "living", "hall", "stairs", "balcony", "cellar", "office", "meeting", "production", "windows"];

export const PROPERTY_TYPES: Record<PropertyType, { name: string; icon: string; desc: string; preset: RoomCounts }> = {
  apartment: { name: "Wohnung", icon: "🏢", desc: "2 Zi., Küche, Bad", preset: { bedroom: 2, bath: 1, kitchen: 1, living: 1, hall: 1, balcony: 1, windows: 1 } },
  house: { name: "Haus", icon: "🏠", desc: "3 Zi., 2 Bäder, Treppe", preset: { bedroom: 3, bath: 2, wc: 1, kitchen: 1, living: 1, hall: 1, stairs: 1, balcony: 1, cellar: 1, windows: 1 } },
  studio: { name: "Apartment / Studio", icon: "🛋️", desc: "1 Zi. mit Küche", preset: { bedroom: 1, bath: 1, kitchen: 1, hall: 1, windows: 1 } },
  room: { name: "Zimmer / Hotelzimmer", icon: "🛎️", desc: "Zimmer mit Bad", preset: { bedroom: 1, bath: 1, windows: 1 } },
  office: { name: "Büro / Praxis", icon: "💼", desc: "Büroräume, Teeküche, WC", preset: { office: 5, meeting: 1, kitchen: 1, wc: 2, hall: 1, windows: 1 } },
  industry: { name: "Gewerbe / Industrie", icon: "🏭", desc: "Halle, Büro, Sozialräume", preset: { production: 1, office: 2, kitchen: 1, wc: 2, hall: 1, cellar: 1, windows: 1 } },
};

export const itemsFor = (room: RoomKey, svc: Service) =>
  ROOMS[room].items.filter((s) => s.split("|")[0].includes(CODE[svc])).map((s) => s.split("|")[1]);

export type ChecklistRoom = { key: string; type: RoomKey; name: string; icon: string; items: string[] };

/** Checkliste aus Raumanzahl × Leistung – wird beim Anlegen eines Einsatzes als Snapshot gespeichert. */
export function buildChecklist(rooms: RoomCounts, svc: Service): ChecklistRoom[] {
  return ROOM_ORDER.flatMap((t) => {
    const n = Math.max(0, Math.min(ROOMS[t].max, rooms[t] ?? 0));
    const items = itemsFor(t, svc);
    if (!items.length) return [];
    return Array.from({ length: n }, (_, i) => ({
      key: `${t}-${i + 1}`, type: t, name: ROOMS[t].name + (n > 1 ? ` ${i + 1}` : ""), icon: ROOMS[t].icon, items,
    }));
  });
}
export const taskCount = (c: ChecklistRoom[]) => c.reduce((n, r) => n + r.items.length, 0);

export const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n || 0);
