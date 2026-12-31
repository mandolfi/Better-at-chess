import { Chess } from "chess.js";
import { agg, type Analysis, type Row } from "./analysis";
import { material } from "./engine";
import { OPENINGS, type L3 } from "./openings";

/**
 * Concrete explanations, never generic (Marco's format):
 * "This is exactly your error: X. It is an error because Y — your numbers.
 *  Do not do that. Do this instead: Z." + train button + a real example game.
 * Every number is computed from the player's imported games; nothing is
 * hardcoded per user. When the data is too thin, `enough` is false and the
 * UI says so honestly instead of inventing an error.
 */
export interface Explanation {
  id: string;
  openingId?: string;
  /** SAN line that defines the pattern, shown on a mini board. */
  line: string[];
  lineColor: "w" | "b";
  what: L3;
  /** The exact error, e.g. "3...f6 in the Scotch" (SAN stays English, UI localizes). */
  errorSan: string;
  errorLabel: L3;
  why: L3;
  /** Evidence from the player's games, pre-formatted numbers. */
  numbers: L3;
  doInstead: L3;
  doSan?: string;
  enough: boolean;
  example?: Row;
  train: { kind: "drill" | "sparring" | "bot" | "puzzles"; openingId?: string; bot?: string };
}

interface Decision {
  openingId: string; color: "w" | "b";
  /** SAN prefix before the player's decision move. */
  prefix: string[];
  good: string[];
  what: L3; whyBad: Record<string, L3>; whyGeneric: L3; doInstead: L3;
}

const L = (en: string, it: string, de: string): L3 => ({ en, it, de });

