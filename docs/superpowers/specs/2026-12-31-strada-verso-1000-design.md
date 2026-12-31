# Strada verso 1000 — progetto

## Perché
L'utente è fermo a circa 800 (rapid Chess.com) e vuole arrivare a 1000, con 20
minuti al giorno. L'app deve allenare le SUE debolezze, ricavate dalle sue
partite vere.

## Obiettivi
- Diagnosi automatica sulle ultime 50 partite rapid.
- Le 3 debolezze che costano più punti, con esempi dalle sue partite.
- Allenamento sulle posizioni in cui ha sbagliato, ripetute nel tempo.
- Una sessione di oggi (20 minuti) costruita sulla debolezza numero 1.
- Vedere se rating ed errori migliorano nelle partite nuove.

## Non obiettivi / da evitare
- Nessun account, server o database: tutto resta sul telefono.
- Nessuna promessa di rating.
- Niente testi ripetuti: una riga visibile, il resto si apre a richiesta.
- Non sostituisce il coach esistente con un muro di numeri.

## Strade considerate
1. **Regole più motore interno, nel telefono** (scelta). Gratis, privato,
   prevedibile; riconosce gli errori grossi, non le finezze. A 800 bastano.
2. Stockfish nel telefono: più preciso, ma pesante e lento; rinviato.
3. Spiegazioni generate da un'IA: servono server, chiave e costi per uso; no.

## Diagnosi
Per ogni mossa dell'utente si confronta la mossa giocata con la migliore.
Conta solo l'errore grosso (perdita di almeno 220 centesimi di pedone).
Ogni errore riceve UN tipo, nel primo ordine che vale:

| Tipo | Regola |
|---|---|
| Matto subìto | la mossa permette il matto all'avversario |
| Matto mancato | c'era un matto e non l'ha giocato |
| Forchetta subìta | la risposta migliore, senza catturare, attacca due pezzi di valore |
| Pezzo regalato | la risposta migliore cattura e guadagna materiale |
| Occasione mancata | la mossa migliore catturava o vinceva materiale |
| Altro errore | tutto il resto |

In più, per ogni errore: fretta (meno di 5 secondi), già in vantaggio
(almeno +3), fase della partita.

**Costo** di un tipo: punti persi nelle partite il cui primo errore grosso è di
quel tipo (sconfitta = 1, patta = 0,5). Ordina le debolezze. "Altro" non entra
fra le prime 3 se esistono tipi con un allenamento preciso.

La diagnosi lavora a piccoli pezzi senza bloccare lo schermo, mostra
l'avanzamento, salva ciò che ha fatto e riprende; le volte dopo analizza solo
le partite nuove. Tempo stimato per la prima: 1–4 minuti.

## Allenamento
- Ogni errore diventa una scheda: la posizione prima della mossa.
- È giusta ogni mossa quasi buona quanto la migliore (perdita sotto 100).
- Ripetizione: corretta → torna dopo 1, 3, 7, 16 giorni; sbagliata → domani.
  Alla quarta risposta corretta di fila la scheda è imparata.

## Sessione di oggi (20 minuti)
1. 2 minuti: la regola della debolezza numero 1 (una riga, dettagli a richiesta).
2. 8 minuti: fino a 8 schede, prima quelle scadute, poi della debolezza 1, 2, 3.
3. 10 minuti: una partita con il bot adatto alla debolezza.

## Obiettivo e progressi
- In Panoramica: rating di oggi, obiettivo 1000 (modificabile), quanto manca.
- Per ogni debolezza: errori per partita nelle ultime 20 e nelle 20 precedenti.
  Con meno di 10 partite per parte si scrive che è presto per dirlo.

## Dati salvati
`errors` (al massimo 12 per partita), le ultime 60 partite analizzate, `cards`
(stato di ripetizione), `goal`. Entrano in esporta/importa e sono controllati
come il resto. I salvataggi esistenti restano validi.

## Lasciato a chi costruisce
Nomi dei file, impaginazione, testi (IT/EN/DE, semplici).
