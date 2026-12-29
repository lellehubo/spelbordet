# Hönshjärnor

Ett frågespel över videolänk för två till fyra lag. Eget namn, egna regler, egna frågor och egen grafik.
Efterföljare till första Spelbordet (ligger kvar på `main`). Version 2.0.0 (tidigare Långbordet), 2026-12-29.

## Köra
    npm install && npm start        # http://localhost:8080, kamera kräver localhost eller https
    npm test                        # spelmotorn, bland annat 300 slumpade partier
    node test/spela.mjs [url]       # helt parti: laptop, platta och mobil med låtsaskamera
    node test/fyra.mjs [url] relay  # fyra mobiler, all video genom reläet
Webbläsartesterna kräver Playwright. Ensam vid datorn: öppna länken i två flikar, lägg till `&enhet=2` i den ena.

## Delar
| Fil | Roll |
|---|---|
| `lib/engine.js` | Reglerna. Ren tillståndsmotor, servern avgör alltid |
| `lib/turn.js` | Videorelä (TURN över TCP) i samma process, för nät där direktkontakt inte går |
| `server.js` | Webbserver, realtid, signalering, sparade bord |
| `public/` | Klienten, utan byggsteg |
| `data/fragor.txt` | 320 frågor i 20 ämnen: `fråga|svar` |

## Video och ljud
Bild och ljud går krypterat direkt mellan platserna. Skärmar på samma plats kopplas aldrig ihop, och en skärm per plats
äger mikrofon och högtalare. Försvinner den tar nästa över. Går direktkontakt inte används reläet, som bara ser krypterade paket.
Inget spelas in. Servern sparar namn, plats, ställning och använda frågor i 60 dagar.

## Spela med en riktig låda
Välj *Vår egen låda* i lobbyn: skriv in era ämnen och ställ in husreglerna för ägg. En extra mobil på samma plats kan bli
*bordskamera* och visa det riktiga brädet live för de andra. Kameran är ingen spelare och har aldrig ljud. Testas med `node test/kamera.mjs`.

## Miljövariabler
`PORT`, `TURN_PORT` (3478), `TURN_SECRET`, `TURN_PUBLIC` (host:port, annars Railways TCP-proxy), `DATA_DIR` (annars Railways volym).

## Licenser
Typsnitt: Chango, Titan One och Familjen Grotesk (OFL). Ikoner: Lucide (ISC).
