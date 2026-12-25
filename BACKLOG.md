# BACKLOG — Bridge Counter

Jedyna lista otwartych zgłoszeń i planów prac. Stan wg GitHub API po pushu na `main`: **9 issues `open`, 0 PR** — #1, #2, #3 i #9 są zrobione i zamknięte w tym pliku, ale wymagają zamknięcia na GitHubie (brak tokenu API w środowisku).
Źródło: `https://github.com/tomaszfilak-rgb/bridge-counter/issues`

## Otwarte zgłoszenia

| # | Typ / tytuł | Status | Uwaga |
| --- | --- | --- | --- |
| [#4](https://github.com/tomaszfilak-rgb/bridge-counter/issues/4) | `[FEATURE]` Add a guided onboarding and match setup wizard | closed | Dodano modal wizarda konfiguracyjnego przy pierwszym uruchomieniu oraz przycisk „Ustawienia meczu” z przypisaniem zawodników do konkretnego stołu. |
| [#5](https://github.com/tomaszfilak-rgb/bridge-counter/issues/5) | `[FEATURE]` Add undo and edit support for board results | open | Edycja/cofanie wpisanego rozdania. |
| [#6](https://github.com/tomaszfilak-rgb/bridge-counter/issues/6) | `[FEATURE]` Restore the active match after closing the app | open | Jawne „Kontynuuj mecz” przy stanie zapisywanym już w `localStorage`. |
| [#7](https://github.com/tomaszfilak-rgb/bridge-counter/issues/7) | `[FEATURE]` Add dark mode | open | Motyw jasny/ciemny/system z zapisem preferencji. |
| [#8](https://github.com/tomaszfilak-rgb/bridge-counter/issues/8) | `[REFACTOR]` Modularize the application codebase | open | Podział monolitycznego `app.js` bez zmiany zachowania; najpierw mały wycinek: wydzielenie czystego scoringu. |

## Zamknięte

| # | Typ / tytuł | Status | Commit / uwaga |
| --- | --- | --- | --- |
| [#1](https://github.com/tomaszfilak-rgb/bridge-counter/issues/1) | `[BUG]` Fix score-difference to IMP conversion thresholds | closed | [8f9fb6b](https://github.com/tomaszfilak-rgb/bridge-counter/commit/8f9fb6b) — `impFromDiff()` używa `<` na granicach WBF Law 78B (50 pkt → 2 IMP); `sw.js` `CACHE = v4`. |
| [#2](https://github.com/tomaszfilak-rgb/bridge-counter/issues/2) | `[BUG]` Fix double-counted IMP total in Milton mode | closed | [8f9fb6b](https://github.com/tomaszfilak-rgb/bridge-counter/commit/8f9fb6b) — bilans w `renderMilton()` i `recalcMilton()` z jednego `impNS`; eksport bez podwójnego odejmowania. |
| [#3](https://github.com/tomaszfilak-rgb/bridge-counter/issues/3) | `[TEST]` Add scoring regression tests for IMP, Duplicate, and Milton | closed | [8f9fb6b](https://github.com/tomaszfilak-rgb/bridge-counter/commit/8f9fb6b) — `tests/scoring.test.js` (`node tests/scoring.test.js`): 37 passed, 0 failed. |
| [#9](https://github.com/tomaszfilak-rgb/bridge-counter/issues/9) | `[PROCESS]` Establish a lightweight SDD workflow | closed | [360b1e6](https://github.com/tomaszfilak-rgb/bridge-counter/commit/360b1e6) — `AGENTS.md`, `docs/architecture.md`, `BACKLOG.md` i workflow. |

## Kolejność proponowana

Następne w kolejności: `#5` (cofanie/edycja wpisu), `#6` (przywracanie aktywnego meczu), `#7` (tryb ciemny) lub dalsza część `#8`. Do zamknięcia na GitHubie: #1, #2, #3, #4, #9 (wymaga autoryzacji).

## Poza MVP

Granica zakresu i decyzje przyszłościowe są w `SPEC.md` (§9 D-9 oraz §11 „Poza zakresem MVP”) — nie powielamy ich tutaj. Jeśli któryś z tych pomysłów trafi do realizacji, dostaje wpis w tabeli powyżej.
