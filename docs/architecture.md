# Architektura — v2 (stan obecny)

Dokument opisuje **aktualną implementację** repozytorium `bridge-counter` po decommissioningu v1: aplikacja składa się wyłącznie z warstwy v2 osadzonej w katalogu głównym. Wymagania produktowe są w `SPEC.md`, zasady pracy agentów w `AGENTS.md`, a otwarte zgłoszenia i plany w `BACKLOG.md`.

## 1. Charakter aplikacji

- Statyczna PWA mobile-first, bez buildu, bez frameworków, bez backendu i bez kont.
- Hostowana na GitHub Pages z gałęzi `main` (root): `https://tomaszfilak-rgb.github.io/bridge-counter/`.
- **Wielostronicowa struktura bez routera**: osobne dokumenty HTML dla każdego ekranu, wspólny stan w `localStorage`, nawigacja przez `window.location.href`.
- Czysty scoring (założenia, kontrakt, IMP, VP, tabela miltonowa) wydzielony w `scoring.js` jako UMD (w przeglądarce eksportuje do globalu, w Node przez `require`), bez zależności od DOM. Testy regresyjne w `tests/scoring.test.js` wczytują `scoring.js` bezpośrednio na czystym Node.
- Źródłem prawdy na urządzeniu jest `localStorage` (`bridge-counter-v2`); synchronizacja między telefonami odbywa się ręcznie przez QR / kod JSON / plik JSON. v1 (`bridge-counter-v1`) został wycofany — nie istnieje już ani kod aplikacji v1, ani migracja z jego klucza.

## 2. Pliki i odpowiedzialności

