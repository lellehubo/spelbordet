# Spelkväll

Hjälper er att spela **ert eget fysiska frågespel** över videolänk. Appen innehåller inga frågor och inget bräde: de ligger på ert bord.
Den ger bild och ljud, visar brädet live och håller ordning på brickor, turer, utmaningar och poäng. Version 3.8.0, 2026-12-29.

Arkiv i samma repo: grenen `honshjarnor` (Hönshjärnor, eget knasigt frågespel) och `main` (första Spelbordet).

## Köra
    npm install && npm start            # http://localhost:8080
    npm test                            # reglerna, bland annat 300 slumpade partier
    node test/kvall.mjs [url]           # hel kväll: en skärm per plats plus brädeskamera
    node test/kvall.mjs [url] person    # fyra mobiler, var och en för sig
Webbläsartestet kräver Playwright.

## Delar
`public/track.js` brädet som ljusslinga · `lib/engine.js` regler och tillstånd, `RULES` högst upp är standardpoängen · `lib/turn.js` videorelä · `server.js` realtid och sparade rum · `public/` klienten, utan byggsteg.

## Video och ljud
Bild och ljud går krypterat direkt mellan platserna. En skärm per plats äger mikrofon och högtalare. Brädeskameran är ingen spelare och har aldrig ljud. Inget spelas in.

## Läsa av brickorna med kameran
`lib/vision.js` skickar en stillbild till Claude och föreslår kategorier för plats 1–4. Människor godkänner alltid. Bilden sparas inte.
Slås på med `ANTHROPIC_API_KEY`. Stängs av med `VISION_OFF=1`. Tak: `VISION_DAY_CAP` (150), `VISION_ROOM_CAP` (40), högst två försök per bild. Modell: `VISION_MODEL` (claude-sonnet-5-6). Användning loggas som JSON.

## Drift
Railway-projekt `langbordet`. Driftsätt med angiven commit från grenen `spelkvall`, annars byggs `main`.
Miljövariabler: `PORT`, `TURN_PORT`, `TURN_SECRET`, `TURN_PUBLIC`, `DATA_DIR`. Typsnitt: Marcellus och Familjen Grotesk (OFL). Ikoner: Lucide (ISC).

## Enheter

Rekommenderat: en laptop eller skärm per plats (kamera, mikrofon, högtalare) och en telefon per spelare som handkontroll. Telefonen ansluter via QR-koden i lobbyn, väljer namn och har varken bild eller ljud. Försvinner telefonen tar laptopen tillbaka knapparna. Bara telefoner fungerar också, då syns alla fyra i ett rutnät.

Test: `node test/hander.mjs [url]` (laptop plus telefoner) och `node test/telefoner.mjs [url]` (fyra telefoner).

## iPhone

`node test/iphone.mjs [url]` spelar från fyra telefoner i Safaris motor och provar avbrott (låst telefon, död kamera, tappad anslutning) i Chromium. Riktig kamera, högtalare och telefonsamtal på iPhone går bara att prova på en iPhone.

## Antal spelare

Två till åtta, på högst två platser. Antalet väljs på startsidan och kan ändras i lobbyn före start. Alla får fyra brickor så länge kategorierna räcker: med 20 kategorier fyra var för upp till fem spelare, tre var för sex, två var för sju eller åtta. Det går att välja fyra ändå, då delar spelare kategorier.

Bara enheten som äger ljudet på varje plats spelar spelljud. Telefoner som handkontroll är helt tysta.

## Turordning och uppläsare

Turordningen sätts i lobbyn: lotta eller flytta upp en spelare. Nästa på tur läser frågan, vänder kortet och dömer. Om frågelådan bara finns på en plats läser nästa i turordningen som sitter där. Är läsaren borta får de andra knapparna.