const DECISIONS: Decision[] = [
  {
    openingId: "scotch", color: "b", prefix: ["e4", "e5", "Nf3", "Nc6", "d4"], good: ["exd4"],
    what: L("The Scotch Game: 1.e4 e5 2.Nf3 Nc6 3.d4. White strikes the centre at once and opens lines. You are Black and must decide how to answer 3.d4.",
      "La Partita Scozzese: 1.e4 e5 2.Cf3 Cc6 3.d4. Il Bianco colpisce subito il centro e apre le linee. Tu sei il Nero e devi decidere come rispondere a 3.d4.",
      "Die Schottische Partie: 1.e4 e5 2.Sf3 Sc6 3.d4. Weiß schlägt sofort im Zentrum und öffnet Linien. Du bist Schwarz und musst auf 3.d4 antworten."),
    whyBad: {
      f6: L("you develop nothing, you weaken the diagonal towards your king, and White takes on e5 or pushes d5 and squeezes you. Defending e5 with the f-pawn is the classic Scotch mistake",
        "non sviluppi nessun pezzo, indebolisci la diagonale verso il tuo re e il Bianco prende in e5 o spinge d5 e ti schiaccia. Difendere e5 col pedone f è l'errore classico della Scozzese",
        "du entwickelst nichts, schwächst die Diagonale zu deinem König, und Weiß schlägt auf e5 oder stößt d5 und drückt dich ein. e5 mit dem f-Bauern zu verteidigen ist der klassische Schottisch-Fehler"),
      d6: L("you stay passive while White keeps the big centre and develops with tempo against you",
        "resti passivo mentre il Bianco tiene il grande centro e sviluppa con tempo contro di te",
        "du bleibst passiv, während Weiß das große Zentrum behält und mit Tempo gegen dich entwickelt"),
    },
    whyGeneric: L("it does not fight for the centre and lets White develop freely with the open lines",
      "non lotta per il centro e lascia il Bianco sviluppare libero con le linee aperte",
      "es kämpft nicht ums Zentrum und lässt Weiß mit offenen Linien frei entwickeln"),
    doInstead: L("3...exd4, and after 4.Nxd4 develop with tempo: 4...Bc5 or 4...Nf6, then castle",
      "3...exd4, e dopo 4.Cxd4 sviluppa con tempo: 4...Ac5 o 4...Cf6, poi arrocca",
      "3...exd4, und nach 4.Sxd4 mit Tempo entwickeln: 4...Lc5 oder 4...Sf6, dann rochieren"),
  },
  {
    openingId: "ruy-lopez", color: "b", prefix: ["e4", "e5", "Nf3", "Nc6", "Bb5"], good: ["a6", "Nf6", "Bc5"],
    what: L("The Ruy Lopez: 1.e4 e5 2.Nf3 Nc6 3.Bb5. The bishop pins your knight against the e5 pawn. You are Black.",
      "La Ruy Lopez: 1.e4 e5 2.Cf3 Cc6 3.Ab5. L'alfiere inchioda il tuo cavallo contro il pedone e5. Tu sei il Nero.",
      "Die Spanische Partie: 1.e4 e5 2.Sf3 Sc6 3.Lb5. Der Läufer fesselt deinen Springer gegen den e5-Bauern. Du bist Schwarz."),
    whyBad: {
      f6: L("you weaken your king and block your knight's best square, while White builds the centre with c3 and d4 for free",
        "indebolisci il re e blocchi la casa migliore del cavallo, mentre il Bianco costruisce il centro con c3 e d4 gratis",
        "du schwächst deinen König und blockierst das beste Springerfeld, während Weiß gratis mit c3 und d4 das Zentrum baut"),
      d6: L("you lock in your bishop and stay cramped; White gets c3, d4 and a lasting space advantage",
        "chiudi dentro il tuo alfiere e resti stretto; il Bianco ottiene c3, d4 e un vantaggio di spazio duraturo",
        "du sperrst deinen Läufer ein und bleibst eingeengt; Weiß bekommt c3, d4 und dauerhaften Raumvorteil"),
    },
    whyGeneric: L("it neither asks the bishop the question nor develops, so White keeps the initiative",
      "non fa la domanda all'alfiere e non sviluppa, così il Bianco tiene l'iniziativa",
      "es stellt dem Läufer keine Frage und entwickelt nicht, also behält Weiß die Initiative"),
    doInstead: L("3...a6 (Morphy Defence): ask the bishop, then 4.Ba4 Nf6, castle, and break with ...d5 later",
      "3...a6 (Difesa Morphy): fai la domanda all'alfiere, poi 4.Aa4 Cf6, arrocca e più tardi rompi con ...d5",
      "3...a6 (Morphy-Verteidigung): den Läufer fragen, dann 4.La4 Sf6, rochieren und später mit ...d5 hebeln"),
  },
  {
    openingId: "four-knights", color: "b", prefix: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5"], good: ["Bb4", "Nd4"],
    what: L("The Four Knights: both sides develop knights, then White pins with Bb5. You are Black.",
      "I Quattro Cavalli: entrambi sviluppano i cavalli, poi il Bianco inchioda con Ab5. Tu sei il Nero.",
      "Das Vierspringerspiel: Beide entwickeln Springer, dann fesselt Weiß mit Lb5. Du bist Schwarz."),
    whyBad: {
      d6: L("you go passive and let White play d4 with a big centre while your pieces have no counterplay",
        "vai passivo e lasci il Bianco giocare d4 con un grande centro mentre i tuoi pezzi non hanno controgioco",
        "du wirst passiv und lässt Weiß d4 mit großem Zentrum spielen, während deine Figuren kein Gegenspiel haben"),
    },
    whyGeneric: L("it gives White the centre and the easier development for free",
      "regala al Bianco il centro e lo sviluppo più facile",
      "es schenkt Weiß das Zentrum und die leichtere Entwicklung"),
    doInstead: L("4...Bb4: pin back, castle, and break in the centre with ...d5",
      "4...Ab4: inchioda a tua volta, arrocca e rompi al centro con ...d5",
      "4...Lb4: zurückfesseln, rochieren und mit ...d5 im Zentrum hebeln"),
  },
  {
    openingId: "london", color: "b", prefix: ["d4", "d5", "Bf4"], good: ["c5", "Nf6", "e6", "c6"],
    what: L("The London System: 1.d4 d5 2.Bf4. White develops the bishop outside the pawn chain and wants a quiet squeeze. You are Black.",
      "Il Sistema London: 1.d4 d5 2.Af4. Il Bianco sviluppa l'alfiere fuori dalla catena e vuole stringere piano. Tu sei il Nero.",
      "Das Londoner System: 1.d4 d5 2.Lf4. Weiß entwickelt den Läufer vor die Bauernkette und will langsam drücken. Du bist Schwarz."),
    whyBad: {},
    whyGeneric: L("it does not challenge White's centre, so the London squeeze works exactly as White planned",
      "non sfida il centro del Bianco, così la stretta London funziona esattamente come il Bianco aveva pianificato",
      "es fordert das weiße Zentrum nicht heraus, also funktioniert der London-Druck genau wie von Weiß geplant"),
    doInstead: L("2...c5 at once, then ...Nc6 and ...Qb6 hitting b2 and d4: make White defend instead of squeeze",
      "2...c5 subito, poi ...Cc6 e ...Db6 su b2 e d4: fai difendere il Bianco invece di farlo stringere",
      "2...c5 sofort, dann ...Sc6 und ...Db6 gegen b2 und d4: Weiß verteidigen lassen statt drücken"),
  },
  {
    openingId: "slav", color: "b", prefix: ["d4", "d5", "c4"], good: ["c6", "e6"],
    what: L("The Queen's Gambit against you: 1.d4 d5 2.c4. White offers the c-pawn to deflect your centre. You are Black.",
      "Il Gambetto di Donna contro di te: 1.d4 d5 2.c4. Il Bianco offre il pedone c per deviare il tuo centro. Tu sei il Nero.",
      "Das Damengambit gegen dich: 1.d4 d5 2.c4. Weiß bietet den c-Bauern, um dein Zentrum abzulenken. Du bist Schwarz."),
    whyBad: {
      dxc4: L("you give up the centre and White rebuilds it with e3/e4 while you spend moves defending the extra pawn",
        "cedi il centro e il Bianco lo ricostruisce con e3/e4 mentre tu spendi mosse a difendere il pedone in più",
        "du gibst das Zentrum her und Weiß baut es mit e3/e4 wieder auf, während du Züge zum Verteidigen des Mehrbauern ausgibst"),
    },
    whyGeneric: L("it surrenders the centre White is offering you a pawn to deflect",
      "cede il centro che il Bianco ti offre un pedone per deviare",
      "es gibt das Zentrum her, für dessen Ablenkung Weiß dir einen Bauern bietet"),
    doInstead: L("2...c6 (Slav): support d5, keep the bishop free with ...Bf5, then break with ...c5 or ...e5",
      "2...c6 (Slava): sostieni d5, alfiere libero con ...Af5, poi rottura ...c5 o ...e5",
      "2...c6 (Slawisch): d5 stützen, Läufer mit ...Lf5 frei halten, dann Hebel ...c5 oder ...e5"),
  },
  {
    openingId: "italian", color: "w", prefix: ["e4", "e5", "Nf3", "Nc6"], good: ["Bc4", "Bb5", "d4", "Nc3"],
    what: L("Your 1.e4 e5 as White: after 2.Nf3 Nc6 you choose the system. Your strength is the Italian/Ponziani setup.",
      "Il tuo 1.e4 e5 col Bianco: dopo 2.Cf3 Cc6 scegli il sistema. La tua forza è l'impianto Italiana/Ponziani.",
      "Dein 1.e4 e5 mit Weiß: Nach 2.Sf3 Sc6 wählst du das System. Deine Stärke ist der Italienisch/Ponziani-Aufbau."),
    whyBad: {},
    whyGeneric: L("it leaves your proven Italian/Ponziani structure and gives Black an easy, equal game",
      "lascia la tua struttura Italiana/Ponziani collaudata e regala al Nero una partita facile e pari",
      "es verlässt deinen bewährten Italienisch/Ponziani-Aufbau und schenkt Schwarz ein leichtes, ausgeglichenes Spiel"),
    doInstead: L("3.Bc4 (Italian) or 3.c3 (Ponziani): your proven setup, castle fast, then c3+d4",
      "3.Ac4 (Italiana) o 3.c3 (Ponziani): il tuo impianto collaudato, arrocco rapido, poi c3+d4",
      "3.Lc4 (Italienisch) oder 3.c3 (Ponziani): dein bewährter Aufbau, schnell rochieren, dann c3+d4"),
  },
];

