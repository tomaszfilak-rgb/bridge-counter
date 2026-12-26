# Bridge Counter

Mobilna, amatorska aplikacja PWA dla znajomych do liczenia wyników w brydżu:
- **mecz duplicate**: 2 stoły, 8 graczy, 4 pary;
- **zapis miltonowy**: 1 stół, 4 graczy (gdy jest tylko czwórka).

## Założenia

- Działa na telefonie jako **PWA** (mobile-first, „Dodaj do ekranu głównego”) — bez publikacji w App Store / Google Play.
- **Darmowa i mało obsługowa**: hosting statyczny na **GitHub Pages** (HTTPS), brak własnego serwera, brak opłat.
- **MVP bez backendu**: brak kont i bazy po stronie serwera. Dane meczu zapisywane lokalnie na urządzeniu w `localStorage` (klucz `bridge-counter-v2`, migracja z `bridge-counter-v1`). IndexedDB pozostaje opcją przyszłościową.
- Wyniki przetrwają zamknięcie apki i restart telefonu (o ile dane przeglądarki nie zostaną ręcznie wyczyszczone). Dodatkowe zabezpieczenie: eksport/QR.
- Open source — każdy może skorzystać/uruchomić własną kopię.
- Użytkownicy wpisują **tylko wyniki** rozdań (bez wpisywania kart).
- Założenia i rozdajacy wynikają z numeru pudełka z kartami (1–16).
- Na każdym stole 1 osoba wpisuje wynik na swoim telefonie.
- Obie osoby są kapitanami swoich stołów; widok kapitana jest dostępny, ale z ostrzeżeniem.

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

- **Stół 1 / Stół 2** — domyślny widok wpisu wyników własnego stołu.
- **Kapitan** — widok zbiorczy (status rozdań, pełna tabelka, IMP/VP, eksport). Każdy gracz może przełączyć się w tryb kapitana.
- Ostrzeżenie: przełączenie w tryb kapitana pokazuje komunikat, że może to ujawnić wyniki rozdań z drugiego stołu.
- Zasada domyślna: osoba wpisująca nie widzi wyników rozdań, które nie były jeszcze wpisane na jej stole ani surowych wyników drugiego stołu dla rozdań niekompletnych.
- Praktyczny wyjątek: po dobrowolnym przejściu do trybu kapitana (po ostrzeżeniu) użytkownik widzi scalone wyniki.

## Połączenie stołów i przekazanie wyników (MVP: bez backendu)

Wybrany wariant MVP: **QR/kod, bez backendu**.

1. **Założenie meczu**: osoba na stole 1 zakłada mecz; apka generuje **kod QR** z konfiguracją meczu (ID, nazwy, liczba rozdań, ustawienia).
2. **Dołączenie**: osoba na stole 2 skanuje QR i dołącza do tego samego meczu jako Stół 2 (ta sama konfiguracja).
3. **Gra**: oba stoły wpisują wyniki lokalnie na swoich telefonach (auto-zapis).
4. **Wcześniejsze wyjście**: jeśli jeden stół kończy wcześniej, przekazuje swoje wyniki drugiemu stołowi przez **kod QR / kod tekstowy** (payload z wynikami swojego stołu).
5. **Scalenie i publikacja**: osoba na drugim stole (po zakończeniu) importuje wyniki pierwszego stołu, przechodzi do widoku kapitana/wyników i publikuje tabelę na **WhatsApp** (lub e-mail/kopiuj/pobierz CSV).

Zasady merge (`F-MERGE-*`) i opcja przyszłościowa auto-sync (`D-9`): [`SPEC.md`](SPEC.md); szczegóły payloadów i kodu: [`docs/architecture.md`](docs/architecture.md).

## Eksport / backup

- Eksport pełnej tabelki wyników (podsumowanie + rozbicie per rozdanie). Wpisu ekstraktu z ekranu wynikowego nie ma już (usunięto z paska górnego); funkcje eksportu pozostają w `app.js` dla przyszłego przeniesienia.
- Udostępnianie na telefonie: **WhatsApp / e-mail** przez Web Share API.
- Fallback: kopiuj tekst, pobierz CSV.
- Eksport/QR służy też jako backup (ochrona przed utratą danych przy problemie z urządzeniem).

## Architektura (stan obecny)

Statyczna PWA bez buildu i backendu; cała logika w jednym `app.js`. Spis plików, model stanu, scoring, przepływy UI, QR/merge i eksport: [`docs/architecture.md`](docs/architecture.md). Zasady rozwoju i workflow zmian: [`AGENTS.md`](AGENTS.md).

## Stan obecny

Zaimplementowane:
- duplicate 2 stoły / 8 graczy: nawigacja w pasku górnym (**Wpis** / **Wynik** / **Dane meczu**), widoczna przy aktywnym meczu; ekran wpisu (pojedyncze rozdanie, pasek numerów, założenia/rozdający 1–16), ekran wyników (IMP/VP w widoku kapitana + „Pierniczek”), dane meczu (ustawienia, zawodnicy N/S/E/W, QR, reset);
- widok milton (PC, oczekiwany zapis, IMP, tabela referencyjna);
- wpis wyniku (PASS/kontrakt/rezultat), auto-save w `localStorage`;
- role Stół 1 / Stół 2 / Kapitan z ostrzeżeniem i ograniczeniem widoczności;
- QR dołączenia i przekazania wyników, import/merge LWW po `(matchId, boardNo, tableId)`;
- eksport tekst/CSV, Web Share API (WhatsApp/e-mail), kopiowanie i pobieranie;
- PWA (manifest + service worker) na GitHub Pages.

Znane błędy, planowane prace i otwarte zgłoszenia: [`BACKLOG.md`](BACKLOG.md). Podział na moduły i opcjonalny backend to plany, nie stan obecny.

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

Aktualny wynik: 37 passed, 0 failed.