| Plik | Rola |
| --- | --- |
| `index.html` | Ekran startowy (Home): „Kontynuuj”, „Nowy mecz Duplicate”, „Nowa sesja Milton”, „Dołącz do meczu” (dialog skanera QR), przycisk Eksport (placeholder), inline SVG sprite, rejestracja service workera. Ładuje `js/jsqr.js`, `scoring.js`, `js/app.js`, `js/home.js`. |
| `new-match.html` | Kreator nowego meczu Duplicate (krok 1: drużyny, liczba rozdań, skala VP; krok 2: QR dołączenia dla Stołu 2). Ładuje `js/qrcode.min.js`, `scoring.js`, `js/app.js`, `js/new-match.js`. |
| `deals-entry.html` | Wpis wyniku pojedynczego rozdania Duplicate: aktywny mecz (założenia, rozdający), nawigacja po rozdaniach, wybór PASS/poziomu/miana/kontry/rozgrywającego/rezultatu, podgląd zapisu NS, „Zapisz i następne”. Ładuje `scoring.js`, `js/app.js`, `js/deals-entry.js`. |
| `match-details.html` | Dane meczu: podsumowanie IMP/VP, zawodnicy obu stołów, tabela statusu rozdań, generowanie QR dołączenia/wyników, skaner/import QR (kamera, wklejenie JSON, plik). Ładuje `js/qrcode.min.js`, `js/jsqr.js`, `scoring.js`, `js/app.js`, `js/match-details.js`. |
| `milton.html` | Sesja Milton: ustawienia, tabela rozdań (PC NS, oczekiwany zapis, kontrakt, zapis NS, różnica, IMP NS/EW), tabela referencyjna. Ładuje `scoring.js`, `js/app.js`, `js/milton.js`. |
| `css/style.css` | Style mobile-first i tokeny v2 jako custom properties w `:root` (forest green `#075B3C`, deep green `#06452F`, light green `#E7F0D8`, warm cream `#F8F5E9`, card `#FFFDF6`, tekst `#202522`/`#62645F`); style per-strona (`.home-page`, `.deals-page`, `.milton-page`, `.match-data-page`, `.new-match-page`), style współdzielone (`.card`, `.btn`, `.btn-primary`, `.btn-ghost`, `.input`), karty (wspólna reguła), header, badge’e, dialogi, dekoracja kart. |
| `scoring.js` | Czyste stałe i funkcje scoringu bez zależności od DOM (`VUL_CYCLE`, `DEALER_CYCLE`, `VUL_LABELS`, `VUL_CLASSES`, `getBoardMeta`, `isVulnerable`, `IMP_TABLE`, `impFromDiff`, `VP_TABLE_20`, `vpFromImpDiff`, `scoreContract`, `contractToScore`, `MILTON_TABLE`, `miltonExpected`); UMD eksportuje do globalu lub `module.exports`. |
| `js/app.js` | Wspólny stan (`defaultState`, `loadState`, `saveState`, `mergeDeep`, `normalizePlayers`), helpery DOM/formatowania, `ensureBoardEntry`, `ensureMiltonBoardEntry`, `emptyContract`, `startNewMatch`, `startNewMiltonSession`, `activeEntryRole`, `showSaveFeedback` oraz wspólny dialog skanera QR (`openScan`, `startScan`, `tickScan`, `applyScanInput`, `applyJoinPayload`, `bindScanDialogEvents`). Ładowany jako pierwszy skrypt aplikacyjny na każdej stronie. |
| `js/i18n.js` | Tłumaczenia PL/EN (`I18N`, `t(key, vars)`, `setLang`, `applyTranslations`, `initI18n`); teksty interfejsu w HTML przez atrybuty `data-i18n*` (`data-i18n`, `data-i18n-html`, `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-aria-label`, `data-i18n-value`, `data-i18n-document-title`), w JS przez `t()`. Język zapisywany w `state.ui.lang`. |
| `js/home.js` | Renderowanie i zdarzenia ekranu startowego (`renderHome`, `bindHomeEvents`, `onJoinApplied`). |
| `js/new-match.js` | Dwukrokowy kreator meczu, `buildJoinPayload`, `renderQrTo`. |
| `js/deals-entry.js` | Renderowanie i zdarzenia ekranu wpisu (`initDealsEntry`, `populateForm`, `readEntryFormToState`, `updateScorePreview`). |
| `js/match-details.js` | Kontroler ekranu Dane meczu: renderowanie podsumowania, zawodników i tabeli rozdań, QR/import (`renderMatchQr`, `applyResultsPayload`, `onJoinApplied`). |
| `js/match-results.js` | Czyste reguły danych rozdania (UMD): kompletność kontraktu (`isCompleteContract`) i porównanie stołów (`computeBoardResults` — zapisy, IMP, sumy). Używany przez `js/match-details.js` i `js/match-summary.js`. |
| `js/match-summary.js` | Podsumowanie całego meczu (UMD): `calculateMatchSummary` sumuje IMP i wylicza VP, korzystając z reguł `js/match-results.js`. |
| `js/match-share.js` | Składanie tekstu wyników do udostępnienia (UMD): `buildMatchShareText` otrzymuje dane meczu, podsumowanie, wiersze wyników, język i `t`; bez dostępu do DOM i stanu globalnego. Używany przez ekrany Dane meczu i Wpis wyników. |
| `js/match-exchange.js` | Payloady wymiany JSON dla ekranów Dane meczu i Wpis wyników (UMD): `buildJoinPayload`, `buildResultsPayload`, `isValidResultsPayload`; bez dostępu do DOM i stanu globalnego. |
| `js/qr-render.js` | Wspólne generowanie SVG kodu QR (UMD): `createQrSvg` dobiera typ 0–40 i zwraca SVG lub powód błędu; bez tekstów i DOM. Używany przez kreator meczu, Dane meczu i Wpis wyników. |
| `js/milton.js` | Renderowanie i przeliczanie sesji Milton (`initMilton`, `renderMilton`, `recalcMilton`, `renderMiltonRef`). |
| `js/qrcode.min.js` | Vendored `qrcode-generator` (UMD: `qrcode(type, 'M')`), generuje SVG. |
| `js/jsqr.js` | Vendored `jsqr` (UMD: `jsQR`), dekoduje klatki wideo z kamery. |
| `manifest.json` | PWA: `start_url: ./index.html`, `display: standalone`, `icon.svg`, `theme_color: #075B3C`, `background_color: #F8F5E9`. |
| `icon.svg` | Ikona PWA (`any maskable`). |
| `service-worker.js` | Service worker: `CACHE = 'bridge-counter-v2-r9'`, network-first z dopisaniem do cache i fallbackiem na `./index.html`; buforuje wszystkie strony, `scoring.js`, `css/`, `js/`, `manifest.json`, `icon.svg`. Przy aktywacji usuwa stare cache i przejmuje kontrolę (`clients.claim()`). |
| `README.md` | Opis użytkownika, założenia, uruchomienie lokalne, linki do dokumentacji. |
| `SPEC.md` | Specyfikacja wymagań i decyzji produktowych. |
| `AGENTS.md` | Instrukcje i workflow dla agentów kodujących. |
| `docs/ui-design-system.md` | Definicja systemu UI: tokeny kolorów, zasady wyglądu (rounded cards, ciemne cienie, mobile-first) i wymogi dla nowych/zmodyfikowanych ekranów i komponentów. |
| `tests/scoring.test.js` | Testy regresyjne scoringu (IMP WBF Law 78B, meta rozdania, kontrakt, VP, Milton), Node bez zależności. |