const pct = (n: number) => Math.round(n);
function numbersLine(move: string, a: { n: number; pct: number }, alt?: { move: string; n: number; pct: number }): L3 {
  const altEn = alt ? ` With ${alt.move} you score ${pct(alt.pct)}% (${alt.n} games).` : "";
  const altIt = alt ? ` Con ${alt.move} fai il ${pct(alt.pct)}% (${alt.n} partite).` : "";
  const altDe = alt ? ` Mit ${alt.move} holst du ${pct(alt.pct)} % (${alt.n} Partien).` : "";
  return L(
    `You played ${move} in ${a.n} of your recent games and scored ${pct(a.pct)}%.${altEn}`,
    `Hai giocato ${move} in ${a.n} delle tue partite recenti e hai fatto il ${pct(a.pct)}%.${altIt}`,
    `Du hast ${move} in ${a.n} deiner letzten Partien gespielt und ${pct(a.pct)} % geholt.${altDe}`);
}

/** Worst exact decision move for one opening, computed from the player's games. */
export function openingExplanation(rows: Row[], openingId: string): Explanation | null {
  const d = DECISIONS.find((x) => x.openingId === openingId);
  const opening = OPENINGS.find((o) => o.id === openingId);
  if (!d || !opening) return null;
  const recent = rows.slice(-300);
  const atDecision = recent.filter((r) => r.me === d.color
    && d.prefix.every((s, i) => r.sans[i] === s) && r.sans.length > d.prefix.length);
  const byMove = new Map<string, Row[]>();
  for (const r of atDecision) {
    const mv = r.sans[d.prefix.length];
    byMove.set(mv, [...(byMove.get(mv) ?? []), r]);
  }
  const stats = [...byMove.entries()].map(([move, rs]) => ({ move, rs, a: agg(rs) }))
    .sort((x, y) => x.a.pct - y.a.pct);
  const bad = stats.find((s) => !d.good.includes(s.move) && s.a.n >= 3);
  const goodStat = stats.filter((s) => d.good.includes(s.move)).sort((x, y) => y.a.n - x.a.n)[0];
  const moveNo = Math.floor(d.prefix.length / 2) + 1;
  const label = (mv: string) => `${moveNo}${d.color === "b" ? "..." : "."}${mv}`;
  if (!bad) {
    return {
      id: `exp-${openingId}`, openingId, line: d.prefix, lineColor: d.color, what: d.what,
      errorSan: "", errorLabel: L("", "", ""), why: d.whyGeneric,
      numbers: L(`${atDecision.length} of your recent games reached this position.`,
        `${atDecision.length} delle tue partite recenti sono arrivate in questa posizione.`,
        `${atDecision.length} deiner letzten Partien erreichten diese Stellung.`),
      doInstead: d.doInstead, enough: false,
      example: atDecision[atDecision.length - 1],
      train: { kind: "drill", openingId },
    };
  }
  const example = [...bad.rs].reverse().find((r) => r.score === 0) ?? bad.rs[bad.rs.length - 1];
  return {
    id: `exp-${openingId}`, openingId, line: [...d.prefix, bad.move], lineColor: d.color, what: d.what,
    errorSan: bad.move,
    errorLabel: L(`${label(bad.move)} in the ${opening.name.en}`,
      `${label(bad.move)} nella ${opening.name.it}`,
      `${label(bad.move)} in der ${opening.name.de}`),
    why: d.whyBad[bad.move] ?? d.whyGeneric,
    numbers: numbersLine(label(bad.move), bad.a,
      goodStat ? { move: label(goodStat.move), n: goodStat.a.n, pct: goodStat.a.pct } : undefined),
    doInstead: d.doInstead, doSan: d.good[0], enough: true, example,
    train: { kind: "drill", openingId },
  };
}

