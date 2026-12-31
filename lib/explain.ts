import { Chess } from "chess.js";
import { agg, type Analysis, type Row } from "./analysis";
import { material, replayMove } from "./engine";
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
  /** Recent games that reached the decision position. */
  seen?: number;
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
    what: L("The Scotch. White pushes d4 early. He wants the middle. You are Black. Now you must choose.",
      "La Scozzese. Il Bianco spinge subito d4. Vuole il centro. Tu sei il Nero. Ora devi scegliere.",
      "Die Schottische Partie. Weiß stößt früh d4. Er will die Mitte. Du bist Schwarz. Jetzt musst du wählen."),
    whyBad: {
      f6: L("you play …f6 to keep your pawn. But your king gets weak. Your pieces stay at home. White attacks and you fall behind",
        "giochi …f6 per tenere il pedone. Ma il tuo re resta debole. I tuoi pezzi non escono. Il Bianco attacca e tu resti indietro",
        "du spielst …f6, um deinen Bauern zu halten. Aber dein König wird schwach. Deine Figuren bleiben zu Hause. Weiß greift an und du bleibst zurück"),
      d6: L("you just wait. White keeps the middle. His pieces come out fast. Yours do not",
        "aspetti e basta. Il Bianco tiene il centro. I suoi pezzi escono in fretta. I tuoi no",
        "du wartest nur. Weiß behält die Mitte. Seine Figuren kommen schnell raus. Deine nicht"),
    },
    whyGeneric: L("you do not fight for the middle. White brings his pieces out. You stay behind",
      "non lotti per il centro. Il Bianco fa uscire i suoi pezzi. Tu resti indietro",
      "du kämpfst nicht um die Mitte. Weiß bringt seine Figuren raus. Du bleibst zurück"),
    doInstead: L("Take on d4: 3...exd4. Then bring out bishop or knight: 4...Bc5 or 4...Nf6. Then castle: king safe in the corner.",
      "Prendi in d4: 3...exd4. Poi fai uscire alfiere o cavallo: 4...Ac5 o 4...Cf6. Poi arrocca: re al sicuro nell'angolo.",
      "Schlag auf d4: 3...exd4. Dann Läufer oder Springer raus: 4...Lc5 oder 4...Sf6. Dann rochieren: König sicher in der Ecke."),
  },
  {
    openingId: "ruy-lopez", color: "b", prefix: ["e4", "e5", "Nf3", "Nc6", "Bb5"], good: ["a6", "Nf6", "Bc5"],
    what: L("The Ruy Lopez. White's bishop looks at your knight. Your knight holds the e5 pawn. You are Black.",
      "La Ruy Lopez. L'alfiere del Bianco guarda il tuo cavallo. Il tuo cavallo tiene il pedone e5. Tu sei il Nero.",
      "Die Spanische Partie. Der weiße Läufer schaut auf deinen Springer. Dein Springer hält den e5-Bauern. Du bist Schwarz."),
    whyBad: {
      f6: L("your king gets weak. Your knight loses its best square, f6. White takes the middle for free",
        "il tuo re resta debole. Il tuo cavallo perde la sua casa migliore, f6. Il Bianco prende il centro gratis",
        "dein König wird schwach. Dein Springer verliert sein bestes Feld, f6. Weiß nimmt die Mitte gratis"),
      d6: L("your bishop gets locked in. You have no room. White takes the middle",
        "il tuo alfiere resta chiuso dentro. Tu non hai spazio. Il Bianco prende il centro",
        "dein Läufer wird eingesperrt. Du hast keinen Platz. Weiß nimmt die Mitte"),
    },
    whyGeneric: L("you do not ask the bishop to move. You do not bring pieces out. White stays ahead",
      "non chiedi all'alfiere di muoversi. Non fai uscire i pezzi. Il Bianco resta avanti",
      "du fragst den Läufer nicht. Du bringst keine Figuren raus. Weiß bleibt vorne"),
    doInstead: L("Play 3...a6. Ask the bishop: where do you go? Then knight out, castle, and later push ...d5.",
      "Gioca 3...a6. Chiedi all'alfiere: dove vai? Poi cavallo fuori, arrocco, e più tardi spingi ...d5.",
      "Spiel 3...a6. Frag den Läufer: Wohin gehst du? Dann Springer raus, rochieren, und später ...d5 stoßen."),
  },
  {
    openingId: "four-knights", color: "b", prefix: ["e4", "e5", "Nf3", "Nc6", "Nc3", "Nf6", "Bb5"], good: ["Bb4", "Nd4"],
    what: L("Four knights come out. Then White's bishop looks at your knight. You are Black.",
      "Escono quattro cavalli. Poi l'alfiere del Bianco guarda il tuo cavallo. Tu sei il Nero.",
      "Vier Springer kommen raus. Dann schaut der weiße Läufer auf deinen Springer. Du bist Schwarz."),
    whyBad: {
      d6: L("you just wait. White pushes d4 and takes the middle. Your pieces do nothing",
        "aspetti e basta. Il Bianco spinge d4 e prende il centro. I tuoi pezzi non fanno niente",
        "du wartest nur. Weiß stößt d4 und nimmt die Mitte. Deine Figuren tun nichts"),
    },
    whyGeneric: L("White takes the middle for free. His pieces come out first",
      "il Bianco prende il centro gratis. I suoi pezzi escono per primi",
      "Weiß nimmt die Mitte gratis. Seine Figuren kommen zuerst raus"),
    doInstead: L("Play 4...Bb4. Look at his knight too. Castle. Then push ...d5 in the middle.",
      "Gioca 4...Ab4. Guarda anche tu il suo cavallo. Arrocca. Poi spingi ...d5 al centro.",
      "Spiel 4...Lb4. Schau auch auf seinen Springer. Rochiere. Dann ...d5 in der Mitte stoßen."),
  },
  {
    openingId: "london", color: "b", prefix: ["d4", "d5", "Bf4"], good: ["c5", "Nf6", "e6", "c6"],
    what: L("The London. White brings his bishop out early. He wants a slow, easy game. You are Black.",
      "La London. Il Bianco fa uscire presto l'alfiere. Vuole una partita lenta e facile. Tu sei il Nero.",
      "London. Weiß bringt seinen Läufer früh raus. Er will ein langsames, leichtes Spiel. Du bist Schwarz."),
    whyBad: {},
    whyGeneric: L("you do not attack his middle. So his slow plan works. He plays, you watch",
      "non attacchi il suo centro. Così il suo piano lento funziona. Lui gioca, tu guardi",
      "du greifst seine Mitte nicht an. Also klappt sein langsamer Plan. Er spielt, du schaust zu"),
    doInstead: L("Push 2...c5 at once. Then knight to c6. Then queen to b6: she looks at b2 and d4. Now White must defend.",
      "Spingi subito 2...c5. Poi cavallo in c6. Poi donna in b6: guarda b2 e d4. Ora il Bianco deve difendersi.",
      "Stoß sofort 2...c5. Dann Springer nach c6. Dann Dame nach b6: Sie schaut auf b2 und d4. Jetzt muss Weiß sich verteidigen."),
  },
  {
    openingId: "slav", color: "b", prefix: ["d4", "d5", "c4"], good: ["c6", "e6"],
    what: L("White offers you a pawn: 2.c4. He wants you to leave the middle. You are Black.",
      "Il Bianco ti offre un pedone: 2.c4. Vuole farti lasciare il centro. Tu sei il Nero.",
      "Weiß bietet dir einen Bauern: 2.c4. Er will, dass du die Mitte verlässt. Du bist Schwarz."),
    whyBad: {
      dxc4: L("you take the pawn and leave the middle. White takes the middle back. You waste moves to keep one pawn",
        "prendi il pedone e lasci il centro. Il Bianco si riprende il centro. Tu perdi mosse per tenere un pedone",
        "du nimmst den Bauern und verlässt die Mitte. Weiß nimmt die Mitte zurück. Du verlierst Züge für einen Bauern"),
    },
    whyGeneric: L("you leave the middle. That is exactly what White wants",
      "lasci il centro. È proprio quello che vuole il Bianco",
      "du verlässt die Mitte. Genau das will Weiß"),
    doInstead: L("Play 2...c6. Hold your d5 pawn. Bishop out to f5. Later push ...c5 or ...e5.",
      "Gioca 2...c6. Tieni il tuo pedone d5. Alfiere fuori in f5. Più tardi spingi ...c5 o ...e5.",
      "Spiel 2...c6. Halt deinen d5-Bauern. Läufer raus nach f5. Später ...c5 oder ...e5 stoßen."),
  },
  {
    openingId: "italian", color: "w", prefix: ["e4", "e5", "Nf3", "Nc6"], good: ["Bc4", "Bb5", "d4", "Nc3"],
    what: L("You are White. After 2...Nc6 you choose your plan: the Italian or the Ponziani.",
      "Tu sei il Bianco. Dopo 2...Cc6 scegli il tuo piano: l'Italiana o la Ponziani.",
      "Du bist Weiß. Nach 2...Sc6 wählst du deinen Plan: Italienisch oder Ponziani."),
    whyBad: {},
    whyGeneric: L("it does not fight for the middle. Black gets an easy game",
      "non lotta per il centro. Il Nero ha una partita facile",
      "er kämpft nicht um die Mitte. Schwarz bekommt ein leichtes Spiel"),
    doInstead: L("Play 3.Bc4 (Italian) or 3.c3 (Ponziani). Castle fast. Then c3 and d4: take the middle.",
      "Gioca 3.Ac4 (Italiana) o 3.c3 (Ponziani). Arrocca in fretta. Poi c3 e d4: prendi il centro.",
      "Spiel 3.Lc4 (Italienisch) oder 3.c3 (Ponziani). Schnell rochieren. Dann c3 und d4: nimm die Mitte."),
  },
];