## 3. Stan i trwałość danych

- Klucz: `STORAGE_KEY = 'bridge-counter-v2'`. `loadState()` czyta wyłącznie ten klucz; przy braku lub błędzie parsowania zwraca świeży stan z `defaultState()` (z `createdAt: null`, `matchId: null` — aktywna gra powstaje dopiero po utworzeniu meczu lub sesji).
- `mergeDeep(defaultState(), s)` uzupełnia brakujące pola zapisanego stanu; `loadState()` dodatkowo normalizuje `role`, `deviceId`, `matchId`, `createdAt`, `duplicate.players` oraz `ui.currentBoard`/`ui.dupSubtab`.
- `saveState()` zapisywane po każdej zmianie (auto-save); brak IndexedDB i brak backendu.
- Każda strona ładuje niezależnie `js/app.js`, więc `let state = loadState()` odtwarza stan z `localStorage` przy przejściu między dokumentami.

Kształt stanu (`defaultState()` w `js/app.js`):

```js
{
  version: 2,
  mode: 'duplicate' | 'milton',
  deviceId: 'd-...',
  role: 't1' | 't2' | 'captain',
  captainUnlocked: false,
  matchId: 'm-...' | null,
  createdAt: ISO | null,
  ui: { dupSubtab: 'entry', currentBoard: 1..16, onboarded: false, matchDataVisible: false, lastEntryBoard: 1, lastActiveMode?: 'duplicate' | 'milton', lang: 'pl' | 'en' },
  duplicate: {
    teamA, teamB, boardsCount (1..16), vpScale (20 | 30),
    players: { t1: {N,S,E,W}, t2: {N,S,E,W} },
    boards: { [boardNo]: { t1: Contract, t2: Contract } }
  },
  milton: {
    nsName, ewName, boardsCount (1..16),
    boards: { [boardNo]: { hcp, level, strain, dbl, decl, result } }
  }
}
```

`Contract` = `{ level, strain, dbl, decl, result, updatedAt, deviceId }`. Puste kontrakty tworzy `emptyContract()`; rekordy zapewniają `ensureBoardEntry(board)` (duplicate) i `ensureMiltonBoardEntry(board)` (milton). Uwaga: pola `role`/`captainUnlocked` oraz część `ui` pozostały w modelu stanu ze starszej wersji; obecny UI nie udostępnia widoku kapitana ani podzakładek `score`/`setup`.

## 4. Logika scoringu

Wszystkie stałe i funkcje czyste mieszkają w `scoring.js` i są ładowane globalnie przed `js/app.js`; można je testować bez DOM przez `require('./scoring.js')`.

