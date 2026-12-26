# AGENTS.md — Bridge Counter

Instrukcje dla OpenCode i innych agentów kodujących w `/home/tfilak/Project/bridge-counter`.

## Task size and scope

### Small tasks
Examples: CSS adjustments, HTML layout changes, labels, spacing, minor UI improvements.
- Inspect only files directly related to the requested change.
- Do not read the entire SPEC.md, BACKLOG.md or docs/architecture.md.
- Do not create a detailed implementation plan.
- Make the smallest possible change.
- Do not modify unrelated files.
- Do not refactor or improve anything else.
- Run only checks relevant to the change.
- Give a short report.
If the task is limited to CSS, prefer CSS-only changes.

### Medium and large tasks
Follow the existing full workflow in AGENTS.md, including specification review, planning, testing and documentation where appropriate.
- Keep all existing project rules and compatibility requirements.
- Do not delete or weaken existing safety rules.
- Do not rewrite the entire AGENTS.md.
- Avoid duplicating existing instructions.
- Resolve any conflicts between the new rules and existing instructions so that small tasks do not accidentally trigger the full workflow.
- Preserve the document's Polish language.

## Zanim zmienisz kod

1. Przeczytaj `SPEC.md` oraz `docs/architecture.md` (stan faktyczny implementacji), a gdy zadanie wynika ze zgłoszenia — odpowiedni wpis w `BACKLOG.md`.
2. Sprawdź odpowiednie fragmenty `app.js`, `index.html`, `style.css`, `sw.js`.
3. Wskaż wymaganie w `SPEC.md`, które realizuje zadanie. Jeśli go brakuje lub jest niejednoznaczne, dopytaj przed zmianą.
4. Najpierw opisz proponowane podejście i wypisz pliki, których dotknie zmiana; nie wchodź w duże refaktory bez potwierdzenia zakresu.

## Zakres i kompatybilność

- Trzymaj się uzgodnionego zadania. Nie poprawiaj „przy okazji” niezwiązanych rzeczy i nie zmieniaj istniejącego zachowania, chyba że zadanie tego wymaga.
- Zachowaj kompatybilność zapisanych meczów: klucz `localStorage` = `bridge-counter-v2`, migracja z `bridge-counter-v1`, scalanie z `defaultState()` przez `mergeDeep()`. Zmiana kształtu stanu wymaga migracji.
- Nie wprowadzaj nowego frameworka, backendu, buildu ani zależności bez decyzji użytkownika. GitHub Pages (`main`, root) musi nadal działać.
- Nie dokumentuj planowanych rozwiązań jako już wdrożonych.

## Testy i weryfikacja

- Nie ma `package.json` ani buildu. Istnieje lekki zestaw testów scoringu w `tests/scoring.test.js` (Node bez zależności, ze stubem DOM); przy zmianie zachowania rozszerzaj go, szczególnie dla scoringu, stanu meczu i synchronizacji; nie wprowadzaj ciężkiej infrastruktury testowej.
- Dostępne sprawdzenia:
  - `node tests/scoring.test.js` — uruchamiaj **tylko po zmianach w kodzie** (scoring.js, app.js, logika stanu), nigdy samej modyfikacji `SPEC.md`.
  - `node --check app.js` — sprawdzenie składni `app.js`, uruchamiaj po modyfikacjach plików JS.
  - `python3 -m http.server 8000` + ręczny smoke test w przeglądarce (mobile viewport): wpis rozdania, zakładki Wpis/Wynik/Mecz i „Pierniczek”, ostrzeżenie kapitana, prywatność widoku stołu, QR/Join/Import/Merge, eksport tekst/CSV, odświeżenie i odczyt z `localStorage`.
    Uruchamiaj to ręcznie po każdej zmianie w kodzie, nie jako pracy tylko nad specyfikacją.
- W raporcie wyraźnie napisz, co zostało przetestowane, a czego nie (np. skaner kamerą na realnym telefonie dotąd nie był testowany).

