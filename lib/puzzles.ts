import type { Lang } from "./i18n";
export interface Puzzle {
  id: string; fen: string; solution: string[]; theme: string; rating: number;
  title: Record<Lang, string>;
}
const p = (id: string, fen: string, solution: string, theme: string, rating: number,
  en: string, it: string, de: string): Puzzle =>
  ({ id, fen, solution: solution.split(" "), theme, rating, title: { en, it, de } });

export const PUZZLES: Puzzle[] = [
  p("pz-backrank", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "Rd8#", "backrank", 600,
    "Mate on the last row", "Matto sull'ultima riga", "Matt auf der letzten Reihe"),
  p("pz-queenmate", "7k/6pp/8/8/8/8/6PP/3Q2K1 w - - 0 1", "Qd8#", "mate", 650,
    "Queen mate", "Matto di donna", "Damenmatt"),
  p("pz-smothered", "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1", "Nf7#", "mate", 900,
    "Knight mate, king trapped", "Matto di cavallo, re intrappolato", "Springermatt, König gefangen"),
  p("pz-fork", "r3k3/8/8/3N4/8/8/P7/4K3 w - - 0 1", "Nc7+", "fork", 700,
    "Knight attacks two at once", "Cavallo attacca due insieme", "Springer greift zwei zugleich an"),
  p("pz-royalfork", "2q3k1/8/8/3N4/8/8/8/4K3 w - - 0 1", "Ne7+", "fork", 800,
    "Attack the queen", "Attacca la donna", "Dame angreifen"),
  p("pz-pin", "4k3/8/2q5/8/P7/8/8/4KB2 w - - 0 1", "Bb5", "pin", 650,
    "Stop the queen from moving", "Blocca la donna", "Halte die Dame fest"),
  p("pz-skewer", "4k3/8/8/8/8/8/4q3/4R1K1 w - - 0 1", "Rxe2+", "skewer", 700,
    "Win the queen", "Vinci la donna", "Dame gewinnen"),
  p("pz-hanging", "4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1", "Rxd5", "hanging", 550,
    "Free queen", "Donna gratis", "Gratis Dame"),
  p("pz-discovery", "4k3/8/2P5/1q6/4B3/8/8/4R1K1 w - - 0 1", "Bd3+", "discovery", 850,
    "Move one, the other checks", "Muovi uno, l'altro dà scacco", "Einer zieht, der andere gibt Schach"),
  p("pz-mate2", "r5k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1", "Qd8+ Rxd8 Rxd8#", "mate", 950,
    "Mate in 2", "Matto in 2", "Matt in 2"),
  p("pz-arabo", "7k/6R1/5N2/8/8/8/8/6K1 w - - 0 1", "Rh7#", "mate", 600,
    "Rook mate", "Matto di torre", "Turmmatt"),
  p("pz-ladder", "7k/R7/8/8/8/8/8/1R4K1 w - - 0 1", "Rb8#", "mate", 800,
    "Two rooks push the king", "Due torri spingono il re", "Zwei Türme schieben den König"),
  p("pz-fork2", "3r3k/8/8/4N3/8/8/6PP/6K1 w - - 0 1", "Nf7+", "fork", 750,
    "Attack king and rook", "Attacca re e torre", "König und Turm angreifen"),
  p("pz-pin2", "4k3/8/7b/8/8/8/P7/2B1K3 w - - 0 1", "Bxh6", "hanging", 500,
    "Free bishop", "Alfiere gratis", "Gratis Läufer"),
  p("pz-queenfork", "q3k3/8/8/8/8/8/8/4K2R w - - 0 1", "Rh8+", "skewer", 900,
    "Check and win", "Scacco e vinci", "Schach und gewinnen"),
  p("pz-promote", "6k1/2P2ppp/8/8/8/8/8/4K3 w - - 0 1", "c8=Q#", "mate", 550,
    "Promote", "Promuovi", "Umwandeln"),
  p("pz-mate-bishop", "5rk1/5ppp/8/7Q/8/3B4/8/6K1 w - - 0 1", "Qxh7#", "mate", 850,
    "Break the king's cover", "Rompi il riparo del re", "Die Deckung des Königs brechen"),
  p("pz-rookfork", "4k2r/8/8/8/8/8/8/R5K1 w - - 0 1", "Ra8+", "skewer", 800,
    "Rook check", "Scacco di torre", "Turmschach"),
];
export const THEMES = ["mate", "fork", "pin", "skewer", "backrank", "hanging", "discovery"];