- **Meta rozdania**: `getBoardMeta(board)` z `VUL_CYCLE` i `DEALER_CYCLE` dla 1–16 (cykl się powtarza); `isVulnerable(vulnerability, declarer)`.
- **Kontrakt → zapis NS**: `contractToScore(c, board)` obsługuje `PASS` → `0`, `=`, `+n`, `-n` oraz zapis bezwzględny 0–13, przekazując do `scoreContract(...)`. `scoreContract` liczy premie za częściówkę/koronę, szlem/szlemik, nadróbki i wpadki (z kontrą/bez, przed/po partii) i zwraca wynik ze znakiem z perspektywy NS.
- **IMP**: `impFromDiff(diff)` z `IMP_TABLE` wg WBF Law 78B (wyłączne górne granice `20→0, 50→1, 90→2, 130→3, ..., 4000→23, Infinity→24`, porównanie `ad < limit`), więc np. `|diff| = 40` daje `1 IMP`, `50` daje `2 IMP`, a `4000+` daje `24 IMP`.
- **VP**: `vpFromImpDiff(impDiff, boards, scaleMax)` z `VP_TABLE_20` (dyskretne tabele dla 1,2,3,4,5,6,7,8,9,10,12,14,16 rozdań; najbliższa tabela ≤ `boards`, skalowanie `vpA20 * scaleMax / 20`).
- **Milton**: `MILTON_TABLE` (PC 20–40, `pre`/`post`), `miltonExpected(nsHcp, nsVulnerable)` (`pc < 20 → -miltonExpected(40 - pc, nsVulnerable)` — lustro przez EW, bo suma PC = 40; poza zakresem >40, jeśli brak wiersza, `post: 1950 / pre: 1300`; wiersze 37–40: `1400 / 2100`). Różnica `actualNS - expected` zamieniana na IMP przez `impFromDiff`; dodatni IMP należy do NS, ujemny do EW.

## 5. Przepływy UI i wzorce

### Wzorce projektowe
- **State-driven, multi-page**: wspólny moduł `js/app.js` inicjalizuje `state` z `localStorage` na każdej stronie; strony odpowiadają za renderowanie i zdarzenia swojego ekranu, korzystając ze wspólnych helperów.
- **Czysty scoring poza DOM**: `scoring.js` (UMD) jest jedynym źródłem reguł scoringu dla przeglądarki i testów Node.
- **Auto-save po każdej zmianie**: modyfikacja stanu wywołuje `saveState()`, bez przycisku „Zapisz mecz”.
- **i18n (PL/EN)**: `js/i18n.js` ładuje słowniki PL/EN i tłumaczy DOM przez `data-i18n*`; nowe etykiety i komunikaty dodajemy jako klucze w obu słownikach i używamy `t(key, vars)` w JS (bez hardcoded stringów).
- **Inline SVG sprite**: ikony zdefiniowane jako `<symbol>` w każdym dokumencie HTML, bez zewnętrznych zasobów ikonowych.
- **Vendored biblioteki bez buildu**: `qrcode.min.js` i `jsqr.js` ładowane bezpośrednio przez znaczniki `<script>`.

### Home (`index.html`, `js/home.js`)
- `renderHome()` pokazuje sekcję „Kontynuuj”, gdy istnieją `state.matchId` i `state.createdAt`; kieruje do `deals-entry.html` (duplicate) lub `milton.html` (milton) wg `state.ui.lastActiveMode`.
- „Nowy mecz Duplicate” → `new-match.html`; „Nowa sesja Milton” → `startNewMiltonSession()` i `milton.html`; „Dołącz do meczu” → `openScan('join')` (skaner QR / wklejenie JSON / plik), po dołączeniu jako Stół 2 przejście do `deals-entry.html`.
- Przycisk Eksport wyświetla komunikat `Eksport nie jest jeszcze dostępny w V2.` — eksport tekst/CSV z v1 nie został przeniesiony.

### Kreator meczu (`new-match.html`, `js/new-match.js`)
- Krok 1: nazwy drużyn, liczba rozdań (1–16), skala VP (20/30); `wizardMatchId` zachowuje ID meczu między krokami.
- Krok 2: `buildJoinPayload()` + `renderQrTo()` generuje QR dołączenia dla Stołu 2; `applyNewMatchConfig()` wywołuje `startNewMatch(...)` i przechodzi do `deals-entry.html`.

### Wpis wyniku (`deals-entry.html`, `js/deals-entry.js`)
- `initDealsEntry()` sprawdza `state.matchId`; bez aktywnego meczu pokazuje komunikat „Brak aktywnego meczu”.
- `populateForm(board)` wypełnia założenia/rozdającego z `getBoardMeta(board)`, numery rozdania i aktualny kontrakt wybranego stołu (`activeEntryRole()` → `t2` gdy `role === 't2'`, inaczej `t1`).
- Wybór PASS/poziomu ukrywa lub pokazuje `#entry-contract-details`; `updateScorePreview(board)` liczy `contractToScore`; `readEntryFormToState()` zapisuje kontrakt z `updatedAt` i `deviceId`; „Zapisz i następne” przechodzi do kolejnego rozdania (bez przejścia poza ostatni).

