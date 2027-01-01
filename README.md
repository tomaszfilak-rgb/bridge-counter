# Bridge Counter

Mobilna, amatorska aplikacja PWA dla znajomych do liczenia wyników w brydżu:
- **mecz duplicate**: 2 stoły, 8 graczy, 4 pary;
- **zapis miltonowy**: 1 stół, 4 graczy (gdy jest tylko czwórka).

## Założenia

- Działa na telefonie jako **PWA** (mobile-first, „Dodaj do ekranu głównego”) — bez publikacji w App Store / Google Play.
- **Darmowa i mało obsługowa**: hosting statyczny na **GitHub Pages** (HTTPS), brak własnego serwera, brak opłat.
- **MVP bez backendu**: brak kont i bazy po stronie serwera. Dane meczu zapisywane lokalnie na urządzeniu w `localStorage` (klucz `bridge-counter-v2`; wersja v1 i jej migracja zostały wycofane). IndexedDB pozostaje opcją przyszłościową.
- Wyniki przetrwają zamknięcie apki i restart telefonu (o ile dane przeglądarki nie zostaną ręcznie wyczyszczone). Dodatkowe zabezpieczenie: eksport/QR.
- Open source — każdy może skorzystać/uruchomić własną kopię.
- Użytkownicy wpisują **tylko wyniki** rozdań (bez wpisywania kart).
- Założenia i rozdajacy wynikają z numeru pudełka z kartami (1–16).
- Na każdym stole 1 osoba wpisuje wynik na swoim telefonie.

## Tryby

### Mecz duplicate (2 stoły / 8 graczy)
- Te same rozdania (1–16) grane na obu stołach, stałe pary przez cały mecz.
- Mapowanie:
  - Stół 1: NS = Drużyna A, EW = Drużyna B
  - Stół 2: NS = Drużyna B, EW = Drużyna A
- Dla każdego rozdania porównywany jest wynik NS ze stołu 1 i stołu 2 → IMP.
- Suma IMP z rozdań kompletnych przeliczana jest na VP.
- Wpis: `PASS` albo `poziom + miano + (X/XX) + rozgrywający + rezultat (=, +n, -n)`.

### Zapis miltonowy (4 graczy)
- Tryb lokalny na 1 urządzeniu (bez synchronizacji).
- Wpis: PC (HCP) pary NS + kontrakt/wynik.
- Oczekiwany zapis NS z tabeli miltonowej wg PC i założeń rozdania (NS przed/po partii).
- Wynik = `zapis NS - oczekiwany zapis` przeliczany na IMP.

## Role i widoczność

- **Stół 1 / Stół 2** — wpis wyników własnego stołu (rola przypisywana przy zakładaniu lub dołączaniu do meczu).
- Widok kapitana, pełna tabela porównawcza i maskowanie wyników drugiego stołu nie są obecnie dostępne w v2; `match-details.html` pokazuje podsumowanie IMP/VP i status rozdań po imporcie wyników drugiego stołu.

## Połączenie stołów i przekazanie wyników (MVP: bez backendu)

Wybrany wariant MVP: **QR/kod, bez backendu**.

1. **Założenie meczu**: osoba na stole 1 zakłada mecz; apka generuje **kod QR** z konfiguracją meczu (ID, nazwy, liczba rozdań, ustawienia).
2. **Dołączenie**: osoba na stole 2 skanuje QR i dołącza do tego samego meczu jako Stół 2 (ta sama konfiguracja).
3. **Gra**: oba stoły wpisują wyniki lokalnie na swoich telefonach (auto-zapis).
4. **Wcześniejsze wyjście**: jeśli jeden stół kończy wcześniej, przekazuje swoje wyniki drugiemu stołowi przez **kod QR / kod tekstowy** (payload z wynikami swojego stołu).
5. **Scalenie**: osoba na drugim stole (po zakończeniu) importuje wyniki pierwszego stołu w ekranie „Dane meczu” i przegląda podsumowanie IMP/VP oraz status rozdań.

Zasady merge (`F-MERGE-*`) i opcja przyszłościowa auto-sync (`D-9`): [`SPEC.md`](SPEC.md); szczegóły payloadów i kodu: [`docs/architecture.md`](docs/architecture.md).

## Backup

- Kod QR / JSON z wynikami swojego stołu służy jako backup (ochrona przed utratą danych przy problemie z urządzeniem).
- Eksport tekst/CSV i udostępnianie przez Web Share API z v1 nie są dostępne w v2 (przycisk Eksport na ekranie startowym to placeholder).

## Architektura (stan obecny)

Statyczna PWA bez buildu i backendu, wielostronicowa (`index.html`, `new-match.html`, `deals-entry.html`, `match-details.html`, `milton.html`), z czystym scoringiem w `scoring.js` i współdzielonym stanem w `js/app.js`. Spis plików, model stanu, scoring, przepływy UI i QR/import: [`docs/architecture.md`](docs/architecture.md). Zasady rozwoju i workflow zmian: [`AGENTS.md`](AGENTS.md).

## Stan obecny

Zaimplementowane:
- ekran startowy z kontynuacją aktywnej gry, nowym meczem Duplicate, nową sesją Milton i dołączaniem do meczu;
- kreator nowego meczu Duplicate (drużyny, liczba rozdań, skala VP, QR dołączenia);
- wpis wyniku (PASS/kontrakt/rezultat), podgląd zapisu NS, nawigacja po rozdaniach, auto-save w `localStorage`;
- widok Milton (PC, oczekiwany zapis, IMP, tabela referencyjna);
- dane meczu: podsumowanie IMP/VP, zawodnicy obu stołów, status rozdań, QR dołączenia/wyników, import przez kamerę / JSON / plik;
- PWA (manifest + service worker) na GitHub Pages.

Nie jest zaimplementowane w v2: eksport tekst/CSV, widok kapitana, pełna tabela porównawcza „Pierniczek” i reset danych.

Znane błędy, planowane prace i otwarte zgłoszenia: [`BACKLOG.md`](BACKLOG.md).

## Uruchomienie

```bash
cd bridge-counter
python3 -m http.server 8000
```

Otwórz `http://localhost:8000` (lub adres komputera w sieci lokalnej na telefonie). Skanowanie QR kamerą wymaga HTTPS (np. GitHub Pages) albo `localhost`; w innych przypadkach działa wklejenie kodu JSON lub plik JSON.

## Testy

Regresyjne testy scoringu (IMP, Duplicate, Milton; bez zależności, na czystym Node):

```bash
node tests/scoring.test.js
```

Aktualny wynik: 32 passed, 0 failed.

Testy E2E (symulacja 2 urządzeń przez dwa konteksty Playwright; wymaga `.opencode/local-environment.md` z włączonym testowaniem przeglądarkowym):

```bash
npm run test:e2e
```

Dla zmian pojedynczego obszaru dostępne są skrypty zakresowe:

```bash
npm run test:node:scoring
npm run test:node:deals-entry
npm run test:node:match-details
npm run test:node:milton
npm run test:node:qr
npm run test:node:state
npm run test:e2e:deals-entry-all-or-nothing
npm run test:e2e:deals-entry-qr-exchange
npm run test:e2e:two-devices
```