function findExample(rows: Row[], fn: (r: Row) => boolean): Row | undefined {
  return [...rows.slice(-300)].reverse().find(fn);
}

export function coachExplanations(rows: Row[], a: Analysis): Record<string, Explanation> {
  const out: Record<string, Explanation> = {};
  const recent = rows.slice(-300);
  // Anti-blunder / king safety
  const mateExample = findExample(rows, (r) => r.result === "checkmated");
  out["antiblunder"] = {
    id: "exp-antiblunder", line: [], lineColor: "w",
    what: L("The anti-blunder check: before every move, look at checks, captures and threats — starting from your opponent's last move.",
      "Il controllo anti-blunder: prima di ogni mossa guarda scacchi, catture e minacce — partendo dall'ultima mossa avversaria.",
      "Der Anti-Patzer-Check: Vor jedem Zug Schachs, Schläge und Drohungen ansehen — beginnend mit dem letzten gegnerischen Zug."),
    errorSan: "",
    errorLabel: L(`moving in ${a.medianSecMove.toFixed(1)}s (median) without the check, then getting checkmated`,
      `muovere in ${a.medianSecMove.toFixed(1)}s (mediana) senza il controllo, e poi subire matto`,
      `in ${a.medianSecMove.toFixed(1)} s (Median) ohne den Check ziehen und dann matt gesetzt werden`),
    why: L("your serious errors peak in the middlegame, exactly where one unchecked threat ends the game",
      "i tuoi errori gravi si concentrano in mediogioco, proprio dove una minaccia non vista chiude la partita",
      "deine schweren Fehler häufen sich im Mittelspiel, genau wo eine übersehene Drohung die Partie beendet"),
    numbers: L(`${a.checkmateLosses} of your last ${a.lossesRecent} losses are by checkmate; median ${a.medianSecMove.toFixed(1)}s/move with ${a.medianClockLeftMin.toFixed(1)} min left at the end. The time is there — it is just not being spent on the check.`,
      `${a.checkmateLosses} delle tue ultime ${a.lossesRecent} sconfitte sono per scacco matto; mediana ${a.medianSecMove.toFixed(1)}s/mossa con ${a.medianClockLeftMin.toFixed(1)} min rimasti a fine partita. Il tempo c'è: non lo spendi nel controllo.`,
      `${a.checkmateLosses} deiner letzten ${a.lossesRecent} Niederlagen sind durch Matt; Median ${a.medianSecMove.toFixed(1)} s/Zug bei ${a.medianClockLeftMin.toFixed(1)} Min. übrig am Ende. Die Zeit ist da — sie fließt nur nicht in den Check.`),
    doInstead: L("10 seconds before every move: What did they threaten? Checks? Captures? Is my king safe? Then move.",
      "10 secondi prima di ogni mossa: Cosa minaccia? Scacchi? Catture? Il mio re è al sicuro? Poi muovi.",
      "10 Sekunden vor jedem Zug: Was droht er? Schachs? Schläge? Ist mein König sicher? Dann ziehen."),
    enough: recent.length >= 30, example: mateExample,
    train: { kind: "bot", bot: "antiblunder" },
  };
  // Weakest Black opening (exact decision move when we have a definition)
  const weakBlack = a.openings.filter((o) => o.color === "b" && o.a.n >= 10 && o.id)
    .sort((x, y) => x.a.pct - y.a.pct)[0];
  if (weakBlack?.id) {
    const exp = openingExplanation(rows, weakBlack.id);
    if (exp) out["black-opening"] = exp;
  }
  // Conversion
  const upLost = findExample(rows, (r) => {
    if (r.score !== 0) return false;
    const b = new Chess();
    for (const s of r.sans) {
      try { b.move(s); } catch { break; }
      if (b.moveNumber() >= 25 && material(b, r.me) - material(b, r.me === "w" ? "b" : "w") >= 300) return true;
    }
    return false;
  });
  out["conversion"] = {
    id: "exp-conversion", line: [], lineColor: "w",
    what: L("Converting an advantage: up a piece, the win comes from trading pieces and killing counterplay, not from grabbing more pawns.",
      "Convertire un vantaggio: avanti di un pezzo, la vittoria arriva cambiando i pezzi e uccidendo il controgioco, non arraffando altri pedoni.",
      "Einen Vorteil verwerten: Mit einer Figur mehr kommt der Sieg durch Figurentausch und Gegenspiel ersticken, nicht durch mehr Bauern raffen."),
    errorSan: "",
    errorLabel: L("keeping pieces on and letting the opponent create counterplay while you are up a piece",
      "tenere i pezzi in campo e lasciare controgioco all'avversario mentre sei avanti di un pezzo",
      "Figuren auf dem Brett lassen und dem Gegner Gegenspiel erlauben, während du eine Figur mehr hast"),
    why: L("every piece you keep on is a piece that can blunder or be attacked; the side that is down wants complications, you want none",
      "ogni pezzo che tieni in campo è un pezzo che può sbagliare o essere attaccato; chi è sotto vuole complicazioni, tu nessuna",
      "jede Figur, die du behältst, kann patzen oder angegriffen werden; wer hinten liegt, will Komplikationen, du keine"),
    numbers: L(`Up a piece from move 25 you score ${pct(a.upPiece.pct)}% in ${a.upPiece.n} recent games (${a.upPiece.w}W ${a.upPiece.d}D ${a.upPiece.l}L). A won position should be near 90%.`,
      `Avanti di un pezzo dal tratto 25 fai il ${pct(a.upPiece.pct)}% in ${a.upPiece.n} partite recenti (${a.upPiece.w}V ${a.upPiece.d}P ${a.upPiece.l}S). Una posizione vinta dovrebbe stare vicino al 90%.`,
      `Mit einer Figur mehr ab Zug 25 holst du ${pct(a.upPiece.pct)} % in ${a.upPiece.n} letzten Partien (${a.upPiece.w}S ${a.upPiece.d}R ${a.upPiece.l}N). Eine gewonnene Stellung sollte nahe 90 % liegen.`),
    doInstead: L("Trade pieces, not pawns. Activate your king, make a passed pawn, and only then push it.",
      "Cambia i pezzi, non i pedoni. Attiva il re, crea un pedone passato e solo poi spingilo.",
      "Figuren tauschen, nicht Bauern. König aktivieren, Freibauern schaffen und ihn erst dann vorstoßen."),
    enough: a.upPiece.n >= 10, example: upLost,
    train: { kind: "bot", bot: "conversion" },
  };
  // Queenless endgames
  const queenlessLost = findExample(rows, (r) => r.score === 0
    && r.sans.length > 40);
  out["endgame"] = {
    id: "exp-endgame", line: [], lineColor: "w",
    what: L("Queenless endgames: with queens off, the king becomes a fighting piece and rook activity decides.",
      "Finali senza dame: senza dame il re diventa un pezzo da combattimento e decide l'attività delle torri.",
      "Damenlose Endspiele: Ohne Damen wird der König zur Kampffigur und Turmaktivität entscheidet."),
    errorSan: "",
    errorLabel: L("leaving your king at home and your rook passive once the queens come off",
      "lasciare il re a casa e la torre passiva quando le dame escono",
      "den König zu Hause und den Turm passiv lassen, sobald die Damen weg sind"),
    why: L("in queenless positions there is no mate attack to fear, so a passive king is just a missing piece",
      "senza dame non c'è attacco di matto da temere, quindi un re passivo è semplicemente un pezzo in meno",
      "ohne Damen gibt es keinen Mattangriff zu fürchten, also ist ein passiver König einfach eine fehlende Figur"),
    numbers: L(`You score ${pct(a.queenless.pct)}% in queenless endgames (${a.queenless.n} recent games, ${a.queenless.w}W ${a.queenless.d}D ${a.queenless.l}L).`,
      `Nei finali senza dame fai il ${pct(a.queenless.pct)}% (${a.queenless.n} partite recenti, ${a.queenless.w}V ${a.queenless.d}P ${a.queenless.l}S).`,
      `In damenlosen Endspielen holst du ${pct(a.queenless.pct)} % (${a.queenless.n} letzte Partien, ${a.queenless.w}S ${a.queenless.d}R ${a.queenless.l}N).`),
    doInstead: L("King to the centre at once, rook behind the passed pawn (yours or theirs), Lucena/Philidor patterns.",
      "Re subito al centro, torre dietro il pedone passato (tuo o suo), schemi Lucena/Philidor.",
      "König sofort ins Zentrum, Turm hinter den Freibauern (deinen oder seinen), Lucena/Philidor-Muster."),
    enough: a.queenless.n >= 10, example: queenlessLost,
    train: { kind: "bot", bot: "endgame" },
  };
  // White repertoire
  const italian = openingExplanation(rows, "italian");
  if (italian) out["white"] = italian;
  // Time use
  out["time"] = {
    id: "exp-time", line: [], lineColor: "w",
    what: L("Clock use in 10-minute rapid: the clock is a resource. Unspent minutes at the end bought nothing.",
      "Uso dell'orologio in rapid 10 minuti: l'orologio è una risorsa. I minuti non spesi a fine partita non hanno comprato nulla.",
      "Uhrnutzung im 10-Minuten-Rapid: Die Uhr ist eine Ressource. Ungenutzte Minuten am Ende haben nichts gekauft."),
    errorSan: "",
    errorLabel: L(`playing at ${a.medianSecMove.toFixed(1)}s per move (median) and finishing with ${a.medianClockLeftMin.toFixed(1)} minutes unused`,
      `giocare a ${a.medianSecMove.toFixed(1)}s a mossa (mediana) e finire con ${a.medianClockLeftMin.toFixed(1)} minuti non usati`,
      `mit ${a.medianSecMove.toFixed(1)} s pro Zug (Median) spielen und mit ${a.medianClockLeftMin.toFixed(1)} ungenutzten Minuten enden`),
    why: L("at that speed you are playing blitz inside a rapid game: the blunders come from moves you never actually checked",
      "a quella velocità giochi a blitz dentro una rapid: i blunder vengono da mosse che non hai mai davvero controllato",
      "bei diesem Tempo spielst du Blitz in einer Rapid-Partie: Die Patzer kommen von Zügen, die du nie wirklich geprüft hast"),
    numbers: L(`Median ${a.medianSecMove.toFixed(1)}s/move, ${a.medianClockLeftMin.toFixed(1)} min left at the end, and ${a.checkmateLosses} checkmate losses in your recent games.`,
      `Mediana ${a.medianSecMove.toFixed(1)}s/mossa, ${a.medianClockLeftMin.toFixed(1)} min rimasti a fine partita e ${a.checkmateLosses} sconfitte per matto nelle partite recenti.`,
      `Median ${a.medianSecMove.toFixed(1)} s/Zug, ${a.medianClockLeftMin.toFixed(1)} Min. übrig am Ende und ${a.checkmateLosses} Mattniederlagen in deinen letzten Partien.`),
    doInstead: L("Spend the free minutes where they pay: 10-second check on every move, longer on captures and king moves.",
      "Spendi i minuti gratis dove rendono: controllo di 10 secondi a ogni mossa, più lungo su catture e mosse di re.",
      "Gib die freien Minuten aus, wo sie zahlen: 10-Sekunden-Check bei jedem Zug, länger bei Schlägen und Königszügen."),
    enough: recent.length >= 30, example: mateExample,
    train: { kind: "bot", bot: "antiblunder" },
  };
  return out;
}