### Dane meczu (`match-details.html`, `js/match-details.js`)
- `renderOverview()` sumuje IMP dla kompletnych rozdań (`contractToScore(t1) - contractToScore(t2)` → `impFromDiff`) i liczy VP przez `vpFromImpDiff`; `renderPlayers()` pokazuje zawodników, a `renderBoardStatusTable()` renderuje wiersze i sumy z `MatchResults.computeBoardResults()`.
- `renderMatchQr('join' | 'results')` generuje QR/kod JSON; wspólny `openScan()` z `js/app.js` obsługuje kamerę (`jsQR`), wklejenie JSON i plik; `applyScanInput()` kieruje do `applyJoinPayload()` lub `applyResultsPayload()` (z `js/match-details.js`).
- Import wyników nadpisuje wpisy dla `(matchId, boardNo, tableId)` danymi z payloadu, przy innym `matchId` wymaga potwierdzenia.

### Milton (`milton.html`, `js/milton.js`)
- `renderMilton()` buduje tabelę rozdań i podpina zdarzenia; `recalcMilton()` przelicza komórki i sumy bez przebudowy tbody; `renderMiltonRef()` wypełnia tabelę referencyjną z `MILTON_TABLE`.

### Ograniczenia obecnej v2 (niezaimplementowane funkcje z v1)
- **Brak eksportu** tekst/CSV i Web Share API.
- **Brak widoku kapitana** i maskowania wyników drugiego stołu; `match-details.html` pokazuje podsumowanie i tabelę statusów rozdań, a rola w stanie pozostaje `t1`/`t2` (wartość `captain` nie jest używana przez UI).
- **Brak ekranu „Wyniki”** (tabeli „Pierniczek”) oraz przycisku resetu danych.

## 6. QR, dołączanie i ręczna synchronizacja

Format payloadu to **zwykły JSON** (`encodePayload()` = `JSON.stringify`, `decodePayload()` = `JSON.parse` fragmentu `{...}` po `trim()`).

- `buildJoinPayload()` (`js/new-match.js`): `{ kind: 'join', match: { id, teamA, teamB, boardsCount, vpScale } }`.
- `renderMatchQr('results')` (`js/match-details.js`): `{ kind: 'results', matchId, tableId, results: [{ board, contract }, ...] }`.
- `renderQrTo()` (w `js/new-match.js` i `js/match-details.js`): pętla `qrcode(type, 'M')` dla `type = 0..40`, `createSvgTag({ scalable: true, margin: 2 })`; przy błędzie komunikat i pole tekstowe z JSON-em.
- `applyJoinPayload()` (`js/app.js`) ustawia `matchId`, `mode='duplicate'`, `role='t2'` i konfigurację z payloadu, czyści `duplicate.boards`/`players`; nie dotyka Milton. Dalej wywołuje hook strony `onJoinApplied()` (odświeżenie danych meczu albo przejście do wpisu rozdań).
- `startScan()` używa `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })`, `tickScan()` co klatkę wywołuje `jsQR`; fallbackiem jest wklejenie JSON lub plik przez `handleScanFile()`. Kamera wymaga HTTPS/localhost.

## 7. PWA / offline

- `manifest.json` + `icon.svg` umożliwiają instalację na ekran główny; każda ze stron rejestruje `service-worker.js` (w `install` dodawany jest pełny zestaw ASSETS, w `activate` usuwane są stare cache).
- `service-worker.js` jest network-first: przy braku sieci zwraca wpis z cache albo `./index.html`.
- Przy wdrożeniu zmian w assetach trzeba zwiększyć `CACHE` w `service-worker.js` (obecnie `bridge-counter-v2-r46`), bo w przeciwnym razie przeglądarki mogą serwować stare pliki z cache.

## 8. Powiązane dokumenty

- Wymagania i decyzje: `SPEC.md`.
- Zasady pracy i workflow zmian: `AGENTS.md`.
- Otwarte zgłoszenia, znane odchylenia od specyfikacji i plany: `BACKLOG.md`.

Ten dokument opisuje wyłącznie to, co jest w kodzie; odchylenia od specyfikacji są oznaczone inline.
