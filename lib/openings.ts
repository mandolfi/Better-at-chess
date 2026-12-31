import type { Lang } from "./i18n";
export type L3 = Record<Lang, string>;
export interface Variant { id: string; name: L3; line: string[]; }
export interface Opening {
  id: string; color: "w" | "b"; /** Half-moves needed to call a game this opening. */ min: number; name: L3; idea: L3; trap: L3; plan: L3; variants: Variant[];
}
const v = (id: string, en: string, it: string, de: string, line: string): Variant =>
  ({ id, name: { en, it, de }, line: line.split(" ") });

export const OPENINGS: Opening[] = [
  { id: "italian", color: "w", min: 5,
    name: { en: "Italian Game", it: "Partita Italiana", de: "Italienische Partie" },
    idea: { en: "Bishop looks at f7, the weak pawn near his king. Castle fast. Then c3 and d4: take the middle.", it: "L'alfiere guarda f7, il pedone debole vicino al suo re. Arrocca in fretta. Poi c3 e d4: prendi il centro.", de: "Der Läufer schaut auf f7, den schwachen Bauern bei seinem König. Schnell rochieren. Dann c3 und d4: nimm die Mitte." },
    trap: { en: "Watch out: knight to g5 attacks f7. If he does not see it, he loses.", it: "Attenzione: cavallo in g5 attacca f7. Se lui non lo vede, perde.", de: "Achtung: Springer nach g5 greift f7 an. Wenn er es nicht sieht, verliert er." },
    plan: { en: "Rook to e1. Pawn to a4. Knight goes d2-f1-g3, near his king.", it: "Torre in e1. Pedone in a4. Il cavallo va d2-f1-g3, vicino al suo re.", de: "Turm nach e1. Bauer nach a4. Der Springer geht d2-f1-g3, nahe an seinen König." },
    variants: [
      v("italian-pianissimo", "Giuoco Pianissimo", "Giuoco Pianissimo", "Giuoco Pianissimo", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 a6 Bb3 Ba7 O-O d6"),
      v("italian-two-knights", "Two Knights", "Difesa dei Due Cavalli", "Zweispringerspiel", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 O-O O-O d6"),
      v("italian-evans", "Evans Gambit", "Gambetto Evans", "Evans-Gambit", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O"),
      v("italian-ng5", "Fried Liver Attack", "Attacco Fegatello", "Fried-Liver-Angriff", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+"),
    ] },
  { id: "ponziani", color: "w", min: 5,
    name: { en: "Ponziani Opening", it: "Apertura Ponziani", de: "Ponziani-Eröffnung" },
    idea: { en: "Pawn to c3 first. Then d4: take the middle and attack his e5 pawn.", it: "Prima pedone in c3. Poi d4: prendi il centro e attacchi il suo pedone e5.", de: "Erst Bauer nach c3. Dann d4: nimm die Mitte und greif seinen e5-Bauern an." },
    trap: { en: "Watch out: queen to a4 with check. She attacks king and pieces at the same time.", it: "Attenzione: donna in a4 con scacco. Attacca re e pezzi insieme.", de: "Achtung: Dame nach a4 mit Schach. Sie greift König und Figuren zugleich an." },
    plan: { en: "Take the middle. Bring pieces out fast. Attack his knight: it cannot move well.", it: "Prendi il centro. Fai uscire i pezzi in fretta. Attacca il suo cavallo: si muove male.", de: "Nimm die Mitte. Bring die Figuren schnell raus. Greif seinen Springer an: Er kann sich schlecht bewegen." },
    variants: [
      v("ponziani-jaenisch", "Jaenisch Counterattack", "Controattacco Jaenisch", "Jaenisch-Gegenangriff", "e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 Ng6"),
      v("ponziani-steinitz", "Steinitz Variation", "Variante Steinitz", "Steinitz-Variante", "e4 e5 Nf3 Nc6 c3 d5 Bb5 dxe4 Nxe5 Qd5 Qa4 Ne7"),
    ] },
  { id: "scotch", color: "b", min: 5,
    name: { en: "Scotch Game (as Black)", it: "Partita Scozzese (col Nero)", de: "Schottische Partie (mit Schwarz)" },
    idea: { en: "Take on d4. Bring pieces out. Never …f6: it makes your king weak.", it: "Prendi in d4. Fai uscire i pezzi. Mai …f6: rende debole il tuo re.", de: "Schlag auf d4. Bring die Figuren raus. Nie …f6: Das macht deinen König schwach." },
    trap: { en: "Watch out: …f6 loses. Queen to h5 with check, and your king is in trouble.", it: "Attenzione: …f6 perde. Donna in h5 con scacco, e il tuo re è nei guai.", de: "Achtung: …f6 verliert. Dame nach h5 mit Schach, und dein König hat Probleme." },
    plan: { en: "Castle. Push …d6 or …d5. Keep your pieces active: they must attack, not wait.", it: "Arrocca. Spingi …d6 o …d5. Pezzi attivi: devono attaccare, non aspettare.", de: "Rochiere. Stoß …d6 oder …d5. Figuren aktiv: Sie müssen angreifen, nicht warten." },
    variants: [
      v("scotch-main", "Main line ...exd4", "Linea principale ...exd4", "Hauptlinie ...exd4", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5"),
      v("scotch-steinitz", "Steinitz ...Qh4", "Steinitz ...Dh4", "Steinitz ...Dh4", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nc3 Bb4 Be2 Qxe4 Nf3 Bxc3+ bxc3 d6"),
      v("scotch-gambit", "Scotch Gambit", "Gambetto Scozzese", "Schottisches Gambit", "e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bc5 c3 Nf6 e5 d5"),
    ] },
  { id: "ruy-lopez", color: "b", min: 5,
    name: { en: "Ruy Lopez (as Black)", it: "Ruy Lopez (col Nero)", de: "Spanische Partie (mit Schwarz)" },
    idea: { en: "Play …a6. Ask his bishop: where do you go? Knight out, castle, later …d5.", it: "Gioca …a6. Chiedi al suo alfiere: dove vai? Cavallo fuori, arrocco, più tardi …d5.", de: "Spiel …a6. Frag seinen Läufer: Wohin gehst du? Springer raus, rochieren, später …d5." },
    trap: { en: "Watch out: his bishop on b3 can get trapped by …a6, …b5, …c4. That is good for you.", it: "Attenzione: il suo alfiere in b3 può restare intrappolato da …a6, …b5, …c4. Bene per te.", de: "Achtung: Sein Läufer auf b3 kann durch …a6, …b5, …c4 gefangen werden. Gut für dich." },
    plan: { en: "Middle stays closed. Play on the left side. Push …c5 and …d5 when you can.", it: "Il centro resta chiuso. Gioca sul lato sinistro. Spingi …c5 e …d5 quando puoi.", de: "Die Mitte bleibt zu. Spiel auf der linken Seite. Stoß …c5 und …d5, wenn du kannst." },
    variants: [
      v("ruy-morphy", "Morphy Defence", "Difesa Morphy", "Morphy-Verteidigung", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"),
      v("ruy-exchange", "Exchange Variation", "Variante di Cambio", "Abtauschvariante", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5"),
    ] },
  { id: "four-knights", color: "b", min: 6,
    name: { en: "Four Knights (as Black)", it: "Quattro Cavalli (col Nero)", de: "Vierspringerspiel (mit Schwarz)" },
    idea: { en: "Copy his moves. Bishop to b4: look at his knight. Castle, then …d5.", it: "Copia le sue mosse. Alfiere in b4: guarda il suo cavallo. Arrocca, poi …d5.", de: "Kopier seine Züge. Läufer nach b4: schau auf seinen Springer. Rochiere, dann …d5." },
    trap: { en: "Watch out: he can give a knight on e5. Stay calm. Take it back with your knight.", it: "Attenzione: lui può dare un cavallo in e5. Resta calmo. Riprendilo col tuo cavallo.", de: "Achtung: Er kann einen Springer auf e5 geben. Bleib ruhig. Nimm ihn mit deinem Springer zurück." },
    plan: { en: "First make it equal. Then play in the middle and on the left side.", it: "Prima pareggia. Poi gioca al centro e sul lato sinistro.", de: "Erst ausgleichen. Dann in der Mitte und auf der linken Seite spielen." },
    variants: [
      v("four-knights-spanish", "Spanish Four Knights", "Quattro Cavalli Spagnola", "Spanisches Vierspringerspiel", "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3"),
      v("four-knights-scotch", "Scotch Four Knights", "Quattro Cavalli Scozzese", "Schottisches Vierspringerspiel", "e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5"),
    ] },
  { id: "scandinavian", color: "b", min: 2,
    name: { en: "Scandinavian Defence", it: "Difesa Scandinava", de: "Skandinavische Verteidigung" },
    idea: { en: "Attack his e4 pawn at once. Queen to d6 or a5. Solid and simple.", it: "Attacca subito il suo pedone e4. Donna in d6 o a5. Solido e semplice.", de: "Greif sofort seinen e4-Bauern an. Dame nach d6 oder a5. Solide und einfach." },
    trap: { en: "Watch out: queen to a4 with check can win a piece if he is greedy.", it: "Attenzione: donna in a4 con scacco può vincere un pezzo se lui è avido.", de: "Achtung: Dame nach a4 mit Schach kann eine Figur gewinnen, wenn er gierig ist." },
    plan: { en: "Pawn to c6. Bishop to f5. Castle. Later push …e5.", it: "Pedone in c6. Alfiere in f5. Arrocca. Più tardi spingi …e5.", de: "Bauer nach c6. Läufer nach f5. Rochiere. Später …e5 stoßen." },
    variants: [
      v("scandi-qd6", "Modern ...Qd6", "Moderna ...Dd6", "Modern ...Dd6", "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 c6 Bc4 Bf5"),
      v("scandi-qa5", "Classical ...Qa5", "Classica ...Da5", "Klassisch ...Da5", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5"),
      v("scandi-anti", "Anti-Scandinavian (White)", "Anti-Scandinava (Bianco)", "Anti-Skandinavisch (Weiß)", "e4 d5 e5 c5 d4 Nc6 Nf3 Bg4 Be2 e6 O-O"),
    ] },
  { id: "french", color: "b", min: 2,
    name: { en: "French Defence", it: "Difesa Francese", de: "Französische Verteidigung" },
    idea: { en: "Solid pawns. Then attack the middle with …c5 and …f6.", it: "Pedoni solidi. Poi attacca il centro con …c5 e …f6.", de: "Solide Bauern. Dann die Mitte mit …c5 und …f6 angreifen." },
    trap: { en: "Watch out: bishop takes h7 with check if your king stays in the middle.", it: "Attenzione: alfiere prende h7 con scacco se il tuo re resta al centro.", de: "Achtung: Läufer nimmt h7 mit Schach, wenn dein König in der Mitte bleibt." },
    plan: { en: "Free your bishop on c8: it is locked in. Attack his d4 pawn. Play on the left.", it: "Libera l'alfiere in c8: è chiuso dentro. Attacca il suo pedone d4. Gioca a sinistra.", de: "Befrei deinen Läufer auf c8: Er ist eingesperrt. Greif seinen d4-Bauern an. Spiel links." },
    variants: [
      v("french-advance", "Advance Variation", "Variante di Avanzata", "Vorstoßvariante", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6"),
      v("french-exchange", "Exchange Variation", "Variante di Cambio", "Abtauschvariante", "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O"),
    ] },
  { id: "caro-kann", color: "b", min: 2,
    name: { en: "Caro-Kann Defence", it: "Difesa Caro-Kann", de: "Caro-Kann-Verteidigung" },
    idea: { en: "Attack his e4 pawn. Your pawns stay solid. Your bishop comes out free.", it: "Attacca il suo pedone e4. I tuoi pedoni restano solidi. Il tuo alfiere esce libero.", de: "Greif seinen e4-Bauern an. Deine Bauern bleiben solide. Dein Läufer kommt frei raus." },
    trap: { en: "Watch out: mate traps near d6 if he pushes too far.", it: "Attenzione: trappole di matto vicino a d6 se lui spinge troppo.", de: "Achtung: Mattfallen nahe d6, wenn er zu weit stößt." },
    plan: { en: "Bishop to f5. Pawn to e6. Castle. Good pawns for the end of the game.", it: "Alfiere in f5. Pedone in e6. Arrocca. Pedoni buoni per la fine della partita.", de: "Läufer nach f5. Bauer nach e6. Rochiere. Gute Bauern für das Ende der Partie." },
    variants: [
      v("caro-advance", "Advance Variation", "Variante di Avanzata", "Vorstoßvariante", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7"),
      v("caro-classical", "Classical Variation", "Variante Classica", "Klassische Variante", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"),
    ] },
  { id: "sicilian", color: "b", min: 2,
    name: { en: "Sicilian Defence", it: "Difesa Siciliana", de: "Sizilianische Verteidigung" },
    idea: { en: "Fight for d4. Play on the c-file: the vertical line c. Attack there.", it: "Lotta per d4. Gioca sulla colonna c: la linea verticale c. Attacca lì.", de: "Kämpf um d4. Spiel auf der c-Linie: die senkrechte Linie c. Greif dort an." },
    trap: { en: "Watch out: he can offer a pawn (Smith-Morra). Do not take it, or give it back safe.", it: "Attenzione: lui può offrire un pedone (Smith-Morra). Non prenderlo, o restituiscilo in sicurezza.", de: "Achtung: Er kann einen Bauern bieten (Smith-Morra). Nimm ihn nicht, oder gib ihn sicher zurück." },
    plan: { en: "Pawns to d6 and a6. Knight to f6. Then …e5 or …e6 in the middle.", it: "Pedoni in d6 e a6. Cavallo in f6. Poi …e5 o …e6 al centro.", de: "Bauern nach d6 und a6. Springer nach f6. Dann …e5 oder …e6 in der Mitte." },
    variants: [
      v("sicilian-najdorf", "Najdorf", "Najdorf", "Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6"),
      v("sicilian-alapin", "Alapin (White)", "Alapin (Bianco)", "Alapin (Weiß)", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6"),
    ] },
  { id: "slav", color: "b", min: 4,
    name: { en: "Slav Defence", it: "Difesa Slava", de: "Slawische Verteidigung" },
    idea: { en: "Pawn to c6: hold your d5 pawn. Your bishop stays free. Middle solid.", it: "Pedone in c6: tieni il tuo pedone d5. L'alfiere resta libero. Centro solido.", de: "Bauer nach c6: halt deinen d5-Bauern. Dein Läufer bleibt frei. Mitte solide." },
    trap: { en: "Watch out: take on c4, then …b5. You keep the pawn if he is slow.", it: "Attenzione: prendi in c4, poi …b5. Tieni il pedone se lui è lento.", de: "Achtung: auf c4 schlagen, dann …b5. Du behältst den Bauern, wenn er langsam ist." },
    plan: { en: "Bishop to f5. Pawn to e6. Knight to d7. Later push …c5 or …e5.", it: "Alfiere in f5. Pedone in e6. Cavallo in d7. Più tardi spingi …c5 o …e5.", de: "Läufer nach f5. Bauer nach e6. Springer nach d7. Später …c5 oder …e5 stoßen." },
    variants: [
      v("slav-main", "Main line", "Linea principale", "Hauptlinie", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4"),
      v("slav-exchange", "Exchange Slav", "Slava di Cambio", "Abtauschslawisch", "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5"),
    ] },
  { id: "london", color: "b", min: 3,
    name: { en: "London System (as Black)", it: "Sistema London (col Nero)", de: "Londoner System (mit Schwarz)" },
    idea: { en: "Push …c5. Queen to b6: she looks at b2 and d4. He must defend.", it: "Spingi …c5. Donna in b6: guarda b2 e d4. Lui deve difendersi.", de: "Stoß …c5. Dame nach b6: Sie schaut auf b2 und d4. Er muss sich verteidigen." },
    trap: { en: "Watch out: queen takes b2 wins a pawn if he forgets rook to b1.", it: "Attenzione: donna prende b2 vince un pedone se lui dimentica torre in b1.", de: "Achtung: Dame nimmt b2 gewinnt einen Bauern, wenn er Turm nach b1 vergisst." },
    plan: { en: "Trade his bishop. Open the c-file. Attack his d4 pawn.", it: "Cambia il suo alfiere. Apri la colonna c. Attacca il suo pedone d4.", de: "Tausch seinen Läufer. Öffne die c-Linie. Greif seinen d4-Bauern an." },
    variants: [
      v("london-black", "Anti-London ...c5", "Anti-London ...c5", "Anti-London ...c5", "d4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 cxd4 exd4 Bf5"),
      v("london-white", "London (White)", "London (Bianco)", "London (Weiß)", "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6"),
    ] },
  { id: "vienna", color: "w", min: 3,
    name: { en: "Vienna Game", it: "Partita Viennese", de: "Wiener Partie" },
    idea: { en: "Knight to c3 first. Then push f4: attack near his king.", it: "Prima cavallo in c3. Poi spingi f4: attacco vicino al suo re.", de: "Erst Springer nach c3. Dann f4 stoßen: Angriff nahe seinem König." },
    trap: { en: "Watch out: f4-f5 and queen to h5 hurt a king with no cover.", it: "Attenzione: f4-f5 e donna in h5 fanno male a un re senza riparo.", de: "Achtung: f4-f5 und Dame nach h5 tun einem König ohne Deckung weh." },
    plan: { en: "Attack near his king. Bishop to c4, queen to f3. Sometimes castle long (king to the left).", it: "Attacca vicino al suo re. Alfiere in c4, donna in f3. A volte arrocco lungo (re a sinistra).", de: "Greif nahe seinem König an. Läufer nach c4, Dame nach f3. Manchmal lang rochieren (König nach links)." },
    variants: [
      v("vienna-main", "Vienna Gambit", "Gambetto Viennese", "Wiener Gambit", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Nc6 Qe2 Nxc3"),
      v("vienna-quiet", "Quiet Vienna", "Viennese tranquilla", "Ruhiges Wiener", "e4 e5 Nc3 Nf6 Bc4 Bc5 d3 d6 f4 Nc6 Nf3 Bg4"),
    ] },
  { id: "philidor", color: "b", min: 4,
    name: { en: "Philidor Defence", it: "Difesa Philidor", de: "Philidor-Verteidigung" },
    idea: { en: "Hold e5 with pawn to d6. Solid, but slow. Later push …d5.", it: "Tieni e5 col pedone in d6. Solido, ma lento. Più tardi spingi …d5.", de: "Halt e5 mit Bauer nach d6. Solide, aber langsam. Später …d5 stoßen." },
    trap: { en: "Watch out: Legal's mate. If your bishop goes to g4 careless, he can mate you.", it: "Attenzione: matto di Légal. Se il tuo alfiere va in g4 senza cura, lui può darti matto.", de: "Achtung: Legals Matt. Wenn dein Läufer sorglos nach g4 geht, kann er dich matt setzen." },
    plan: { en: "Knight to f6, bishop to e7, castle. Then …c6 and push …d5.", it: "Cavallo in f6, alfiere in e7, arrocca. Poi …c6 e spingi …d5.", de: "Springer nach f6, Läufer nach e7, rochieren. Dann …c6 und …d5 stoßen." },
    variants: [
      v("philidor-main", "Main line", "Linea principale", "Hauptlinie", "e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O"),
    ] },
  { id: "queens-gambit", color: "w", min: 3,
    name: { en: "Queen's Gambit", it: "Gambetto di Donna", de: "Damengambit" },
    idea: { en: "Offer the c4 pawn. He takes or not: you want the middle.", it: "Offri il pedone c4. Lui prende o no: tu vuoi il centro.", de: "Biete den c4-Bauern. Er nimmt oder nicht: Du willst die Mitte." },
    trap: { en: "Watch out: knight takes d5 loses. He takes back and queen to a5 with check wins a piece.", it: "Attenzione: cavallo prende d5 perde. Lui riprende e donna in a5 con scacco vince un pezzo.", de: "Achtung: Springer nimmt d5 verliert. Er nimmt zurück und Dame nach a5 mit Schach gewinnt eine Figur." },
    plan: { en: "Push b4-b5 on the left, or push e4 in the middle.", it: "Spingi b4-b5 a sinistra, o spingi e4 al centro.", de: "Stoß b4-b5 links, oder e4 in der Mitte." },
    variants: [
      v("qg-declined", "Declined", "Rifiutato", "Abgelehnt", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6"),
      v("qg-accepted", "Accepted", "Accettato", "Angenommen", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6"),
    ] },
  { id: "kings-indian", color: "b", min: 4,
    name: { en: "King's Indian Defence", it: "Difesa Indiana di Re", de: "Königsindische Verteidigung" },
    idea: { en: "Give him the middle first. Bishop in the corner (g7). Then hit back with …e5 or …c5.", it: "Prima dagli il centro. Alfiere nell'angolo (g7). Poi colpisci con …e5 o …c5.", de: "Gib ihm zuerst die Mitte. Läufer in die Ecke (g7). Dann mit …e5 oder …c5 zurückschlagen." },
    trap: { en: "Watch out: pawns …f5-f4 run at his king if he plays slow.", it: "Attenzione: i pedoni …f5-f4 corrono verso il suo re se lui gioca lento.", de: "Achtung: Die Bauern …f5-f4 laufen auf seinen König zu, wenn er langsam spielt." },
    plan: { en: "Attack near his king: …f5, …g5, rook to f6 then h6.", it: "Attacca vicino al suo re: …f5, …g5, torre in f6 poi h6.", de: "Greif nahe seinem König an: …f5, …g5, Turm nach f6 dann h6." },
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
    if (m >= o.min && (!best || m > best.matched)) best = { opening: o, variant: vr, matched: m };
  }
  return best;
}
