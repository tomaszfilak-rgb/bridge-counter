# Architektura — stan obecny

Dokument opisuje **aktualną implementację** repozytorium `bridge-counter` (stan po wdrożeniu wizarda #4), a nie plan docelowy. Wymagania produktowe są w `SPEC.md`, zasady pracy agentów w `AGENTS.md`, a otwarte zgłoszenia i plany w `BACKLOG.md`.

## 1. Charakter aplikacji

- Statyczna PWA mobile-first, bez buildu, bez backendu i bez kont.
- Hostowana na GitHub Pages z gałęzi `main` (root): `https://tomaszfilak-rgb.github.io/bridge-counter/`.
- Czysty scoring (założenia, kontrakt, IMP, VP, tabela miltonowa) jest wydzielony w `scoring.js` (UMD: w przeglądarce eksportuje do globalu, w Node przez `require`), bez zależności od DOM; reszta logiki pozostaje w `app.js` (brak modułów ES, brak `package.json`). Testy w `tests/scoring.test.js` wczytują `scoring.js` bezpośrednio, a funkcje renderowania i eksportu z `app.js` przez `vm` z minimalnym stubem DOM (`node tests/scoring.test.js`).
- Źródłem prawdy na urządzeniu jest `localStorage`; synchronizacja między telefonami odbywa się ręcznie przez QR / kod JSON / plik JSON.

## 2. Pliki i odpowiedzialności

| Plik | Rola w obecnej implementacji |
| --- | --- |
| `index.html` | Statyczny DOM: pasek górny (przycisk Start/Home, „Aktywny mecz” z `match-meta` — rola i data/godzina oraz przyciski `top-wpis`, `top-wyniki`, `top-dane` do przejścia między podzakładkami duplicate `entry`/`score`/`setup` — ukryte w trybie Home (brak aktywnej gry)), ukryta podzakładka duplicate `#dup-subtabs` (zastąpiona przez pasek górny; `#md-subtabs` pozostaje), ekran home (`mode-home`), panele duplicate (`mode-duplicate`) i milton (`mode-milton`), dialogi `qr-dialog`, `scan-dialog`, `export-dialog`, stopka z numeracją pudełek. Ładuje `qrcode.min.js`, `jsqr.js`, `scoring.js`, `app.js` i rejestruje `sw.js`. |
| `style.css` | Style mobile-first: karty, zakładki, pasek rozdań (`board-strip`), formularz wpisu, tabela „Pierniczek” (`score-sheet`), style statusów/IMP, dialogi. |
| `scoring.js` | Czyste stałe i funkcje scoringu bez zależności od DOM (`getBoardMeta`, `isVulnerable`, `IMP_TABLE`, `impFromDiff`, `VP_TABLE_20`, `vpFromImpDiff`, `scoreContract`, `contractToScore`, `MILTON_TABLE`, `miltonExpected`); UMD eksportuje do globalu lub `module.exports`. |
| `app.js` | Stan + `localStorage`, renderowanie duplicate i milton, event binding, role/prywatność/zawodnicy, QR/merge, eksport, bootstrap (`bindSetup(); renderAll(); applyMode();`); korzysta z funkcji z `scoring.js`. |
| `qrcode.min.js` | Vendored `qrcode-generator@1.4.4` (UMD: `qrcode(type, 'M')`), generuje SVG do `qr-visual`. |
| `jsqr.js` | Vendored `jsqr@1.4.0` (UMD: `jsQR`), dekoduje klatki wideo z kamery. |
| `manifest.json` | PWA: `start_url: ./index.html`, `display: standalone`, `icon.svg`, `theme_color: #1f6a45`. |
| `icon.svg` | Ikona PWA. |
| `sw.js` | Service worker: `CACHE = 'bridge-counter-v12'`, cache-first z dopisaniem do cache po odpowiedzi sieciowej i fallbackiem na `./index.html`; buforuje `./`, `index.html`, `style.css`, `scoring.js`, `app.js`, `manifest.json`, `icon.svg`, `qrcode.min.js`, `jsqr.js`. |
| `README.md` | Opis użytkownika, założenia, uruchomienie lokalne, linki do dokumentacji. |
| `SPEC.md` | Specyfikacja wymagań i decyzji produktowych. |
| `AGENTS.md` | Instrukcje i workflow dla agentów kodujących. |
| `docs/architecture.md` | Ten dokument. |
| `tests/scoring.test.js` | Testy regresyjne scoringu (IMP WBF Law 78B, kontrakt, Duplicate, Milton, sumy i eksport), Node bez zależności. |

## 3. Stan i trwałość danych

- Klucz: `STORAGE_KEY = 'bridge-counter-v2'`; `loadState()` czyta najpierw v2, a przy braku migruje z `bridge-counter-v1` i zapisuje pod v2.
- `mergeDeep(defaultState(), s)` uzupełnia brakujące pola; `loadState()` dodatkowo normalizuje `deviceId`, `matchId`, `duplicate.players` oraz `ui`.
- `saveState()` wywoływane po każdej zmianie (auto-save); brak zapisu w IndexedDB (mimo że `SPEC.md`/`README.md` dopuszczają IndexedDB jako opcję).

Kształt stanu (`defaultState()` w `app.js`):

```js
{
  version: 2,
  mode: 'duplicate' | 'milton',
  deviceId: 'd-...',
  role: 't1' | 't2' | 'captain',
  captainUnlocked: false,
  matchId: 'm-...',
  ui: { dupSubtab: 'entry' | 'score' | 'setup', currentBoard: 1..16 },
  duplicate: {
    teamA, teamB, boardsCount (1..16), vpScale (20 | 30),
    players: { t1: {N,S,E,W}, t2: {N,S,E,W} },
    playersUpdatedAt: { t1?: ISO, t2?: ISO },
    boards: { [boardNo]: { t1: Contract, t2: Contract } }
  },
  milton: {
    nsName, ewName, boardsCount (1..16),
    boards: { [boardNo]: { hcp, ...Contract } }
  }
}
```

`Contract` = `{ level, strain, dbl, decl, result, updatedAt, deviceId }`; w milton dodatkowo `hcp` na poziomie rozdania. Puste kontrakty tworzy `emptyContract()`; rekordy zapewnia `ensureBoardEntry(mode, board)`.

## 4. Logika scoringu (stan obecny)

Wszystkie poniższe stałe i funkcje czyste mieszkają w `scoring.js` i są wywoływane z `app.js`; można je testować bez DOM przez `require('./scoring.js')`.

- **Meta rozdania**: `getBoardMeta(board)` z `VUL_CYCLE` i `DEALER_CYCLE` dla 1–16; `isVulnerable(vulnerability, declarer)`.
- **Kontrakt → zapis NS**: `contractToScore(c, board)` obsługuje `PASS` → `0`, `=`, `+n`, `-n` oraz zapis bezwzględny 0–13, przekazując do `scoreContract(...)`. `scoreContract` liczy premie za częściówkę/koronę, szlem/szlemik, nadróbki i wpadki (z kontrą/bez, przed/po partii) i zwraca wynik ze znakiem z perspektywy NS.
- **IMP**: `impFromDiff(diff)` z `IMP_TABLE` wg WBF Law 78B (wyłączne górne granice `20→0, 50→1, 90→2, 130→3, ..., 4000→23, Infinity→24`, porównanie `ad < limit`), więc np. `|diff| = 40` daje `1 IMP`, `50` daje `2 IMP`, a `4000+` daje `24 IMP`; wartości z przerw między dziesiątkami (np. 11–19, 41–49) trafiają do niższego progu.
- **VP**: `vpFromImpDiff(impDiff, boards, scaleMax)` z `VP_TABLE_20` (dyskretne tabele dla 1,2,3,4,5,6,7,8,9,10,12,14,16 rozdań; najbliższa tabela ≤ `boards`, skalowanie `vpA20 * scaleMax / 20`). Przy 0 kompletnych rozdań `renderDuplicateTotals()` i eksport przekazują `played || boardsCount`, więc przy remisie wynik to `10:10` (lub połowa skali).
- **Milton**: `MILTON_TABLE` (PC 20–40, `pre`/`post`), `miltonExpected(nsHcp, nsVulnerable)` (`pc < 20 → 0`; poza zakresem >40, jeśli nie znaleziono wiersza, `post: 1950 / pre: 1300`; w tabeli 37–40 wynoszą `1400 / 2100`). `expected = miltonExpected(hcp, nsVul)`, `diff = actualNS - expected`, `nsImp = impFromDiff(diff)`, `ewImp = -nsImp`.

## 5. Przepływy UI

Bootstrap na końcu `app.js`: `bindSetup()`, `renderAll()` (duplicate + milton + tabela referencyjna), `applyMode()`.

### Tryby i podzakładki
- `applyMode()` ukrywa wszystkie `.mode-panel` i pokazuje odpowiedni (`mode-home` dla trybu `home`, `mode-duplicate`/`mode-milton` dla trybów gry); wywołuje `updateRoleUI()` i `applyDupSubtab()`.
- `applyDupSubtab()` przełącza `.subpanel` (`dup-sub-entry`, `dup-sub-score`, `dup-sub-setup`) wg `state.ui.dupSubtab`. Nawigacja między podzakładkami odbywa się teraz przez pasek górny (`top-wpis` → `entry`, `top-wyniki` → `score`, `top-dane` → `setup`); podzakładka `#dup-subtabs` jest ukryta (`#dup-subtabs { display: none; }` w `style.css`). Przyciski `top-wpis`/`top-wyniki`/`top-dane` są widoczne tylko w trybie `duplicate` (ukryte w trybie `home`).
- `role-select` nie istnieje już w DOM; rola (`t1`/`t2`/`captain`) jest ustawiana w `state.role`. Przejście na `captain` przy `!state.captainUnlocked` wymaga `confirm('Tryb kapitana może pokazać wyniki z drugiego stołu. Kontynuować?')`, po czym flaga jest zapisywana w stanie.

### Duplicate — podzakładka „Wpis”
- `renderDuplicate()` wywołuje `renderPlayers()`, `renderBoardStrip()`, `renderEntryForm()`, `renderScoreSheet()`, `renderDuplicateTotals()`.
- `getCurrentBoard()` ogranicza `state.ui.currentBoard` do `1..boardsCount`.
- `renderBoardStrip()` buduje przyciski `board-pill` (klasa `active` dla bieżącego, `done` gdy wpis swojego stołu istnieje lub w widoku kapitana oba stoły są wpisane).
- `renderEntryForm()` pokazuje nr rozdania, założenia, rozdającego i etykietę stołu; wypełnia grupy przycisków (`entry-level-group`, `entry-strain-group`, `entry-dbl-group`, `entry-decl-group`) oraz `entry-result` (select); blok `#entry-contract-details` (miano/kontra/rozgrywający) jest ukryty domyślnie i staje się widoczny po wybraniu poziomu 1–7; wybór `PASS` ukrywa go i resetuje wynik; liczy `contractToScore` do `entry-score`; w widoku kapitana wyłącza kontrolki i `entry-save-next`.
- `readEntryFormToState()` (tylko poza widokiem kapitana) zapisuje pięć pól do `entry[getActiveTable()]` + `updatedAt` i `deviceId`, potem `saveState()`.
- Zmiana któregokolwiek pola formularza wywołuje `readEntryFormToState()` i ponowny render; `entry-save-next` zapisuje i przechodzi do następnego rozdania; `entry-prev`/`entry-next` zmieniają `currentBoard`.

### Duplicate — podzakładka „Wynik”
- `renderDuplicateTotals()` iteruje rozdania; kompletny = `contractToScore(entry.t1) !== null && contractToScore(entry.t2) !== null`; dla kompletnego `aImp = impFromDiff(s1 - s2)`, dodawane do `impA` (gdy >0) lub `impB` (gdy <0).
- W widoku kapitana pokazuje `dup-imp-a/b`, `dup-vp-a/b`, liczbę kompletnych i linię różnicy; w widoku stołu wartościIMP/VP są zamaskowane (`—`), a linia pokazuje tylko `Twoje wpisy: x/y`. Licznik `dup-played-count` nadal pokazuje liczbę rozdań kompletnych.
- `renderScoreSheet()` generuje tabelę „Pierniczek” (`#`, `Zał.`, `Rozd.`, `Stół 1`, `NS`, `Stół 2`, `NS`, `IMP A`). W widoku stołu własna kolumna pokazuje kontrakt i zapis NS, druga kolumna tylko `✓ wpisane` albo `—`, kolumna IMP A to `—`. Kliknięcie wiersza ustawia `currentBoard`, przełącza `dupSubtab = 'entry'` i renderuje ponownie.

### Duplicate — podzakładka „Mecz”
- `setup-card`: nazwy drużyn (`dup-team-a`, `dup-team-b`), liczba rozdań (`dup-boards`), skala VP (`dup-vp-scale`), zawodnicy `p-t1-N/S/E/W` i `p-t2-N/S/E/W` (`bindPlayerInputs()`, `renderPlayers()` — w widoku stołu edytowalne są tylko pola własnego stołu).
- `QR / połączenie`: `btn-new-match`, `btn-join-match`, `btn-show-join-qr`, `btn-show-qr`, `btn-import-results`.
- `danger-card`: `btn-reset` z potwierdzeniem; `state = defaultState()` czyści **oba** tryby.

### Milton
- Pojedynczy ekran (`mode-milton`): ustawienia (`milton-boards`, `milton-ns-name`, `milton-ew-name`), `score-card` (`milton-imp-ns/ew`, `milton-diff-line`), tabela `milton-tbody` z kolumnami `PC NS`, `Oczekiwany (NS)`, `Kontrakt`, `Zapis NS`, `Różnica`, `IMP NS`, `IMP EW` oraz `<details>` z tabelą referencyjną `milton-ref-body`.
- `renderMilton()` buduje wiersze i podpina `bindContractInputs('#milton-tbody', 'milton')` oraz `bindMiltonHcpInputs()` (`oninput` dla PC). Zmiany wywołują `recalcMilton()`, które aktualizuje komórki i sumy bez przebudowy tbody.
- **Bilans w UI**: zarówno `renderMilton()`, jak i `recalcMilton()` wyznaczają lidera i margin z jednego podpisanego `impNS` (`margin = Math.abs(impNS)`, `leader = impNS > 0 ? NS : EW`); `impEW = -impNS` służy wyłącznie do prezentacji. Nagłówek eksportu tekstowego (`buildMiltonExport`) wypisuje `Wynik: NS impNS IMP | EW impEW IMP`, a CSV (`miltonCsv`) `IMP impNS-impEW` — bez dodatkowego odejmowania.

## 6. Role, prywatność i granice warstw

- `getActiveTable()` → `t2` gdy `role === 't2'`, inaczej `t1`; `isCaptainView()` → `role === 'captain'`; `isTableView()` → `t1` lub `t2`.
- Edycja kontraktów duplicate w widoku stołu idzie wyłącznie przez `readEntryFormToState()` do `entry[getActiveTable()]`; widok kapitana ją blokuje. Starszy helper `bindContractInputs()` jest używany już tylko przez Milton.
- Widok stołu nie pokazuje surowego zapisu/kontraktu drugiego stołu (tylko status `✓ wpisane`) ani IMP/VP; pełne porównanie wymaga jawnego przełączenia na kapitana.
- **Brak separacji warstw**: scoring, stan, renderowanie DOM, QR i eksport współdzielą `app.js`. Funkcje czyste (np. `getBoardMeta`, `scoreContract`, `impFromDiff`, `vpFromImpDiff`, `contractToScore`, `buildJoinPayload`, `buildResultsPayload`, `applyResultsPayload`) są wywoływane bezpośrednio z handlerów i funkcji renderujących. Podział na moduły jest propozycją z #8, nie stanem obecnym.

## 7. QR, dołączanie i ręczna synchronizacja

Format payloadu to **zwykły JSON** (nie base64url), kodowany przez `encodePayload()` = `JSON.stringify`. `decodePayload()` wycina pierwszy fragment `{...}` z wklejonego tekstu i parsuje JSON.

- `buildJoinPayload()`: `{ v: 1, kind: 'join', match: { id, type: 'duplicate', boardsCount, teamA, teamB, vpScale } }`.
- `buildResultsPayload(tableId)`: `{ v: 1, kind: 'results', matchId, tableId, deviceId, exportedAt, players, results: [{ b, l, s, x, d, r, t }, ...] }`; `compactContract()` mapuje pola kontraktu na krótkie klucze, `expandContract()` odwrotnie; wyniki obejmują tylko rozdania z `hasContractData`.
- `renderQrTo()`: pętla `qrcode(type, 'M')` dla `type = 0..40`, `createSvgTag({ scalable: true, margin: 2 })`; przy błędzie komunikat i kod tekstowy w `qr-text`.
- `showJoinQr()` pokazuje payload join; `showMyQr()` pokazuje payload wyników `getActiveTable()`; `newMatch()` po potwierdzeniu generuje nowy `matchId`, resetuje `duplicate.boards`/`players`, ustawia `role='t1'`, `captainUnlocked=false` i pokazuje QR dołączenia (nie czyści Milton).
- `openScan('join' | 'import')`: `startScan()` używa `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })`, `tickScan()` co klatkę wywołuje `jsQR` na `scan-canvas`; fallback to wklejenie JSON w `scan-input` lub plik przez `handleScanFile()` (`FileReader.readAsText`). Skaner kamery wymaga HTTPS/localhost.
- `applyScanInput()` kieruje payload do `applyJoinPayload()` lub `applyResultsPayload()` wg `kind`.
  - `applyJoinPayload()`: ustawia `matchId`, `mode='duplicate'`, `role='t2'`, konfigurację z `payload.match`, czyści `duplicate.boards` i `players`; nie dotyka Milton.
  - `applyResultsPayload()`: przy innym `matchId` pyta `confirm` i czyści `duplicate.boards`; dla klucza `(matchId, boardNo, tableId)` stosuje last-write-wins wg `Date.parse(updatedAt)` (przy `incT >= curT` nadpisuje); `players` importuje, gdy przychodzące mają dane albo lokalne są puste.

## 8. Eksport

`openExport()` wybiera źródło w zależności od stanu:
- duplicate + widok stołu → `buildMyTableExport(getActiveTable())` (tylko własne wpisy, bez wyników drugiego stołu);
- duplicate + kapitan → `buildDuplicateExport()` (pełna tabela + IMP/VP + zawodnicy);
- milton → `buildMiltonExport()`.

Każda funkcja zwraca `{ text, filename, csv }`. Tekst to wyrównane kolumny do wklejenia; CSV używa separatora `;`, cudzysłowów i BOM `\uFEFF` przy pobieraniu (`downloadCsv()`), nazwy `bridge-counter-*.csv`. `shareExport()` używa `navigator.share` (WhatsApp/e-mail), a przy braku wsparcia/anulowaniu robi `copyExport()` (clipboard API z fallbackiem `execCommand('copy')`).

## 9. PWA / offline

- `manifest.json` + `icon.svg` umożliwiają instalację na ekran główny; `sw.js` cache-first pozwala działać offline po pierwszym załadowaniu.
- Przy wdrożeniu zmian w assetach trzeba zwiększyć `CACHE` w `sw.js`, bo cache-first nie odświeża starych plików bez zmian nazwy cache. Obecnie `bridge-counter-v12`.

## 10. Powiązane dokumenty

- Wymagania i decyzje: `SPEC.md`.
- Zasady pracy i workflow zmian: `AGENTS.md`.
- Otwarte zgłoszenia, znane odchylenia od specyfikacji i plany: `BACKLOG.md`.

Ten dokument opisuje wyłącznie to, co jest w kodzie; odchylenia od specyfikacji są oznaczone inline z linkiem do `BACKLOG.md`.
