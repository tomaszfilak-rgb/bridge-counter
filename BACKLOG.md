# BACKLOG — Bridge Counter

Jedyna lista otwartych zgłoszeń i planów prac. Stan wg GitHub API na 2026-12-25: **9 issues `open`, 0 PR**.
Źródło: `https://github.com/tomaszfilak-rgb/bridge-counter/issues`

## Otwarte zgłoszenia

| # | Typ / tytuł | Status | Uwaga |
| --- | --- | --- | --- |
| [#1](https://github.com/tomaszfilak-rgb/bridge-counter/issues/1) | `[BUG]` Fix score-difference to IMP conversion thresholds | open | `impFromDiff()` ma progi przesunięte o 10 pkt vs WBF Law 78B (np. 50 pkt → 1 IMP zamiast 2). |
| [#2](https://github.com/tomaszfilak-rgb/bridge-counter/issues/2) | `[BUG]` Fix double-counted IMP total in Milton mode | open | `saldo = impNS - impEW` (= `2 * impNS`) podwaja wynik w podsumowaniu Milton. |
| [#3](https://github.com/tomaszfilak-rgb/bridge-counter/issues/3) | `[TEST]` Add scoring regression tests for IMP, Duplicate, and Milton | open | Brak automatycznych testów regresyjnych w repozytorium. |
| [#4](https://github.com/tomaszfilak-rgb/bridge-counter/issues/4) | `[FEATURE]` Add a guided onboarding and match setup wizard | open | Ekran startowy + wizard zamiast bezpośredniego wejścia w mecz. |
| [#5](https://github.com/tomaszfilak-rgb/bridge-counter/issues/5) | `[FEATURE]` Add undo and edit support for board results | open | Edycja/cofanie wpisanego rozdania. |
| [#6](https://github.com/tomaszfilak-rgb/bridge-counter/issues/6) | `[FEATURE]` Restore the active match after closing the app | open | Jawne „Kontynuuj mecz” przy stanie zapisywanym już w `localStorage`. |
| [#7](https://github.com/tomaszfilak-rgb/bridge-counter/issues/7) | `[FEATURE]` Add dark mode | open | Motyw jasny/ciemny/system z zapisem preferencji. |
| [#8](https://github.com/tomaszfilak-rgb/bridge-counter/issues/8) | `[REFACTOR]` Modularize the application codebase | open | Podział monolitycznego `app.js` bez zmiany zachowania. |
| [#9](https://github.com/tomaszfilak-rgb/bridge-counter/issues/9) | `[PROCESS]` Establish a lightweight SDD workflow | open | `AGENTS.md`, `docs/architecture.md`, `BACKLOG.md` i workflow dostarczone; zgłoszenie niezamknięte na GitHubie. |

## Kolejność proponowana

`#1 → #2 → #3` (poprawki scoringu + testy regresyjne), potem `#9` (zamknięcie zgłoszenia), `#4–#7`, `#8`.

## Poza MVP

Granica zakresu i decyzje przyszłościowe są w `SPEC.md` (§9 D-9 oraz §11 „Poza zakresem MVP”) — nie powielamy ich tutaj. Jeśli któryś z tych pomysłów trafi do realizacji, dostaje wpis w tabeli powyżej.
