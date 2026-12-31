import type { Lang } from "./i18n";
export type L3 = Record<Lang, string>;
export interface Variant { id: string; name: L3; line: string[]; }
export interface Opening {
  id: string; color: "w" | "b"; name: L3; idea: L3; trap: L3; plan: L3; variants: Variant[];
}
const v = (id: string, en: string, it: string, de: string, line: string): Variant =>
  ({ id, name: { en, it, de }, line: line.split(" ") });

export const OPENINGS: Opening[] = [
  { id: "italian", color: "w",
    name: { en: "Italian Game", it: "Partita Italiana", de: "Italienische Partie" },
    idea: { en: "Bishop eyes f7, build c3+d4 centre, castle fast.", it: "Alfiere su f7, centro c3+d4, arrocco rapido.", de: "Läufer zielt auf f7, Zentrum c3+d4, schnell rochieren." },
    trap: { en: "Fried Liver: Ng5 hitting f7 if Black is careless.", it: "Fegatello: Cg5 su f7 se il Nero è distratto.", de: "Fried Liver: Sg5 gegen f7, wenn Schwarz unvorsichtig ist." },
    plan: { en: "Re1, a4, Nbd2-f1-g3, kingside pressure.", it: "Te1, a4, Cbd2-f1-g3, pressione sul re.", de: "Te1, a4, Sbd2-f1-g3, Druck am Königsflügel." },
    variants: [
      v("italian-pianissimo", "Giuoco Pianissimo", "Giuoco Pianissimo", "Giuoco Pianissimo", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 a6 Bb3 Ba7 O-O d6"),
      v("italian-two-knights", "Two Knights", "Difesa dei Due Cavalli", "Zweispringerspiel", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 O-O O-O d6"),
      v("italian-evans", "Evans Gambit", "Gambetto Evans", "Evans-Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O"),
      v("italian-ng5", "Fried Liver Attack", "Attacco Fegatello", "Fried-Liver-Angriff", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+"),
    ] },
  { id: "ponziani", color: "w",
    name: { en: "Ponziani Opening", it: "Apertura Ponziani", de: "Ponziani-Eröffnung" },
    idea: { en: "c3 prepares d4 with tempo threats on e5.", it: "c3 prepara d4 con minacce su e5.", de: "c3 bereitet d4 mit Drohungen gegen e5 vor." },
    trap: { en: "Qa4+ forks king and loose pieces after ...d5 lines.", it: "Da4+ infila re e pezzi indifesi nelle linee con ...d5.", de: "Da4+ gabelt König und lose Figuren in ...d5-Linien." },
    plan: { en: "Take the centre, develop fast, attack the pinned knight.", it: "Prendi il centro, sviluppa in fretta, attacca il cavallo inchiodato.", de: "Zentrum nehmen, schnell entwickeln, gefesselten Springer angreifen." },
    variants: [
      v("ponziani-jaenisch", "Jaenisch Counterattack", "Controattacco Jaenisch", "Jaenisch-Gegenangriff", "e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 Ng6"),
      v("ponziani-steinitz", "Steinitz Variation", "Variante Steinitz", "Steinitz-Variante", "e4 e5 Nf3 Nc6 c3 d5 Bb5 dxe4 Nxe5 Qd5 Qa4 Ne7"),
    ] },
  { id: "scotch", color: "b",
    name: { en: "Scotch Game (as Black)", it: "Partita Scozzese (col Nero)", de: "Schottische Partie (mit Schwarz)" },
    idea: { en: "Take on d4, develop with tempo, never weaken with ...f6.", it: "Prendi in d4, sviluppa con tempo, mai indebolire con ...f6.", de: "Auf d4 schlagen, mit Tempo entwickeln, nie mit ...f6 schwächen." },
    trap: { en: "...f6 loses to Qh5+ ideas and a ruined king.", it: "...f6 perde contro Dh5+ e re rovinato.", de: "...f6 verliert gegen Dh5+-Ideen und ruinierten König." },
    plan: { en: "Castle, ...d6 or ...d5 break, active pieces.", it: "Arrocca, rottura ...d6 o ...d5, pezzi attivi.", de: "Rochieren, ...d6- oder ...d5-Hebel, aktive Figuren." },
    variants: [
      v("scotch-main", "Main line ...exd4", "Linea principale ...exd4", "Hauptlinie ...exd4", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5"),
      v("scotch-steinitz", "Steinitz ...Qh4", "Steinitz ...Dh4", "Steinitz ...Dh4", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3 Bb4 Be2 Qxe4 Nf3 Bxc3+ bxc3 d6"),
      v("scotch-gambit", "Scotch Gambit", "Gambetto Scozzese", "Schottisches Gambit", "e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bc5 c3 Nf6 e5 d5"),
    ] },
  { id: "ruy-lopez", color: "b",
    name: { en: "Ruy Lopez (as Black)", it: "Ruy Lopez (col Nero)", de: "Spanische Partie (mit Schwarz)" },
    idea: { en: "Morphy Defence: ...a6, ...Nf6, castle, break with ...d5.", it: "Difesa Morphy: ...a6, ...Cf6, arrocco, rottura ...d5.", de: "Morphy-Verteidigung: ...a6, ...Sf6, rochieren, ...d5-Hebel." },
    trap: { en: "Noah's Ark: bishop trapped on b3 by ...a6/...b5/...c4.", it: "Arca di Noè: alfiere intrappolato in b3 da ...a6/...b5/...c4.", de: "Arche Noah: Läufer auf b3 durch ...a6/...b5/...c4 gefangen." },
    plan: { en: "Closed centre, queenside play, ...c5 and ...d5 breaks.", it: "Centro chiuso, gioco sul lato donna, rotture ...c5 e ...d5.", de: "Geschlossenes Zentrum, Damenspiel, ...c5- und ...d5-Hebel." },
    variants: [
      v("ruy-morphy", "Morphy Defence", "Difesa Morphy", "Morphy-Verteidigung", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"),
      v("ruy-exchange", "Exchange Variation", "Variante di Cambio", "Abtauschvariante", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5"),
    ] },
  { id: "four-knights", color: "b",
    name: { en: "Four Knights (as Black)", it: "Quattro Cavalli (col Nero)", de: "Vierspringerspiel (mit Schwarz)" },
    idea: { en: "Mirror development, ...Bb4 pin, castle, ...d5 break.", it: "Sviluppo a specchio, inchiodatura ...Ab4, arrocco, rottura ...d5.", de: "Spiegelentwicklung, Fesselung ...Lb4, rochieren, ...d5-Hebel." },
    trap: { en: "Halloween Gambit Nxe5: return material calmly with ...Nxe5.", it: "Gambetto Halloween Cxe5: restituisci il materiale con calma ...Cxe5.", de: "Halloween-Gambit Sxe5: Material ruhig mit ...Sxe5 zurückgeben." },
    plan: { en: "Equalise, then play on the e-file and queenside.", it: "Pareggia, poi gioca sulla colonna e e sul lato donna.", de: "Ausgleichen, dann auf der e-Linie und am Damenflügel spielen." },
    variants: [
      v("four-knights-spanish", "Spanish Four Knights", "Quattro Cavalli Spagnola", "Spanisches Vierspringerspiel", "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3"),
      v("four-knights-scotch", "Scotch Four Knights", "Quattro Cavalli Scozzese", "Schottisches Vierspringerspiel", "e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5"),
    ] },
  { id: "scandinavian", color: "b",
    name: { en: "Scandinavian Defence", it: "Difesa Scandinava", de: "Skandinavische Verteidigung" },
    idea: { en: "Challenge e4 at once, queen to d6/a5, solid structure.", it: "Sfida subito e4, donna in d6/a5, struttura solida.", de: "Sofort e4 herausfordern, Dame nach d6/a5, solide Struktur." },
    trap: { en: "Qa4+ ideas win loose pieces if White is greedy.", it: "Da4+ vince pezzi indifesi se il Bianco è avido.", de: "Da4+-Ideen gewinnen lose Figuren, wenn Weiß gierig ist." },
    plan: { en: "...c6, ...Bf5, castle long or short, ...e5 break.", it: "...c6, ...Af5, arrocco lungo o corto, rottura ...e5.", de: "...c6, ...Lf5, lang oder kurz rochieren, ...e5-Hebel." },
    variants: [
      v("scandi-qd6", "Modern ...Qd6", "Moderna ...Dd6", "Modern ...Dd6", "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 c6 Bc4 Bf5"),
      v("scandi-qa5", "Classical ...Qa5", "Classica ...Da5", "Klassisch ...Da5", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5"),
      v("scandi-anti", "Anti-Scandinavian (White)", "Anti-Scandinava (Bianco)", "Anti-Skandinavisch (Weiß)", "e4 d5 e5 c5 d4 Nc6 Nf3 Bg4 Be2 e6 O-O"),
    ] },
  { id: "french", color: "b",
    name: { en: "French Defence", it: "Difesa Francese", de: "Französische Verteidigung" },
    idea: { en: "Solid chain, strike the centre with ...c5 and ...f6.", it: "Catena solida, colpisci il centro con ...c5 e ...f6.", de: "Solide Kette, Zentrum mit ...c5 und ...f6 angreifen." },
    trap: { en: "Greek gift Bxh7+ if the king stays in the centre.", it: "Sacrificio greco Axh7+ se il re resta al centro.", de: "Griechisches Geschenk Lxh7+, wenn der König im Zentrum bleibt." },
    plan: { en: "Free the c8 bishop, pressure d4, queenside counterplay.", it: "Libera l'alfiere c8, pressione su d4, controgioco lato donna.", de: "Lc8 befreien, Druck auf d4, Gegenspiel am Damenflügel." },
    variants: [
      v("french-advance", "Advance Variation", "Variante di Avanzata", "Vorstoßvariante", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6"),
      v("french-exchange", "Exchange Variation", "Variante di Cambio", "Abtauschvariante", "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O"),
    ] },
  { id: "caro-kann", color: "b",
    name: { en: "Caro-Kann Defence", it: "Difesa Caro-Kann", de: "Caro-Kann-Verteidigung" },
    idea: { en: "Challenge e4 with a solid pawn chain and free bishop.", it: "Sfida e4 con catena solida e alfiere libero.", de: "e4 mit solider Bauernkette und freiem Läufer herausfordern." },
    trap: { en: "Smothered patterns on d6 if White overextends.", it: "Schemi di matto affogato in d6 se il Bianco esagera.", de: "Erstickte-Matt-Muster auf d6, wenn Weiß überzieht." },
    plan: { en: "...Bf5, ...e6, castle, endgame-friendly structure.", it: "...Af5, ...e6, arrocco, struttura da finale.", de: "...Lf5, ...e6, rochieren, endspielfreundliche Struktur." },
    variants: [
      v("caro-advance", "Advance Variation", "Variante di Avanzata", "Vorstoßvariante", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7"),
      v("caro-classical", "Classical Variation", "Variante Classica", "Klassische Variante", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"),
    ] },
  { id: "sicilian", color: "b",
    name: { en: "Sicilian Defence", it: "Difesa Siciliana", de: "Sizilianische Verteidigung" },
    idea: { en: "Fight for d4 asymmetrically, counterplay on the c-file.", it: "Lotta per d4 in modo asimmetrico, controgioco sulla colonna c.", de: "Asymmetrisch um d4 kämpfen, Gegenspiel auf der c-Linie." },
    trap: { en: "Smith-Morra gambit: decline or return the pawn safely.", it: "Gambetto Smith-Morra: rifiuta o restituisci il pedone in sicurezza.", de: "Smith-Morra-Gambit: ablehnen oder Bauern sicher zurückgeben." },
    plan: { en: "...d6, ...Nf6, ...a6, ...e5 or ...e6 structures.", it: "...d6, ...Cf6, ...a6, strutture ...e5 o ...e6.", de: "...d6, ...Sf6, ...a6, ...e5- oder ...e6-Strukturen." },
    variants: [
      v("sicilian-najdorf", "Najdorf", "Najdorf", "Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6"),
      v("sicilian-alapin", "Alapin (White)", "Alapin (Bianco)", "Alapin (Weiß)", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6"),
    ] },
  { id: "slav", color: "b",
    name: { en: "Slav Defence", it: "Difesa Slava", de: "Slawische Verteidigung" },
    idea: { en: "Support d5 with c6, bishop stays free, solid centre.", it: "Sostieni d5 con c6, alfiere libero, centro solido.", de: "d5 mit c6 stützen, Läufer bleibt frei, solides Zentrum." },
    trap: { en: "dxc4 then ...b5 holds the pawn if White is slow.", it: "dxc4 poi ...b5 tiene il pedone se il Bianco è lento.", de: "dxc4 und ...b5 hält den Bauern, wenn Weiß langsam ist." },
    plan: { en: "...Bf5, ...e6, ...Nbd7, break with ...c5 or ...e5.", it: "...Af5, ...e6, ...Cbd7, rottura ...c5 o ...e5.", de: "...Lf5, ...e6, ...Sbd7, Hebel ...c5 oder ...e5." },
    variants: [
      v("slav-main", "Main line", "Linea principale", "Hauptlinie", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4"),
      v("slav-exchange", "Exchange Slav", "Slava di Cambio", "Abtauschslawisch", "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5"),
    ] },
  { id: "london", color: "b",
    name: { en: "London System (as Black)", it: "Sistema London (col Nero)", de: "Londoner System (mit Schwarz)" },
    idea: { en: "Strike with ...c5 and ...Qb6 hitting b2 and d4.", it: "Colpisci con ...c5 e ...Db6 su b2 e d4.", de: "Mit ...c5 und ...Db6 gegen b2 und d4 schlagen." },
    trap: { en: "...Qxb2 grabs a pawn if White forgets Rb1.", it: "...Dxb2 prende un pedone se il Bianco dimentica Tb1.", de: "...Dxb2 gewinnt einen Bauern, wenn Weiß Tb1 vergisst." },
    plan: { en: "Trade the London bishop, open the c-file, pressure d4.", it: "Cambia l'alfiere London, apri la colonna c, pressione su d4.", de: "London-Läufer tauschen, c-Linie öffnen, Druck auf d4." },
    variants: [
      v("london-black", "Anti-London ...c5", "Anti-London ...c5", "Anti-London ...c5", "d4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 cxd4 exd4 Bf5"),
      v("london-white", "London (White)", "London (Bianco)", "London (Weiß)", "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6"),
    ] },
  { id: "vienna", color: "w",
    name: { en: "Vienna Game", it: "Partita Viennese", de: "Wiener Partie" },
    idea: { en: "Nc3 first, f4 break like a delayed King's Gambit.", it: "Prima Cc3, rottura f4 come un Gambetto di Re ritardato.", de: "Erst Sc3, f4-Hebel wie ein verzögertes Königsgambit." },
    trap: { en: "f4-f5 traps and Qh5 ideas against loose kings.", it: "Trappole f4-f5 e idee Dh5 contro re scoperti.", de: "f4-f5-Fallen und Dh5-Ideen gegen lose Könige." },
    plan: { en: "Kingside attack, Bc4, Qf3, castle long sometimes.", it: "Attacco sul lato re, Ac4, Df3, a volte arrocco lungo.", de: "Königsangriff, Lc4, Df3, manchmal lang rochieren." },
    variants: [
      v("vienna-main", "Vienna Gambit", "Gambetto Viennese", "Wiener Gambit", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Nc6 Qe2 Nxc3"),
      v("vienna-quiet", "Quiet Vienna", "Viennese tranquilla", "Ruhiges Wiener", "e4 e5 Nc3 Nf6 Bc4 Bc5 d3 d6 f4 Nc6 Nf3 Bg4"),
    ] },
  { id: "philidor", color: "b",
    name: { en: "Philidor Defence", it: "Difesa Philidor", de: "Philidor-Verteidigung" },
    idea: { en: "Hold e5 with d6, solid but passive: break with ...d5 later.", it: "Tieni e5 con d6, solido ma passivo: poi rottura ...d5.", de: "e5 mit d6 halten, solide aber passiv: später ...d5-Hebel." },
    trap: { en: "Legal's mate pattern if ...Bg4 pins carelessly.", it: "Matto di Légal se ...Ag4 inchioda senza attenzione.", de: "Legals Matt, wenn ...Lg4 unvorsichtig fesselt." },
    plan: { en: "...Nf6, ...Be7, castle, ...c6 and ...d5 break.", it: "...Cf6, ...Ae7, arrocco, ...c6 e rottura ...d5.", de: "...Sf6, ...Le7, rochieren, ...c6 und ...d5-Hebel." },
    variants: [
      v("philidor-main", "Main line", "Linea principale", "Hauptlinie", "e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O"),
    ] },
  { id: "queens-gambit", color: "w",
    name: { en: "Queen's Gambit", it: "Gambetto di Donna", de: "Damengambit" },
    idea: { en: "Offer c4 to deflect the d5 pawn and own the centre.", it: "Offri c4 per deviare il pedone d5 e dominare il centro.", de: "c4 anbieten, um den d5-Bauern abzulenken und das Zentrum zu besitzen." },
    trap: { en: "Elephant trap: Nxd5?? loses to ...Nxd5 and Qa5+.", it: "Trappola dell'elefante: Cxd5?? perde contro ...Cxd5 e Da5+.", de: "Elefantenfalle: Sxd5?? verliert gegen ...Sxd5 und Da5+." },
    plan: { en: "Minority attack b4-b5 or central e4 break.", it: "Attacco di minoranza b4-b5 o rottura centrale e4.", de: "Minoritätsangriff b4-b5 oder zentraler e4-Hebel." },
    variants: [
      v("qg-declined", "Declined", "Rifiutato", "Abgelehnt", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6"),
      v("qg-accepted", "Accepted", "Accettato", "Angenommen", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6"),
    ] },
  { id: "kings-indian", color: "b",
    name: { en: "King's Indian Defence", it: "Difesa Indiana di Re", de: "Königsindische Verteidigung" },
    idea: { en: "Give the centre, fianchetto, strike back with ...e5/...c5.", it: "Cedi il centro, fianchetto, contrattacca con ...e5/...c5.", de: "Zentrum hergeben, Fianchetto, mit ...e5/...c5 zurückschlagen." },
    trap: { en: "Mar del Plata: ...f5-f4 pawn storm vs slow White play.", it: "Mar del Plata: tempesta ...f5-f4 contro gioco lento del Bianco.", de: "Mar del Plata: ...f5-f4-Bauernsturm gegen langsames Weiß." },
    plan: { en: "Kingside attack with ...f5, ...g5, ...Rf6-h6.", it: "Attacco lato re con ...f5, ...g5, ...Tf6-h6.", de: "Königsangriff mit ...f5, ...g5, ...Tf6-h6." },
    variants: [
      v("kid-classical", "Classical", "Classica", "Klassisch", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7"),
      v("kid-samisch", "Sämisch", "Sämisch", "Sämisch", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 d5 Nh5"),
    ] },
];
export const variantCount = OPENINGS.reduce((a, o) => a + o.variants.length, 0);
/** Recognise opening from SAN history (longest prefix match). */
export function recognise(sans: string[]): { opening: Opening; variant: Variant; matched: number } | null {
  let best: { opening: Opening; variant: Variant; matched: number } | null = null;
  for (const o of OPENINGS) for (const vr of o.variants) {
    let m = 0;
    while (m < sans.length && m < vr.line.length && sans[m] === vr.line[m]) m++;
    if (m >= 3 && (!best || m > best.matched)) best = { opening: o, variant: vr, matched: m };
  }
  return best;
}