### Kiedy uruchamić testy a kiedy pracę tylko nad specyfiką

- **Praca tylko nad `SPEC.md`** (definiowanie nowych wymagań, doprecizowywanie akceptacji, decyzje architektoniczne): **nie uruchamiaj żadnych testów**. `SPEC.md` nie zawiera kodu, jego modyfikacja nie powinna wymuszać uruchamiania testów scoringu czy integracyjnych.
- **Prace nad kodem** (zmiana `app.js`, `scoring.js`, UI, stan, QR, eksport): uruchom `node tests/scoring.test.js` oraz ręczny smoke test w przeglądarce, aby upewnić się, że istniejące zachowanie nie ucierpiało.
- **Po każdej zmianie widocznego zachowania** (UI, nawigacja, scoring, stan lokalStorage): konieczny jest ręczny test w przeglądarce (mobile viewport), ponieważ testy Node bez DOM nie pokrywają wszystkich przypadków renderowania.
## Dokumentacja

- Gdy zmieniają się wymagania lub zachowanie, zaktualizuj `SPEC.md`, `README.md` i `docs/architecture.md`; przy zmianie statusu zgłoszenia zaktualizuj `BACKLOG.md`.
- Wyraźnie rozróżniaj **stan obecny** (`docs/architecture.md`) od **planów/propozycji** (`BACKLOG.md`, `SPEC.md` D-9).

### Domknięcie pozycji z `BACKLOG.md`

Po zakończeniu pracy nad zgłoszeniem `#N` (przed raportem końcowym) sprawdź i zaktualizuj w razie potrzeby wszystkie właściwe miejsca:

- `BACKLOG.md` – oznacz status `closed` (lub usuń pozycję) i dopisz link do commita/PR; nie zostawiaj naprawionego błędu jako `open`.
- `docs/architecture.md` – zaktualizuj opis obecnego zachowania i usuń inline odnośnik do `#N` (np. przy IMP #1 lub saldie Milton #2).
- `SPEC.md` – tylko jeśli zmieniło się wymaganie, kryterium akceptacji lub decyzja architektoniczna.
- `README.md` – jeśli zmienił się opis dla użytkownika, ekrany lub kompatybilność danych.
- `AGENTS.md` – jeśli zmieniły się zasady pracy, klucz/migracja `localStorage` albo dostępne sprawdzenia.
- `sw.js` – zwiększ `CACHE`, jeśli zmieniły się lub przybyły pliki assetów (np. po modularyzacji #8).
- Na koniec przeszukaj repozytorium pod kątem `#N` i potwierdź w raporcie, że żaden dokument nie trzyma go już jako otwartego.

## Lekki workflow zmiany (SDD)

1. **Specyfikacja** – znajdź wymaganie w `SPEC.md`; doprecyzuj braki lub sprzeczności.
2. **Plan** – sprawdź aktualną implementację i opisz najmniejszą bezpieczną zmianę wraz z listą plików.
3. **Implementacja** – wprowadź wyłącznie uzgodniony zakres.
4. **Weryfikacja** – uruchom odpowiednie sprawdzenia i dodaj testy regresyjne; raportuj, co testowano, a co pominięto.
5. **Dokumentacja** – zastosuj checklistę „Domknięcie pozycji z `BACKLOG.md`” (albo zaktualizuj właściwe dokumenty przy zmianie bez zgłoszenia).
6. **Dostarczenie** – podsumuj zmienione pliki, wyniki testów, pozostałe ryzyka i potwierdzenie, że dokumenty nie zawierają nieaktualnych odnośników do zgłoszenia.

## Stan na chwilę obecną

- Statyczna PWA: cała logika (scoring, stan, UI, QR, eksport) w jednym `app.js`; lekkie testy scoringu w `tests/scoring.test.js`, brak buildu. Szczegóły w `docs/architecture.md`.
- Otwarte zgłoszenia i plany: `BACKLOG.md` — nie zakładaj, że którykolwiek z nich jest już zrealizowany.
