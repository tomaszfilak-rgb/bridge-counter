# BACKLOG — Bridge Counter

Jedyna lista otwartych zgłoszeń i planów prac. Stan wg GitHub API: **8 issues `open`**, 6 issues `closed` (0 PR).
Źródło: `https://github.com/tomaszfilak-rgb/bridge-counter/issues`

## Otwarte zgłoszenia

| # | Typ / tytuł | Status | Uwaga |
| --- | --- | --- | --- |
| [#5](https://github.com/tomaszfilak-rgb/bridge-counter/issues/5) | `[FEATURE]` Add undo and edit support for board results | open | Edycja/cofanie wpisanego rozdania. |
| [#7](https://github.com/tomaszfilak-rgb/bridge-counter/issues/7) | `[FEATURE]` Add dark mode | open | Motyw jasny/ciemny/system z zapisem preferencji. |
| [#8](https://github.com/tomaszfilak-rgb/bridge-counter/issues/8) | `[REFACTOR]` Modularize the application codebase for easier maintenance | open | v2 rozdzieliła aplikację na strony i moduły `js/*.js` oraz wydzieliła czysty `scoring.js`; wymaga zamknięcia na GitHubie. |
| [#10](https://github.com/tomaszfilak-rgb/bridge-counter/issues/10) | Improve results export with team and player names | open | Rozszerzyć eksport Duplicate i Milton o nazwy drużyn, par, zawodników, datę meczu oraz pełne wyniki na poziomie rozdania; zachować istniejące formaty i logikę scoringu. |
| [#11](https://github.com/tomaszfilak-rgb/bridge-counter/issues/11) | Compact score confirmation and next-board flow | open | Redesign przepływu wpisywania wyników: kompaktne potwierdzenie i przejście do następnego rozdania, weryfikacja wyniku względem tabeli drugiego. |
| [#12](https://github.com/tomaszfilak-rgb/bridge-counter/issues/12) | Redesign match workflow: score entry, match management and captain overview | open | Rozdzielenie obszarów „Score Entry” (szybka wpisacja wyników) i „Match Data” (zarządzanie meczem, wymiana wyników między stołami, przegląd i edycja meczu, przegląd kapitana). |
| [#13](https://github.com/tomaszfilak-rgb/bridge-counter/issues/13) | Redevelop deal entry screen in line with mockup | open | Przeprojektowanie ekranu wejścia do rozgrywki zgodnie z mockupem. |
| [#14](https://github.com/tomaszfilak-rgb/bridge-counter/issues/14) | Fix PWA install for v2 | open | V2 PWA nie jest rozpoznawany jako instalowalny na Android Chrome („Nie można zainstalować tej aplikacji”); wymaga analizy przyczyn. |
| — | `[TASK]` Przenieść brakujące funkcje v1 do v2 | planned | Eksport tekst/CSV i Web Share, widok kapitana, pełna tabela „Pierniczek”, reset danych; obecnie poza v2 (patrz `docs/architecture.md` §5). |

## Kolejność proponowana

Następne w kolejności: `#5` (cofanie/edycja wpisu), `#7` (tryb ciemny), `#10`–`#14`. Do zamknięcia na GitHubie: #5, #7, #8, #10, #11, #12, #13, #14 (wymaga autoryzacji).

## Poza MVP

Granica zakresu i decyzje przyszłościowe są w `SPEC.md` — nie powielamy ich tutaj. Jeśli któryś z tych pomysłów trafi do realizacji, dostaje wpis w tabeli powyżej.