const pct = (n: number) => Math.round(n);
function verdict(p: number): L3 {
  if (p < 25) return L("almost always lost", "quasi sempre perso", "fast immer verloren");
  if (p < 45) return L("lost more than you won", "perso più che vinto", "öfter verloren als gewonnen");
  if (p < 55) return L("about half the points", "circa metà dei punti", "etwa die Hälfte der Punkte");
  return L("good results", "buoni risultati", "gute Ergebnisse");
}
function numbersLine(move: string, a: { n: number; pct: number }, alt?: { move: string; n: number; pct: number }): L3 {
  const v = verdict(a.pct);
  const altEn = alt ? ` With ${alt.move}: ${pct(alt.pct)}% (${alt.n} games).` : "";
  const altIt = alt ? ` Con ${alt.move}: ${pct(alt.pct)}% (${alt.n} partite).` : "";
  const altDe = alt ? ` Mit ${alt.move}: ${pct(alt.pct)} % (${alt.n} Partien).` : "";
  void move;
  return L(
    `${a.n} times, ${v.en} (${pct(a.pct)}% of the points).${altEn}`,
    `${a.n} volte, ${v.it} (${pct(a.pct)}% dei punti).${altIt}`,
    `${a.n}-mal, ${v.de} (${pct(a.pct)} % der Punkte).${altDe}`);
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
      numbers: L(`This position came up ${atDecision.length} times in your last games.`,
        `Questa posizione è capitata ${atDecision.length} volte nelle tue ultime partite.`,
        `Diese Stellung kam ${atDecision.length}-mal in deinen letzten Partien vor.`),
      doInstead: d.doInstead, enough: false, seen: atDecision.length,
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
    what: L("Before you move, stop 10 seconds. Look: can he give check? Can he take a piece? What did his last move do?",
      "Prima di muovere, fermati 10 secondi. Guarda: può dare scacco? Può prendere un pezzo? Cosa ha fatto la sua ultima mossa?",
      "Bevor du ziehst: 10 Sekunden stoppen. Schau: Kann er Schach geben? Kann er eine Figur nehmen? Was hat sein letzter Zug getan?"),
    errorSan: "",
    errorLabel: L(`you move in about ${a.medianSecMove.toFixed(0)} seconds, you do not look, and then it is checkmate`,
      `muovi in circa ${a.medianSecMove.toFixed(0)} secondi, non guardi, e poi è scacco matto`,
      `du ziehst in etwa ${a.medianSecMove.toFixed(0)} Sekunden, schaust nicht hin, und dann ist es Matt`),
    why: L("one threat you do not see can end the game at once",
      "una minaccia che non vedi può chiudere subito la partita",
      "eine Drohung, die du nicht siehst, kann die Partie sofort beenden"),
    numbers: L(`${a.checkmateLosses} of your last ${a.lossesRecent} losses ended in checkmate. At the end you still have about ${a.medianClockLeftMin.toFixed(0)} minutes. The time is there. Use it to look.`,
      `${a.checkmateLosses} delle tue ultime ${a.lossesRecent} sconfitte sono finite in scacco matto. A fine partita ti restano circa ${a.medianClockLeftMin.toFixed(0)} minuti. Il tempo c'è. Usalo per guardare.`,
      `${a.checkmateLosses} deiner letzten ${a.lossesRecent} Niederlagen endeten mit Matt. Am Ende hast du noch etwa ${a.medianClockLeftMin.toFixed(0)} Minuten. Die Zeit ist da. Nutze sie zum Hinschauen.`),
    doInstead: L("Before every move, 10 seconds: What does he want? Check? Capture? Is my king safe? Then move.",
      "Prima di ogni mossa, 10 secondi: Cosa vuole? Scacco? Cattura? Il mio re è al sicuro? Poi muovi.",
      "Vor jedem Zug 10 Sekunden: Was will er? Schach? Schlag? Ist mein König sicher? Dann ziehen."),
    enough: recent.length >= 30 && a.checkmateLosses > 0, example: mateExample,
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
    what: L("You have one piece more. Now close the game. Trade pieces. Stop his attacks. Do not chase more pawns.",
      "Hai un pezzo in più. Ora chiudi la partita. Cambia i pezzi. Ferma i suoi attacchi. Non correre dietro ad altri pedoni.",
      "Du hast eine Figur mehr. Jetzt schließ die Partie. Tausch Figuren. Stopp seine Angriffe. Jag nicht mehr Bauern."),
    errorSan: "",
    errorLabel: L("you keep all the pieces. He attacks. You have one piece more, but he still plays",
      "tieni tutti i pezzi. Lui attacca. Hai un pezzo in più, ma lui gioca ancora",
      "du behältst alle Figuren. Er greift an. Du hast eine Figur mehr, aber er spielt noch"),
    why: L("every piece on the board can make a mistake. He wants a mess. You want quiet",
      "ogni pezzo sulla scacchiera può sbagliare. Lui vuole casino. Tu vuoi calma",
      "jede Figur auf dem Brett kann einen Fehler machen. Er will Chaos. Du willst Ruhe"),
    numbers: L(`With one piece more, you got ${pct(a.upPiece.pct)}% of the points (${a.upPiece.n} games: ${a.upPiece.w} won, ${a.upPiece.d} drawn, ${a.upPiece.l} lost). It should be near 90%.`,
      `Con un pezzo in più hai preso il ${pct(a.upPiece.pct)}% dei punti (${a.upPiece.n} partite: ${a.upPiece.w} vinte, ${a.upPiece.d} patte, ${a.upPiece.l} perse). Dovrebbe stare vicino al 90%.`,
      `Mit einer Figur mehr hast du ${pct(a.upPiece.pct)} % der Punkte geholt (${a.upPiece.n} Partien: ${a.upPiece.w} gewonnen, ${a.upPiece.d} remis, ${a.upPiece.l} verloren). Es sollten fast 90 % sein.`),
    doInstead: L("Trade pieces, not pawns. King to the middle. Make one pawn run to the end. Then push it.",
      "Cambia i pezzi, non i pedoni. Re al centro. Fai correre un pedone fino in fondo. Poi spingilo.",
      "Figuren tauschen, nicht Bauern. König in die Mitte. Lass einen Bauern bis ans Ende laufen. Dann stoß ihn."),
    enough: a.upPiece.n >= 10, example: upLost,
    train: { kind: "bot", bot: "conversion" },
  };
  // Queenless endgames
  const queenlessLost = findExample(rows, (r) => {
    if (r.score !== 0) return false;
    const b = new Chess();
    for (const s of r.sans) if (!replayMove(b, s)) break;
    return !b.board().some((row) => row.some((p) => p?.type === "q"));
  });
  out["endgame"] = {
    id: "exp-endgame", line: [], lineColor: "w",
    what: L("No queens on the board. Now the king is a fighter. Bring him to the middle. The rook must attack, not wait.",
      "Niente dame sulla scacchiera. Ora il re è un combattente. Portalo al centro. La torre deve attaccare, non aspettare.",
      "Keine Damen auf dem Brett. Jetzt ist der König ein Kämpfer. Bring ihn in die Mitte. Der Turm muss angreifen, nicht warten."),
    errorSan: "",
    errorLabel: L("the queens are gone, but your king stays at home. Your rook only waits",
      "le dame non ci sono più, ma il tuo re resta a casa. La tua torre aspetta e basta",
      "die Damen sind weg, aber dein König bleibt zu Hause. Dein Turm wartet nur"),
    why: L("with no queens, nobody gives checkmate fast. A king at home is one piece less",
      "senza dame, nessuno dà matto in fretta. Un re a casa è un pezzo in meno",
      "ohne Damen gibt niemand schnell Matt. Ein König zu Hause ist eine Figur weniger"),
    numbers: L(`With no queens, you got ${pct(a.queenless.pct)}% of the points (${a.queenless.n} games: ${a.queenless.w} won, ${a.queenless.d} drawn, ${a.queenless.l} lost).`,
      `Senza dame hai preso il ${pct(a.queenless.pct)}% dei punti (${a.queenless.n} partite: ${a.queenless.w} vinte, ${a.queenless.d} patte, ${a.queenless.l} perse).`,
      `Ohne Damen hast du ${pct(a.queenless.pct)} % der Punkte geholt (${a.queenless.n} Partien: ${a.queenless.w} gewonnen, ${a.queenless.d} remis, ${a.queenless.l} verloren).`),
    doInstead: L("King to the middle at once. Rook behind the pawn that runs — yours or his. Learn two endgames: Lucena (how a rook wins) and Philidor (how it draws).",
      "Re subito al centro. Torre dietro il pedone che corre — tuo o suo. Impara due finali: Lucena (come la torre vince) e Philidor (come pareggia).",
      "König sofort in die Mitte. Turm hinter den Bauern, der läuft — deinen oder seinen. Lern zwei Endspiele: Lucena (wie ein Turm gewinnt) und Philidor (wie er remis hält)."),
    enough: a.queenless.n >= 10, example: queenlessLost,
    train: { kind: "bot", bot: "endgame" },
  };
  // White repertoire
  const italian = openingExplanation(rows, "italian");
  if (italian) out["white"] = italian;
  // Time use
  out["time"] = {
    id: "exp-time", line: [], lineColor: "w",
    what: L("You have 10 minutes. Minutes you do not use buy nothing.",
      "Hai 10 minuti. I minuti che non usi non comprano niente.",
      "Du hast 10 Minuten. Minuten, die du nicht nutzt, kaufen nichts."),
    errorSan: "",
    errorLabel: L(`you move in about ${a.medianSecMove.toFixed(0)} seconds and finish with about ${a.medianClockLeftMin.toFixed(0)} minutes left`,
      `muovi in circa ${a.medianSecMove.toFixed(0)} secondi e finisci con circa ${a.medianClockLeftMin.toFixed(0)} minuti rimasti`,
      `du ziehst in etwa ${a.medianSecMove.toFixed(0)} Sekunden und endest mit etwa ${a.medianClockLeftMin.toFixed(0)} Minuten übrig`),
    why: L("you play blitz in a rapid game. Fast moves, no look, big mistakes",
      "giochi a blitz in una partita rapid. Mosse veloci, niente sguardo, errori grossi",
      "du spielst Blitz in einer Rapid-Partie. Schnelle Züge, kein Hinschauen, große Fehler"),
    numbers: L(`About ${a.medianSecMove.toFixed(0)} seconds per move. About ${a.medianClockLeftMin.toFixed(0)} minutes left at the end. And ${a.checkmateLosses} losses by checkmate.`,
      `Circa ${a.medianSecMove.toFixed(0)} secondi a mossa. Circa ${a.medianClockLeftMin.toFixed(0)} minuti rimasti alla fine. E ${a.checkmateLosses} sconfitte per scacco matto.`,
      `Etwa ${a.medianSecMove.toFixed(0)} Sekunden pro Zug. Etwa ${a.medianClockLeftMin.toFixed(0)} Minuten übrig am Ende. Und ${a.checkmateLosses} Niederlagen durch Matt.`),
    doInstead: L("Use your free minutes: 10 seconds of looking before every move. More time when you take a piece or move the king.",
      "Usa i minuti gratis: 10 secondi di sguardo prima di ogni mossa. Più tempo quando prendi un pezzo o muovi il re.",
      "Nutze deine freien Minuten: 10 Sekunden hinschauen vor jedem Zug. Mehr Zeit, wenn du eine Figur nimmst oder den König ziehst."),
    enough: recent.length >= 30 && a.medianSecMove > 0 && a.medianSecMove < 8, example: mateExample,
    train: { kind: "bot", bot: "antiblunder" },
  };
  return out;
}
