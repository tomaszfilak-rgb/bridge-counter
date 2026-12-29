# Audyt techniczny ePierniczek (Bridge Counter V2) przed wydaniem 1.0

**Data audytu:** 2026-12-29  
**Stan kodu:** katalog roboczy na dzień 2026-12-29; numery linii w sekcji 3 i dalszych odnoszą się do stanu z audytu (przed naprawami).  
**Metoda:** przegląd statyczny kodu, uruchomienie istniejących testów Node (`node --check`, `node tests/*.test.js`) oraz diagnostyka w pamięci **[VM]** (izolowany kontekst Node/VM z podpiętym `js/i18n.js`, bez modyfikacji plików projektu).  
**Stan repozytorium:** po audycie naprawiono **B25, B17, B1, B2, B5, B7, B6** (zmieniono `scoring.js`, `js/app.js`, `js/deals-entry.js`, `js/match-details.js`, `js/i18n.js`, `match-details.html`, `tests/scoring.test.js`); nic nie zostało commitowane. Pozostałe błędy opisane poniżej są nadal aktualne, o ile nie oznaczono ich jako ✅ **NAPRAWIONE**.

**Konwencje:**
- **[VM]** — wynik pomiaru lub symulacji w pamięci Node (nie test przeglądarki, nie urządzenie fizyczne).
- **T1 / T2** — dwa fizyczne telefony: Stół 1 (`role: 't1'`, NS = A „Pierniki”, EW = B „Gwiazdka”) oraz Stół 2 (`role: 't2'`, NS = B „Gwiazdka”, EW = A „Pierniki”).
- **Zestaw kontrolny** używany w całym raporcie: `boardsCount = 8`, `vpScale = 20`, drużyny A = „Pierniki”, B = „Gwiazdka”; 4 ukończone rozdania:
  - R1 (vul none, rozdający N): T1 `3NT N =` (NS +400), T2 `3NT N -1` (NS −50) → różnica +450 → **+10 IMP dla A**;
  - R2 (vul NS, E): T1 `4H N =` (+620), T2 `4H N =` (+620) → **0 IMP**;
  - R3 (vul EW, S): T1 `4S E =` (NS −620), T2 `4S E -1` (NS +100) → różnica −720 → **−12 IMP dla A**;
  - R4 (vul both, W): T1 `PASS` (0), T2 `1NT N =` (+90) → różnica −90 → **−3 IMP dla A**.
  - **Poprawne saldo: A = −5 IMP, B = +5 IMP**, różnica **5 IMP dla B („Gwiazdka”)**, ukończone **4/8**, poprawne VP **A 8.0 / B 12.0** (`vpFromImpDiff(-5, 4, 20) = 8`), poprawny wiersz „Razem IMP” **−5 / +5**.
  - **Wartości z UI w chwili audytu [VM]:** `md-imp-a = '-5'`, `md-imp-b = '+5'`, `md-diff-line` = „Różnica: 10 IMP dla Gwiazdka”, `md-vp-a = '7.0'`, `md-vp-b = '13.0'`, wiersz „Razem IMP” = `10 / 15`, tekst udostępniania kończy się na `… Różnica: 10 IMP dla Gwiazdka; VP: 7.0 / 13`.
  - **Po naprawie B1/B2/B5/B7 [VM]:** `md-imp-a = '-5'`, `md-imp-b = '+5'`, `md-diff-line` = „Różnica: 5 IMP dla Gwiazdka”, `md-vp-a = '8.0'`, `md-vp-b = '12.0'`, wiersz „Razem IMP” = `-5 / +5`, tekst udostępniania kończy się na `… Różnica: 5 IMP dla Gwiazdka; VP: 8.0 / 12.0` (oraz `Data: 29.12.2026`, `Gra: Duplicate · 8 rozdań`, `3NT N =`, `4♥ N =`, `PASS`).

---

## 1. Co działa i zostało potwierdzone testami

### 1.1 Oficjalne testy automatyczne (faktycznie uruchomione)

| Komenda | Wynik | Zakres |
| --- | --- | --- |
| `node --check` dla `scoring.js`, `service-worker.js` i wszystkich `js/*.js` | **PASS** | Poprawność składni JS |
| `node tests/scoring.test.js` | **PASS: 32 passed, 0 failed** (po naprawie B25: **33 passed, 0 failed**) | Tabela WBF IMP (0–24, granice i symetria znaku), `getBoardMeta` (1–17), kary/premie, `vpFromImpDiff` (remis, skalowanie), `scoreContract`, `contractToScore` (po B25 także brak wpisu `t1`/`t2`) |
| `node tests/deals-entry-stepper.test.js` | **FAIL** | `ReferenceError: t is not defined` — patrz B13 |
| `node tests/match-results-renderer.test.js` | **FAIL** | `ReferenceError: t is not defined` — patrz B13 |
| `node tests/milton-registration.test.js` | **FAIL** | `ReferenceError: initI18n is not defined` — patrz B13 |

**Potwierdzone poprawne obliczenia (test `scoring.test.js` oraz pomiary [VM]):**
- Tabela WBF IMP (`scoring.js:20–38`) i kierunek różnicy `s1 - s2` (NS1 − NS2; przy T1 NS=A i T2 NS=B/EW=A daje poprawnie saldo A = −5, B = +5).
- `scoreContract` (`scoring.js:76–141`) poprawnie liczy kary, premie i szlemy, m.in. 7NT vul = 2220, 6♠ E nonvul +1 NS = −1010, 4♠ X −3 nonvul = −500, 2♣ +1 = 110, 5♣X = 550, 4♥X +2 nonvul = 790, 4♥ +1 = 450.
- `MILTON_TABLE` / `miltonExpected` (`scoring.js:169–203`) są zgodne z wymogiem zachowania istniejącej tabeli i reguł z `SPEC.md` §5.3/§5.4 — **nie są błędem** (nieaktualny jest jedynie komentarz w `scoring.js:194`, patrz B35).
- Poziome przewijanie tabel (`min-width: 600px` / `760px` w `css/style.css` z `overflow-x: auto` w `.board-status-scroll` i `.milton-table-wrap`) jest zamierzonym układem responsywnym — **nie jest błędem**.

### 1.2 Diagnostyka [VM] (potwierdzone fragmenty logiki)

- `getBoardMeta` (`scoring.js:6–14`) dla rozdań 1–16 i powrót cyklu po 16; `contractToScore` (`scoring.js:143–167`) zwraca 0 dla `PASS` (`:145`).
- `stopScan` (`app.js:250–257`) poprawnie zatrzymuje strumienie kamery i anuluje `requestAnimationFrame`.
- `shareMatchResults` (`match-details.js:138–162`) poprawnie obsługuje `AbortError` i zapewnia fallback dialog tekstowy; `showShareFallback` działa bez Web Share API.
- `startNewMiltonSession` (`app.js:155–166`) **zachowuje `duplicate.boards`** — dane meczu Duplicate nie są kasowane przy przejściu na Miltona (choć sam powrót w UI do tego meczu jest zablokowany — B26).
- `applyJoinPayload` (`app.js:314–334`) sprawdza obecność `payload.match.id` (`:315`) i ogranicza `boardsCount` do 1–16 (`:327`); po naprawie B17 wywołanie `join` w trybie `import` jest odrzucane przed `applyJoinPayload`.
- `loadState` (`app.js:42–88`) ma `try/catch` przy uszkodzonym JSON i normalizuje `players`, `lang`, `role` (`:57–64`); po naprawie B25 normalizuje też `boards[b].t1/t2` przez `normalizeBoards()` (wcześniej `mergeDeep` nie uzupełniało brakujących wpisów).
- Stepper formularza (`deals-entry.js`) i `contractFromForm` (`deals-entry.js:138–145`): zakres `-13..+6`, `PASS` zwraca `result: ''`; z podpiętym `js/i18n.js` test `deals-entry-stepper.test.js` **przechodzi w PL** ([VM]).
- Logika rejestracji Miltona (`milton.js`): z podpiętym `js/i18n.js` przechodzi walidację poprawnych danych, obsługę X/XX, 20 rozdań, sumy IMP, czyszczenie formularza i persystencję po reloadzie — test pada dopiero na asercji treści komunikatu (`:271`, B13).
- `#entry-board-num` jest poprawnie aktualizowane w `deals-entry.js:70–71` (nie jest martwym elementem).
- `PASS` ma `level: 'PASS'` (truthy), więc jest liczony w podsumowaniu i **eksportowany do QR** (`match-details.js:206`) — to zachowanie jest poprawne i stanowi punkt kontrolny.

### 1.3 Założenia, które **nie zostały potwierdzone** (brak środowiska/urządzeń)

- Brak pliku `.opencode/local-environment.md` → zgodnie z `AGENTS.md` obowiązują konserwatywne domyślne ustawienia: **brak testów przeglądarkowych (także headless), brak smoke testu UI, brak sprawdzenia renderu CSS na małych ekranach, brak kamery, brak instalacji/aktualizacji PWA na Androidzie, brak restartów telefonów, brak testu na dwóch fizycznych telefonach**.
- Nie zweryfikowano w przeglądarce działania `<dialog>.showModal()`, rzeczywistego skanowania QR, Web Share API, zachowania SW offline ani przełączania PL/EN w realnym DOM.
- Wszystkie wyniki oznaczone **[VM]** to symulacje w Node, nie zastępują testów na urządzeniach.

---

## 2. Co jest zaimplementowane, ale nieprzetestowane

| Obszar | Co istnieje w kodzie | Dlaczego nieprzetestowane |
| --- | --- | --- |
| Skaner QR i kamera | `openScan`/`tickScan`/`stopScan`/`decodePayload` (`app.js:190–353`), `js/jsqr.js`, `js/qrcode.min.js` | Wymaga kamery i przeglądarki (brak środowiska) |
| Kreator meczu krok 2 (QR dołączenia) | `new-match.html`, `js/new-match.js` | Render DOM i `<dialog>` nieuruchamiane |
| Natywne dialogi `<dialog>` | `scan-dialog`, `entry-confirm-dialog`, `share-fallback-dialog` | Brak przeglądarki (Escape, fokus, `showModal()`) |
| Responsywny UI / CSS | `css/style.css` (mobile-first, tabele z `overflow-x: auto`) | Brak renderu na małych ekranach |
| Web Share API | `shareMatchResults` (`match-details.js:138–162`) | Brak telefonu z Android/iOS |
| PWA, SW i tryb offline | `service-worker.js`, `manifest.json`, rejestracja w 5 plikach HTML | Brak instalacji i testu offline w przeglądarce/telefonie |
| Aktualizacja SW `bridge-counter-v2-r20` | `service-worker.js:1–33` | Brak istniejącej instalacji do aktualizacji |
| `localStorage` w warunkach skrajnych i wiele kart | `saveState` (`app.js:74`), brak listenera `storage` | Brak symulacji limitu i dwóch kart w przeglądarce |
| Przełączanie PL/EN w realnym DOM | `js/i18n.js`, `btn-language` na `index.html:53` | Brak przeglądarki; w [VM] widać błędy B30/B34–B36/B38 |

---

## 3. Znalezione błędy (B1–B41)

### 3.1 Wyniki, podsumowanie i prezentacja (B1–B11)

**B1 — Zdublowany `diff` w podsumowaniu meczu** ✅ **NAPRAWIONE**  
`js/match-details.js:264–265, 269, 280` (numery linii sprzed naprawy)  
Mechanizm: `impA += boardImp; impB -= boardImp`, a następnie `diff = impA - impB`, czyli `2 * impA`; `Math.abs(diff)` w linii różnicy. Wpływ przed naprawą: dla zestawu kontrolnego `md-imp-a = '-5'` i `md-imp-b = '+5'`, ale „Różnica: 10 IMP dla Gwiazdka” zamiast **5 IMP**. Ten sam błąd powtarzał `buildShareText` (B7).  
**Naprawa:** `diff = impA` w `renderOverview()` i `buildShareText()`; dla zestawu kontrolnego [VM] „Różnica: 5 IMP dla Gwiazdka”.

**B2 — Błędne VP w podsumowaniu meczu** ✅ **NAPRAWIONE**  
`js/match-details.js:270–271` (numery linii sprzed naprawy); wymaganie `SPEC.md:130` (liczba ukończonych rozdań)  
Mechanizm: `vpFromImpDiff(diff, boardsCount, ...)` zamiast `vpFromImpDiff(impA, playedCount, ...)` — podwaja różnicę i zamiast liczby rozegranych rozdań podaje planowaną liczbę rozdań. Wpływ przed naprawą [VM] (4/8, saldo A = −5): `7.0 / 13.0` zamiast poprawnych **8.0 / 12.0**.  
**Naprawa:** `vpFromImpDiff(impA, playedCount, scale)` w `renderOverview()` i `vpFromImpDiff(impA, played, scale)` w `buildShareText()`; dla zestawu kontrolnego [VM] `8.0 / 12.0`.

**B3 — Własne wyniki Stołu 2 są ukrywane, gdy brak wyników Stołu 1 (bloker T2)**  
`js/match-details.js:381` (`hasT1`), `:396` (`t2ForDisplay = hasT1 ? c2 : null`), `:400` (`formatTableResult(null, s2)` → `'—'`, `:346–349`), `:258–266` (`renderOverview`)  
Mechanizm: tabela wyników wyświetla `t2` tylko wtedy, gdy istnieje `t1`; `renderOverview` liczy IMP wyłącznie z par obu stołów. Wpływ [VM]: po `applyJoinPayload` i wpisaniu własnych wyników w `t2` (bez `t1`) wszystkie komórki pierwszych 4 wierszy pokazują `—`, a `playedCount = 0`, IMP 0/0. Stół 2 nie widzi własnych wpisów ani wyniku pośredniego, co łamie `SPEC.md:78–79, 132–137`.

**B4 — Podsumowanie liczone i pokazywane przy 0 ukończonych rozdań; brak oznaczenia „wynik częściowy”**  
`js/match-details.js:250–281`, `:9–11`  
Mechanizm: VP i linia różnicy liczone są zawsze, nawet przy `playedCount = 0` → `10.0 / 10.0` i „Różnica: 0 IMP dla …”. Brak rozróżnienia wyników lokalnych i zaimportowanych oraz etykiety wyniku częściowego. Dodatkowo przy `!state.matchId` `initMatchDetails` pokazuje tylko 1,8 s feedback (`app.js:175–185`) i normalnie renderuje ekran 0/8.

**B5 — Wiersz „Razem IMP” w tabeli sumuje tylko dodatnie zyski** ✅ **NAPRAWIONE**  
`js/match-details.js:390–393` (`Math.max(0, ...)`), `:401–402`, `:406–410` (numery linii sprzed naprawy)  
Mechanizm: do sum dodawane są wyłącznie wartości nieujemne, bez znaku strat. Wpływ przed naprawą [VM] dla zestawu kontrolnego: wiersze IMP `10/0, 0/0, 0/12, 0/3`, a „Razem IMP” = **10 / 15**, podczas gdy poprawne saldo to **−5 / +5** (sprzeczne z `md-imp-a/b` z B1).  
**Naprawa:** usunięto `Math.max(0, …)`, komórki i sumy formatowane przez `fmtSigned()`; dla zestawu kontrolnego [VM] „Razem IMP” = `-5 / +5`.

**B6 — Martwa karta meczu i `Mecz m-…` zamiast nazw drużyn** ✅ **NAPRAWIONE**  
`match-details.html:77` (`#match-name-display` ze sztywnym `data-i18n="match.noActive"` → zawsze „Brak aktywnego meczu”), `:82` (`#match-start` = `—`), `:86` (`#match-team-a`), `:90` (`#match-team-b`); brak tych ID w JS. Na ekranie wpisu `#match-name` pokazuje `t('entry.matchLabel', {id: state.matchId})` = „Mecz m-…” (`js/deals-entry.js:52–55`, `js/i18n.js:98, 324`).  
**Naprawa:** usunięto sztywne `data-i18n` z `#match-name-display`; `renderOverview()` wypełnia nazwę meczu (`Drużyna A vs Drużyna B` lub `t('match.noActive')`), datę ze `state.createdAt` oraz nazwy drużyn; `updateEntryUI()` pokazuje nazwy drużyn w `#match-name`; dodano klucz `common.vs` (PL/EN).

**B7 — Błędny tekst udostępniania** ✅ **NAPRAWIONE** (zakres opisany w audycie)  
`js/match-details.js:76–79, 90–93, 121–126` (numery linii sprzed naprawy)  
Mechanizm: `:90–92` czyta `d.createdAt` (`state.duplicate.createdAt` nie istnieje; `createdAt` jest w `state`, `app.js:14`) → „Data: —”; `:92` etykieta „Data:” po polsku; `:93` `8 rozdania` (`common.boards` bez odmiany); `:76` PASS jako `'PAS'`; `:77–79` surowe kody (`H` zamiast `♥`, `(decl)`); `:121–126` powiela B1/B2 i dla drugiej składowej VP nie wywołuje `.toFixed(1)`. Wpływ przed naprawą [VM], ostatnia linia: `Podsumowanie: 4/8 rozdań ukończonych; Różnica: 10 IMP dla Gwiazdka; VP: 7.0 / 13`. (`shareMatchResults` i obsługa `AbortError` działają poprawnie.)  
**Naprawa:** data ze `state.createdAt`, klucz `t('match.shareDate')` (PL/EN), odmiana `boardCountWord()` („rozdanie/rozdania/rozdań”, PL/EN), `PASS`, symbole kolorów (`STRAIN_SYMBOLS`), format `3NT N =`, poprawione diff/VP i `.toFixed(1)` dla obu VP; zweryfikowano [VM] w PL i EN. **Pozostałość:** pozostałe etykiety w `buildShareText()` oraz odmiana w `boardCountWord()` nadal są literałami w JS (nie w `js/i18n.js`) — do ujednolicenia z zaktualizowaną regułą i18n w `AGENTS.md` (por. B35).

**B8 — Niespójny format wierszy i nagłówków tabeli wyników**  
`js/match-details.js:327, 330, 343–349, 362, 398`  
Mechanizm: PASS renderuje `'PASS · — · 0 · 0'` (cztery pola zamiast trzech), `:327` `'None'`/`'Both'` po angielsku w PL UI, `:362` nagłówek `t('common.dealer')` = `'Rozd.'`, a `:398` w treści znów „Rozdający N”. Wpływ [VM]: komórka `'PASS · — · 0 · 0'`, zwykły wiersz `'3NT N · 9 · +400'`.

**B9 — Niezgodność tabeli VP z komentarzem i skalowaniem**  
`scoring.js:40–73`  
Mechanizm: komentarz `:40` mówi „WBF continuous”, ale `:43–73` to tabela dyskretna; klucze `VP_TABLE_20` to tylko `1–10, 12, 14, 16` (brak **11, 13, 15**); `:63` dla brakującego klucza bierze najbliższą tabelę `<= n` (np. `vpFromImpDiff(11, 11, 20) = 13` z tabeli 10); `:59` `Math.max(1, ...)` daje `vpFromImpDiff(5, 0, 20) = 14`; `:71` skalowanie `vpA20 * (scaleMax / 20)` daje ułamki (`vpFromImpDiff(10, 8, 30) = 19.5`). UI oferuje tylko skale 20 i 30 (`new-match.html:79–82`). **Uwaga:** sama metoda VP musi zostać zachowana wg `SPEC.md` §5.4 — poprawie podlegają przede wszystkim argumenty w B1/B2, a ewentualne zmiany tabeli wymagają decyzji produktowej.

**B10 — Brak walidacji `contractToScore` i `impFromDiff`**  
`scoring.js:31–37, 84, 146, 148, 152–156`  
Mechanizm: `contractToScore` sprawdza tylko `c.result === ''` (`:146`) — [VM]: `result: null` i `' '` dla `3NT N` dają **−450** (przez `Number(null) = 0` w `:155–156`); `result: '-'` i `'+'` dają po `:152–153` `Number(''.slice(1)) = 0` → liczone jak `=` (**400**); brak `Number.isInteger(level)` (`:84, 148`) → `level: '3.5'` dla `3.5NT N =` daje **415**. `impFromDiff` dla `NaN`/`undefined` zwraca **24** (`:32–37`).

**B11 — Niespójna perspektywa znaku zapisu**  
`scoring.js:140`, `deals-entry.html:183–185, 204`, `js/deals-entry.js:312–319`, `js/match-details.js:342–349`, `tests/deals-entry-stepper.test.js:78–80`  
Mechanizm: `contractToScore` zwraca znak NS; podgląd `#entry-score` ma etykietę „Zapis (NS)” i dla `3NT E =` pokazuje **−400**; dialog potwierdzenia neguje wynik dla `E`/`W` i pokazuje **+400** pod etykietą „Zapis strony rozgrywającej”; tabela znów pokazuje NS (`3NT E · 9 · -400`). Test `:78–80` utrwala `+450` dla W.

### 3.2 Formularz wpisu i nawigacja (B12–B16)

**B12 — Pusty formularz = „PASS” w dialogu, brak walidacji przy zapisie**  
`js/deals-entry.js:295, 327–337, 384–388`  
Mechanizm: `showConfirmation` startuje od `contractText = 'PASS'`. [VM]: pusty formularz → `'PASS'`, detail `''`, score `'—'`; `acceptConfirmation` bez walidacji zapisuje `level: ''` (ustawiając `updatedAt`/`deviceId` w `readEntryFormToState`). Dla samego `level: '3'` bez koloru/rozgrywającego/wyniku `contractToScore` zwraca `null`, ale `match-details.js:381` (`hasT1`) uznaje wpis za istniejący, `formatContract` (`:331–340`) skleja `3— —`, a `:206` eksportuje go w QR. Etykieta PASS w formularzu czyści pola poprawnie (`contractFromForm:140–141`, `deals-entry.js:214–219`).

**B13 — 3 z 4 oficjalnych testów czerwone przez harnessy + sprzeczne asercje i18n**  
`tests/deals-entry-stepper.test.js:22–30, 72, 74`; `tests/match-results-renderer.test.js:10–30, 50, 63, 65, 68–71`; `tests/milton-registration.test.js:123–151, 271`; `js/deals-entry.js:301–303`; `js/match-details.js:362`; `js/milton.js:4`  
Mechanizm: konteksty VM w testach nie ładują `js/i18n.js` → `ReferenceError: t is not defined` (stepper, renderer) i `ReferenceError: initI18n is not defined` (Milton). Po podpięciu prawdziwego `js/i18n.js` w [VM]:
- `deals-entry-stepper`: **PL PASS**; **EN FAIL `:74`** (test oczekuje polskiego `'S · wziął +1'`, aplikacja zwraca `'S · made +1'`);
- `match-results-renderer`: **PL FAIL `:63`** (`/Dealer N/`, w HTML `<th>Rozd.</th>`), **EN FAIL `:68–71`** (test oczekuje `'Razem IMP'`, HTML ma `'Total IMP'`); przy tym `:65` utrwala zbugowany format `'PASS · — · 0 · 0'` (B8);
- `milton-registration`: przechodzi całą logikę, ale **FAIL `:271` w PL i EN** (test oczekuje `'Deal 20 registered.'`; i18n daje `'Rozdanie 20 zarejestrowane.'` / `'Board 20 registered.'`).

**B14 — `prev`/`next` zapisuje formularz bez potwierdzenia i walidacji**  
`js/deals-entry.js:260–285` (`:265, 267, 279, 281`), `:384–390`  
Mechanizm: oba przyciski wołają `readEntryFormToState()` (które nadpisuje `updatedAt` i wywołuje `saveState()`), a potem dodatkowo `saveState()`. Wpływ: przypadkowa zmiana lub sam poziom zapisuje się po cichu i może trafić do QR.

**B15 — Cicha utrata niezatwierdzonych zmian przy wyjściu i „Odrzuć”**  
`js/deals-entry.js:171–190, 340–345, 365–375, 78, 83–95`; `SPEC.md:76–78`  
Mechanizm: `home-link` i `match-data-link` robią `window.location.href` bez odczytu formularza i bez ostrzeżenia (Home dodatkowo woła `saveState()` zapisując stary stan); `rejectConfirmation` oraz X / klik w tło wołają `updateEntryUI()` → `populateForm(board)`, co nadpisuje formularz danymi ze stanu (komentarz w `:343` o „form state already in memory” jest nieprawdziwy).

**B16 — Błędny komunikat i podwójny zapis w `acceptConfirmation`**  
`js/deals-entry.js:327–337`  
Mechanizm: na ostatnim rozdaniu (`currentBoard === maxBoard`, `:330` nie zwiększa) komunikat brzmi „Zapisano. Przejdź do następnego rozdania.” (`:336`, na sztywno po polsku); `readEntryFormToState` i `:331` wywołują `saveState()` dwukrotnie.

### 3.3 Import, QR, skaner i utrata danych (B17–B24)

**B17 — KRYTYCZNE: kod `join` w oknie „Importuj wyniki” kasuje mecz** ✅ **NAPRAWIONE**  
`js/app.js:204–220, 297–307, 314–334`; `js/match-details.js:415–420` (numery linii sprzed naprawy)  
Mechanizm: `openScan(mode)` nie zapisuje `mode`; `applyScanInput` kieruje wyłącznie po `payload.kind` → `join` zawsze woła `applyJoinPayload` (`:301`), który czyści `boards` i `players`. Wpływ przed naprawą [VM]: po `openScan('import')` i podaniu `{"kind":"join", ...}` → **0 wywołań `confirm`**, `matchId` zmienione na nowe, `role: 't2'`, `boards` w pamięci i w `localStorage` → **0 kluczy** (wszystkie wyniki skasowane). `onJoinApplied` tylko przerysowuje ekran i zamyka skaner po 800 ms.  
**Naprawa:** `scanMode` zapisywany w `openScan(mode)` i sprawdzany w `applyScanInput()` — `join` poza trybem `join` jest odrzucany z komunikatem `t('scan.wrongMode')` (PL/EN) bez zmiany `state` i bez `saveState()`; w trybie `join` dołączanie działa jak wcześniej (zweryfikowano [VM]).

**B18 — `tableId`/`matchId` w imporcie wyników**  
`js/match-details.js:425, 427, 445`; `js/app.js:308`  
Mechanizm: `:427` każde `tableId !== 't2'` (np. `'t3'`) zamienia w `'t1'` → [VM] nadpisało `board1.t1.level = '1'` i pokazało „Pomyślnie zaimportowano wyniki ze Stołu 1.” (`:445`). Brak ochrony przed importem własnego stołu (`activeEntryRole()`). Obce `matchId` → tylko `confirm` po polsku (`:425`); po „Anuluj” goły `return` bez komunikatu (w [VM] `#scan-status` zachował stary tekst), a `applyScanInput` (`app.js:308`) i tak woła `stopScan()`. Po „OK” obce wyniki doklejają się do bieżącego meczu.

**B19 — Walidacja `results`, częściowa mutacja pamięci**  
`js/match-details.js:428–440, 442`; `js/app.js:309–310`  
Mechanizm: `:429–430` sprawdza tylko `Number.isFinite(b)` → [VM] dodało klucze `999` i `2.5` do `boards`; brak walidacji `level/strain/decl/dbl/result` (przechodzi `'abc'`). Element z `contract: null` rzuca `TypeError` w `:433` **po** nadpisaniu wcześniejszych rozdań w pamięci i **przed** `saveState()` (`:442`) → [VM]: `board2.t2.level = '2'` w pamięci, a `localStorage board2 = null`; `applyScanInput` pokazuje „Błąd: …”, zostawiając rozjazd stanu i zapisu.

**B20 — Brak porównania `updatedAt` przy imporcie**  
`js/match-details.js:432–440`; `SPEC.md:211` (podgląd/konflikty niezaimplementowane)  
Mechanizm: bezwarunkowe nadpisanie `boards[b][tableId]`; brak `updatedAt` w payloadzie dostaje bieżący czas (`:438`), co fałszuje świeżość. Wpływ [VM]: starszy rekord `2020-01-01T00:00:00Z` (poziom 7) nadpisał nowszy lokalny z `2026-12-29` (poziom 3).

**B21 — `applyJoinPayload` kasuje dane bez ostrzeżenia i ma luźną walidację**  
`js/app.js:314–334`; `js/home.js:66–84, 166–169`; `SPEC.md` §6.1 („Never delete user data without an explicit user action”)  
Mechanizm: `home.js:166–169` otwiera `openScan('join')` bezpośrednio, omijając `confirmNewGame`; `applyJoinPayload` czyści `boards` (`:329`) i `players` (`:330`) bez potwierdzenia. `:321` `if (!state.createdAt)` pozostawia **datę poprzedniego meczu** (payload `join` z `js/new-match.js:90–96` nie niesie `createdAt`); `:328` `vpScale = Number(m.vpScale) || 20` nie ogranicza do 20/30 (akceptuje np. `-5`, `12.5`); `onJoinApplied` w `js/home.js:172–174` używa `setTimeout` 800 ms → przejście na `deals-entry.html` nawet po zamknięciu okna w międzyczasie.

**B22 — Pojemność QR i mylący komunikat błędu eksportu**  
`js/match-details.js:204–237`  
Mechanizm: `:207` pakuje pełny obiekt `entry` (z `updatedAt` i `deviceId`). Pomiar [VM] na `js/qrcode.min.js` (poziom M, realne 13-znakowe ID `m-a1b2c3-d4e5`, `d-f6g7h8-i9j0`): n=14 → 2169 B (mieści się), n=15 → 2320 B (mieści się, limit 40-M w trybie Byte = 2331 B), **n=16 → 2470 B → nie mieści się**. Pętla `:227–229` kończy się `qr = null` → `:230` `throw new Error('QR size')` → catch (`:234–237`) wstawia `match.qrError` do podglądu i **`t('match.scannerUnavailable')`** do `#md-import-status` (komunikat o skanerze przy błędzie **eksportu**). Fallback to tylko `textarea` (`:220, 238`) — ręczne kopiowanie.

**B23 — Cicha strefa QR zredukowana do 1 modułu**  
`js/match-details.js:231`, `js/new-match.js:117`  
Mechanizm: `qr.createSvgTag({ scalable: true, margin: 2 })`. Przy `cellSize = 2` jednostki `margin: 2` daje `viewBox="0 0 86 86"` i pierwszy moduł w `M2,2` = **1 moduł marginesu** zamiast zalecanych 4 (`margin: 8` → `viewBox 0 0 98 98`, `M8,8` — zmierzone). Biały `<rect>` styka się z kremowym tłem → gorsza detekcja aparatem.

**B24 — Skaner UX i `decodePayload`**  
`js/app.js:194–201, 250–276, 303`; `index.html:275–279`; `js/match-details.js` (brak na Home)  
Mechanizm: `tickScan` (`:273–276`) woła `stopScan()` **przed** `applyScanInput()` → błędny QR wyłącza kamerę i wymaga ręcznego ponownego uruchomienia. `decodePayload` (`:198–200`) używa chciwego `/\{[\s\S]*\}/` (pierwszy `{` do ostatniego `}` we wklejonym tekście → błędy `JSON.parse`) i przepuszcza tablice (`typeof [] === 'object'`). Na Home brak `applyResultsPayload` (`match-details.js` nie jest ładowane w `index.html:275–279`) → zeskanowanie kodu `results` w oknie „Dołącz” daje `app.js:303` „Import wyników niedostępny na tym ekranie.” zamiast podpowiedzi, że to kod wyników.

### 3.4 Stan, kreator, Milton, synchronizacja i i18n (B25–B38)

**B25 — `TypeError` i awaria ekranu „Dane meczu” przy `boards[b]` bez `t1`/`t2`** ✅ **NAPRAWIONE**  
`scoring.js:144`; `js/app.js:80–85`; `js/match-details.js:258–260, 383–384` (numery linii sprzed naprawy)  
Mechanizm: `contractToScore` robi `if (!c.level)` bez sprawdzenia `!c`. `mergeDeep` dla klucza rozdania nieobecnego w `defaultState` (`base[k]` undefined → `:84` `out[k] = over[k]`) nie uzupełnia brakującego `t1` ani `t2`; `loadState` tego nie normalizuje. Wpływ przed naprawą [VM] dla `boards: {1: {t2: {...}}}`: zarówno `renderOverview()`, jak i `renderBoardStatusTable()` rzucają `TypeError: Cannot read properties of undefined (reading 'level')` → `initMatchDetails` (`:68–70`) przerywa się wyjątkiem przy otwarciu strony.  
**Naprawa:** `if (!c || !c.level) return null;` w `contractToScore` + `normalizeBoards()` w `loadState()` (uzupełnia brakujące `t1`/`t2` pustym kontraktem, zachowując istniejące pola); nowy test w `tests/scoring.test.js` (33/33 PASS) i diagnostyka [VM] renderów bez wyjątku.

**B26 — Wspólne `matchId`/`createdAt` Milton/Duplicate, przełączanie trybu i brak wznowienia Duplicate z Home**  
`js/app.js:155–166`; `js/milton.js:18–24`; `js/home.js:9–12, 40–43, 131–137`  
Mechanizm: `startNewMiltonSession` zachowuje `matchId` i `createdAt` Duplicate (`:161–162` tylko gdy puste) oraz **zachowuje `duplicate.boards`** (resetuje tylko `milton.boards` w `:163`). Już samo otwarcie `milton.html` ustawia `mode='milton'`, `lastActiveMode='milton'` i zapisuje stan. Home przełącza kartę „Kontynuuj” na Milton z datą meczu Duplicate, a powrót do zapisanego meczu Duplicate wymaga „Nowy mecz Duplicate” → kreator (`startNewMatch` kasuje `duplicate.boards`).

**B27 — `saveState` bez `try/catch`**  
`js/app.js:74`, `:66–70`; `js/milton.js:375–380`  
Mechanizm: `localStorage.setItem` bez ochrony — `QuotaExceededError`/`SecurityError` przerywa handler po zmianie `state` w pamięci. W `milton.js:375` `saveState()` idzie przed `form.reset()` (`:376`), `renderMilton()` (`:380`) i statusem (`:378`) → UI zostaje nieaktualne, a wpis znika po reloadzie. Uszkodzony JSON w `loadState` (`:66–70`) po cichu wraca do domyślnego, a kolejny zapis nadpisuje go bez kopii.

**B28 — `matchId: null` → „duch-mecz” na ekranie wpisu**  
`js/app.js:55–56`; `js/deals-entry.js:17–28`  
Mechanizm: `loadState` przy braku `matchId` generuje nowe `uid('m')` (przy `createdAt = null`), więc `state.matchId` jest zawsze truthy po loadzie i warunek `no-match` w `deals-entry.js:17` nigdy nie zadziała dla świeżego stanu bez meczu. Wpływ [VM]: dwa loady dały różne ID, a wejście na `deals-entry.html` z zapisem `matchId: null` nadaje `createdAt`, zapisuje stan i pokazuje ekran `deals-entry` zamiast „brak meczu”.

**B29 — Kreator kasuje mecz już na „Dalej” i resetuje język do PL**  
`js/new-match.js:25–32, 34–41, 68–87`; `js/app.js:139–153, 15`; `js/home.js:131–137`  
Mechanizm: `#new-next` woła `applyNewMatchConfig()` przed `setStep(2)` → `startNewMatch` robi `state = defaultState()` (kasuje `duplicate.boards` **i** `milton.boards`) i `saveState()`. „Wstecz” ani Home nie cofają kasowania; wejście bezpośrednim URL omija `confirmNewGame`. `#new-submit` woła `applyNewMatchConfig` ponownie (nowy `createdAt`, powtórny reset). `defaultState()` (`app.js:15`) ustawia `ui.lang = 'pl'` → [VM]: `en` → `pl` po `startNewMatch`. Ostrzeżenie na Home pojawia się przed formularzem, a faktyczne kasowanie bez pytania następuje później.

**B30 — Milton: i18n komunikatów walidacji i fokus**  
`js/milton.js:348–362, 58`  
Mechanizm: 6 komunikatów błędów na sztywno po angielsku (np. `'Enter a whole number of NS points from 0 to 40.'`) także w polskim UI; `fail` (`:348–353`) zawsze robi `hcpInput.focus()` nawet przy błędzie rozgrywającego/kontraktu; `:58` inline `${getLang() === 'en' ? 'declarer' : 'rozgr.'}` zamiast `t()`.

**B31 — Milton: zduplikowany rozdający i polskie `obie` w EN**  
`milton.html` (thead ok. 158–169); `js/milton.js:126–127`; `scoring.js:8`  
Mechanizm: kolumna „Zał.” wypisuje badge partii **i** `<span class="dealer-chip">${meta.dealer}</span>` (`:126`), a kolumna „Rozd.” wypisuje `${meta.dealer}` **ponownie** (`:127`). `VUL_LABELS` (`both: 'obie'`) użyte w `:126` bez `t()` → w EN widać „obie”.

**B32 — Milton: `PASS` w tabeli zostawia resztę kontraktu, HCP bez walidacji i `updatedAt`**  
`js/milton.js:46–65, 101–105, 128, 312–330, 369–372`  
Mechanizm: `change` selecta (`:321–330`) ustawia tylko `entry[t.dataset.field] = t.value` — przy przełączeniu na `PASS` `strain/dbl/decl/result` zostają w `entry`, a `miltonContractInputs` nadal pokazuje je jako `selected` (wynik IMP pozostaje 0, bo `contractToScore` dla PASS zwraca 0). Input HCP (`:128, 312–319`) zapisuje `entry.hcp = t.value` przy `input` bez walidacji zakresu/całkowitości z formularza (`:354`) i bez `updatedAt`/`deviceId` (w przeciwieństwie do `:326–327`), a `hasMiltonBoardData` (`:101–105`) bierze pod uwagę samo `hcp`/`updatedAt`.

**B33 — Milton: błędny postęp na karcie Home i mylący mianownik licznika**  
`js/home.js:35–36`; `js/app.js:30`; `js/milton.js:161–162`; `milton.html:68`  
Mechanizm: Home dla Miltona bierze `state.milton.boardsCount` (8 z `defaultState`, nigdzie nie zmieniane) i `state.ui.currentBoard` (zawsze 1 — `milton.js` nie aktualizuje) → „Kontynuuj” pokazuje „rozdanie 1/8” nawet po 20 rozdaniach. W samym Miltonie licznik `milton-played-count` zlicza tylko wiersze z `nsImp !== null` (komplet HCP + wynik), a mianownik `milton-total-count` to wszystkie wiersze z dowolnym niepustym polem (`hasMiltonBoardData:101–105`) — mogą się rozjeżdżać bez wyjaśnienia.

**B34 — Hardcoded PL w skanerze mimo istniejących kluczy `scan.*`**  
`js/app.js:209–214, 230, 234, 242, 274, 280, 303`; `js/i18n.js:441–453`  
Mechanizm: klucze EN istnieją (`scan.startingCamera`, `scan.pointCamera`, `scan.cameraError`, `scan.readQr`, `scan.noScanner` itd.), ale kod nadpisuje `data-i18n` polskimi literałami przy każdym `openScan` (tytuł, opis, przycisk „Zaimportuj”/„Dołącz”, statusy kamery, błąd niedostępności importu na Home).

**B35 — Pozostałe hardcoded PL i problemy i18n**  
`js/deals-entry.js:50, 336`; `js/match-details.js:425`; `js/i18n.js:509–512`; `new-match.html:67, 71`; `scoring.js:194`  
Mechanizm: `deals-entry.js:50` `vulLabel` ma `both: 'obie'` w EN UI; `:336` toast po polsku; `match-details.js:425` `confirm(...)` po polsku (powiązane z B18); `data-i18n-value` w `i18n.js:509–512` nadpisuje `node.value = t(key)` — użyte na polach tekstowych `#new-team-a`/`#new-team-b` (`new-match.html:67, 71`), więc każde `applyTranslations` kasuje wpisaną nazwę drużyny (obecnie na `new-match.html` nie ma przycisku języka, ale to ryzyko projektowe). `scoring.js:194` komentarz mówi o „1300/1950”, podczas gdy `MILTON_TABLE` dla 37–40 ma `1400/2100` (tabeli nie zmieniać — nieaktualny tylko komentarz).

**B36 — `alt` obrazka nie jest tłumaczone**  
`index.html:129`; `js/i18n.js:505–508`  
Mechanizm: `<img ... alt="Schemat meczu na dwóch stołach" loading="lazy" data-i18n-aria-label="home.guideAlt">` — `applyTranslations` obsługuje `data-i18n-aria-label`, ale nie `data-i18n-alt`; w EN `alt` zostaje po polsku (a `home.guideAlt` EN = `'Diagram of a two-table match'`, `i18n.js:264` trafia do `aria-label` zamiast `alt`).

**B37 — Brak synchronizacji kart; pełny zapis `state` nadpisuje wyniki z innej karty**  
`js/app.js:74, 76`; `js/match-details.js:290–295`; `js/i18n.js:477–482` (brak `addEventListener('storage', ...)` w całej aplikacji)  
Mechanizm: `state` wczytywany raz i zapisywany w całości przy każdej zmianie. Scenariusz: karta A otwarta wcześniej na `match-details.html` ma starą kopię `boards`; karta B zapisuje wyniki na `deals-entry.html`; wpisanie litery w imię zawodnika w karcie A (`match-details.js:290–295` woła `saveState()` przy każdym `input`) nadpisuje `localStorage` całym starym `state` i **kasuje świeże wyniki z karty B**.

**B38 — Dynamiczne elementy z `data-i18n` nadpisywane przy zmianie języka / brak re-renderu**  
`match-details.html:97, 107, 112`; `milton.html:76`; `js/match-details.js:247–248`; `js/milton.js:164`; `js/i18n.js:477–492`; `index.html:53`  
Mechanizm: `md-score-name-a`/`md-score-name-b` (`match-details.html:97, 107`) mają `data-i18n="common.teamA"`/`common.teamB`, więc `applyTranslations` przywraca „Drużyna A”/„Team A” nadpisując nazwy ustawione przez `renderOverview` (`match-details.js:247–248`) i nie wywołuje re-renderu. Podobnie `milton.html:76` `#milton-diff-line` ma `data-i18n="milton.balanceZero"`, które przy `setLang` nadpisuje dynamiczny tekst z `milton.js:164`. Przycisk zmiany języka `btn-language` istnieje tylko na `index.html:53`; `initI18n` przed `initMatchDetails` (`match-details.js:4–5`) maskuje problem przy starcie, ale nie przy `setLang` po renderze.

### 3.5 PWA, offline i instalowalność (B39–B41)

**B39 — Offline: brak `duplicate_guide.png` w cache i fallback do `index.html` dla każdego zasobu**  
`service-worker.js:2–22, 36–45`; `index.html:129`  
Mechanizm: `duplicate_guide.png` (2,0 MB na dysku, `loading="lazy"`) nie jest w `ASSETS`. Handler `fetch` robi network-first `fetch(e.request, {cache:'no-cache'})`, a w `.catch` (`:44`) zwraca `caches.match(e.request) || caches.match('./index.html')` — dla niezcache'owanego obrazka offline zwraca **dokument HTML jako PNG** (uszkodzony obraz), a dla brakującego JS/CSS również HTML. `loading="lazy"` sprawia, że obrazek może w ogóle nie trafić do runtime cache przed przejściem offline.

**B40 — SW kasuje cudze cache i miesza wersje**  
`service-worker.js:1, 25, 29, 31–33, 36–45`; wszystkie 5 plików HTML (inline `<script>` z `.catch(() => {})`)  
Mechanizm: `:33` `keys.filter(k => k !== CACHE)` kasuje **wszystkie** cache w originie bez filtra prefiksu `bridge-counter` (na `*.github.io` origin jest współdzielony). `skipWaiting()` (`:25`) i `clients.claim()` (`:33`) przejmują aktywne karty w trakcie meczu. `fetch` zapisuje każdy pobrany GET do `CACHE` (`:38–42`) bez filtra originu/`resp.type`, co przy przejściowych błędach może podmieniać zasoby aktywnej wersji r20. Nieaktualne komentarze „cache r18” w `:29, 31` przy `CACHE = 'bridge-counter-v2-r20'`; błędy rejestracji SW połykane są przez pusty `.catch(() => {})`.

**B41 — PWA nie jest instalowalna na Android Chrome (potwierdzone zgłoszenie #14)**  
`manifest.json:9–12`; `icon.svg`; `BACKLOG.md:17`; `index.html:8–9`  
Mechanizm: `manifest.json` ma tylko `icon.svg` (`sizes: "any"`, `purpose: "any maskable"`), brak PNG 192×192 i 512×512 oraz osobnego wpisu `maskable`. `icon.svg` rysuje tło `128×128` `rx="28"` i głowę pierniczka w `cy=29, r=17` (sięga `y=12`; odległość od środka 64 to 52 jednostki > 51,2 = 40% bezpiecznego okręgu maskable) → przy wycinaniu maskable głowa może być obcinana. `BACKLOG.md:17` otwarcie notuje issue **#14**: *„V2 PWA nie jest rozpoznawany jako instalowalny na Android Chrome („Nie można zainstalować tej aplikacji”)”*. Brak też `apple-touch-icon` w `<head>` (iOS), a `manifest.json:9` ma `"lang": "pl"` przy angielskiej nazwie `:2`. **Test instalacji na fizycznym Androidzie nie był wykonany** — ocena statyczna + otwarte zgłoszenie.

---

## 4. Ryzyka krytyczne przed premierą

1. **Utrata wszystkich wyników bez pytania (B17 ✅ naprawione; pozostają B21, B29):** dołączenie do obcego meczu z Home i „Dalej” w kreatorze nadal kasują zapisane rozdania; to bezpośrednie naruszenie `SPEC.md` §6.1. (Ścieżka kodu `join` w oknie importu jest już zablokowana.)
2. **Stół 2 nie widzi własnych wyników (B3):** drugi telefon po dołączeniu ma pustą tabelę i zerowy podgląd do momentu wymiany kodów QR — podstawowy przepływ dwutelofonowy nie działa.
3. **Fałszywe podsumowanie meczu (B1, B2, B5, B7, B6 ✅ naprawione; pozostaje m.in. B4):** różnica IMP, VP, saldo w tabeli, tekst udostępniania i karta meczu są już poprawne; nadal brak oznaczenia wyniku częściowego.
4. **Awaria ekranu wyników przy niepełnym zapisie (B25 ✅ naprawione; pozostają B19, B20):** uszkodzony wpis nie blokuje już strony, ale import nadal może częściowo zmutować pamięć i cofnąć nowszy wynik starszym kodem QR.
5. **3 czerwone testy automatyczne (B13):** brak działającej bramki regressionsnej przed zmianami.
6. **PWA nienadająca się do instalacji na Androidzie (B41 / #14) i offline zwracający HTML zamiast obrazka (B39):** aplikacja nie spełnia obietnicy PWA offline.
7. **Brak jakichkolwiek testów przeglądarkowych i dwóch fizycznych telefonów:** wszystkie powyższe ryzyka nie mają weryfikacji środowiskowej.

---

## 5. Brakujące funkcje

Na podstawie `SPEC.md` §7.1 (`:211`) oraz `BACKLOG.md` (`:10–19`):

- **Podgląd importu i rozstrzyganie konfliktów** (`SPEC.md` §6.2, §7.1): brak ekranu porównania przed zatwierdzeniem, brak reguły `updatedAt` (B20).
- **Przegląd obu stołów i korygowanie wpisów w Match Data** (`SPEC.md` §6.3, §7.1): edycja istnieje tylko w formularzu wpisu danego stołu, nie w podglądzie obu stołów; brak usuwania/cofania rozdania.
- **Widok kapitana** (`SPEC.md` §7.1, `BACKLOG.md:19`): `role: 'captain'` jest w modelu, ale brak pełnego widoku kapitana.
- **Eksport tekst/CSV** (`BACKLOG.md` #10, `:19`): jest tekst przez Web Share / fallback (`match-details.js:138–162`), po naprawie B6/B7 zawiera nazwy drużyn, poprawną datę i kontrakty, ale nadal bez nazw zawodników i pełnych wyników; **brak CSV**.
- **Undo / edycja i cofanie wyników** (`BACKLOG.md` #5, `:10`): brak cofnięcia rozdania w Duplicate i Miltonie.
- **Kompaktowe potwierdzenie i przejście do następnego rozdania** (`BACKLOG.md` #11, `:13`), **redesign workflow** (Score Entry vs Match Data, widok kapitana — #12, `:14`), **ekran rozgrywki zgodny z mockupem** (#13, `:15`).
- **Tryb ciemny** (`BACKLOG.md` #7, `:12`).
- **Instalowalność PWA na Android Chrome** (`BACKLOG.md` #14, `:17`; B41).
- **Reset danych** (`BACKLOG.md:19` „Pozostałe z v1”).
- **Zamknięcie migracji/modularizacji** (`BACKLOG.md` #8, `:13` — zadanie administracyjne; kod jest już modularny); dokumentacja `docs/architecture.md` może być nieaktualna względem kodu (do weryfikacji przy okazji #8).

**Poza zakresem 1.0** (`SPEC.md` §8): backend, konta użytkowników, synchronizacja w czasie rzeczywistym, turnieje Howell/Mitchell, obsługa >2 stołów — **nie** traktować jako brakujących funkcji blokujących premierę.

---

## 6. Rekomendowana kolejność napraw (Etapy 0–5)

### Etap 0 — Zabezpieczenie danych i blokery krytyczne (przed czymkolwiek innym)
- ✅ **B17** (zrobione): zapamiętano `mode` skanera i blokowane jest `join` w trybie importu. **B21** (pozostaje): dodać `confirmNewGame` przed czyszczeniem `boards`/`players`; poprawić `createdAt`, `vpScale` i 800 ms `setTimeout`.
- ✅ **B25** (zrobione): `if (!c)` w `contractToScore`, normalizacja `boards[b].t1/t2` w `loadState`/`ensureBoardEntry`.
- **B19:** pełna walidacja `results` i `contract` **przed** jakąkolwiek mutacją `state` (transakcyjność).
- **B18, B20:** ścisła walidacja `tableId` (`t1`/`t2`, odmowa własnego stołu), `matchId`, komunikat anulowania oraz porównanie `updatedAt`.
- **B27:** `try/catch` w `saveState` i komunikat dla użytkownika; kopia zapasowa przy uszkodzonym JSON.
- **B12, B14, B15:** walidacja kompletności kontraktu przed zapisem, spójny zapis formularza przy wyjściu i „Odrzuć”, usunięcie cichego zapisu w `prev`/`next`.
- **Kryterium:** żadna ścieżka nie kasuje ani nie nadpisuje wyników bez wyraźnej akcji i potwierdzenia.

### Etap 1 — Poprawność wyników i widok Stołu 2
- ✅ **B1, B2** (zrobione): `diff = impA`, `vpFromImpDiff(impA, playedCount, ...)` w `renderOverview`; ujednolicono liczenie podsumowania z `buildShareText`.
- **B3:** pokazywać własne wyniki `t2` przy braku `t1`, rozdzielić wynik lokalny i importowany, liczyć `playedCount` z parzystych i nieparzystych wpisów zgodnie z `SPEC.md`.
- ✅ **B5** (zrobione): saldo IMP w tabeli zgodne z `md-imp-a/b`. **B4** (pozostaje): brak VP/równania przy 0 rozdań; oznaczenie „wynik częściowy”.
- ✅ **B7** (zrobione): data ze `state.createdAt`, poprawna odmiana „rozdania”, symbole kolorów, poprawione VP/diff w tekście udostępniania. ✅ **B6** (zrobione): wypełnienie karty meczu i `#match-name` nazwami drużyn (zamiast sztywnego `data-i18n` i `Mecz m-…`).
- **B9:** poprawić **argumenty** VP (`diff`, `playedCount`); ewentualną zmianę samej tabeli VP skonsultować z wymogiem „Preserve the existing VP calculation method” (`SPEC.md` §5.4).
- **B10, B11:** walidacja `result`/`level` w `contractToScore`, spójna etykieta perspektywy zapisu.
- **Dodać testy jednostkowe** na zestaw kontrolny (4/8 → A −5 / B +5, różnica 5 dla B, VP 8.0 / 12.0, wiersz Razem IMP −5 / +5) i na przypadek T2 bez `t1`.

### Etap 2 — Bramka testów
- **B13:** dodać `js/i18n.js` do kontekstów 3 testów (lub jawnie ustawiać `state.ui.lang` i ładować `t`/`initI18n`), poprawić sprzeczne asercje językowe (`:74`, `:271`) oraz asercje utrwalające błędny format (`:63–71`) zgodnie z docelowym formatem po B8; zaktualizować oczekiwania B1/B2/B5.
- **Kryterium:** `node --check` + wszystkie 4 pliki testów zielone.

### Etap 3 — QR, skaner i tłumaczenia
- **B22:** kompaktowy format rekordu QR (np. bez `deviceId`/`updatedAt` albo skrócone klucze, z wsteczną kompatybilnością importu pełnego `entry`), albo poziom korekcji L i jasny komunikat o przekroczeniu rozmiaru (nie `scannerUnavailable`).
- **B23:** `margin: 8` (4 moduły cichej strefy).
- **B24:** naprawa `decodePayload`, ponawianie skanu po błędzie, podpowiedź dla kodu `results` na Home.
- **B34, B35, B30, B36:** przenieść stringi do `i18n.js`, dodać `data-i18n-alt`, naprawić `data-i18n-value` na polach tekstowych i fokus w Miltonie.
- **B8:** jednolity format tabeli, zatwierdzony testem z Etapu 2.

### Etap 4 — Stan, kreator, Milton, synchronizacja kart, PWA
- **B26, B28, B33:** spójność sesji Milton/Duplicate, możliwość wznowienia zapisanego meczu Duplicate z Home, brak „duch-meczu”, poprawne liczniki postępu.
- **B29:** zapis nowego meczu dopiero na „Rozpocznij mecz”, zachowanie `ui.lang`, ostrzeżenie we właściwym momencie.
- **B31, B32:** pojedynczy rozdający w tabeli Miltona, tłumaczenie `both`, czyszczenie pól przy `PASS`, walidacja i `updatedAt` dla HCP.
- **B16, B38:** komunikat na ostatnim rozdaniu, pojedynczy zapis, re-render po `setLang` / usunięcie `data-i18n` z pól dynamicznych.
- **B37:** listener `storage` lub odświeżanie `state` przed zapisem pól niezależnych.
- **B39, B40:** dodać `duplicate_guide.png` do `ASSETS` (lub skompresować) i ograniczyć fallback SW tylko do żądań nawigacyjnych; kasować wyłącznie cache z prefiksem `bridge-counter`; aktualizacja komentarzy wersji.
- **B41:** ikony PNG 192×192 i 512×512, osobny wpis `maskable` z bezpieczną strefą, `apple-touch-icon`; weryfikacja issue #14 na Androidzie.

### Etap 5 — Weryfikacja przed premierą 1.0
- Uzupełnić `.opencode/local-environment.md` o rzeczywiste możliwości testowania.
- Uruchomić testy jednostkowe i smoke testy w przeglądarce (PL i EN).
- **Pełny przebieg scenariuszy A1–A9 i N1–N6 na dwóch fizycznych telefonach** (Chrome Android), w tym tryb offline, restart przeglądarki/telefonu i instalacja PWA.
- Dopiero po pozytywnym przejściu wszystkich scenariuszy podjąć decyzję o wydaniu 1.0.

---

## 7. Ocena gotowości do wydania 1.0

**Werdykt: NIE GOTOWE do wydania 1.0.**

**Dlaczego:**
- Istnieje realna utrata danych bez potwierdzenia (B21, B29; B17 już naprawione) oraz rozjazd pamięci z zapisem przy imporcie (B19, B20; awaria ekranu B25 już naprawiona).
- Podstawowy przepływ na dwóch telefonach nie daje Stołowi 2 widoku własnych wyników (B3); podsumowanie IMP/VP/różnicy, tabela, tekst udostępniania i karta meczu zostały naprawione (B1, B2, B5, B7, B6), ale nadal brak m.in. oznaczenia wyniku częściowego (B4).
- PWA nie jest instalowalna na Android Chrome (B41 / #14) i ma uszkodzony fallback offline (B39).
- 3 z 4 testów automatycznych są czerwone (B13), a **żaden** test przeglądarkowy, kamerowy, PWA ani na dwóch fizycznych telefonach nie został wykonany (brak `.opencode/local-environment.md` i urządzeń).

**Mocna baza:** silnik punktacji (`scoreContract`, skala WBF IMP, tabela Miltona, reguły `SPEC.md` §5.3/§5.4) jest poprawny i przetestowany (33/33 po dodaniu testu na brak wpisu w B25). Po naprawie pozostałej warstwy stanu, prezentacji, importu, kreatora i PWA oraz wykonaniu poniższych scenariuszy na T1/T2 aplikacja może zostać dopuszczona do 1.0.

### Scenariusze testów na dwóch telefonach (T1, T2)

**Ustawienia wspólne:** wyczyścić `localStorage` i dane aplikacji na obu telefonach; przeglądarka Chrome Android; język **PL** (kluczowe kroki powtórzyć w **EN**); zestaw kontrolny z nagłówka raportu (A „Pierniki”, B „Gwiazdka”, 8 rozdań, 20 VP). Każdy scenariusz ma dwie kolumny: **oczekiwane po naprawach (kryterium 1.0)** oraz **objaw (stan z audytu / to, co pozostało do reprodukcji)**.

#### A1 — Utworzenie meczu i dołączenie T2 przez QR
- **Kroki:** T1: Home → „Nowy mecz Duplicate” → A „Pierniki”, B „Gwiazdka”, 8 rozdań, 20 VP → krok 2 z kodem QR dołączenia. T2: Home → „Dołącz do meczu” → zeskanuj QR T1.
- **Po naprawach:** oba telefony mają ten sam `matchId`, `boardsCount = 8`, `vpScale = 20`; T1 `role='t1'` (NS=A), T2 `role='t2'` (NS=B); `boards` puste; żadna akcja w kreatorze nie kasuje wcześniejszego meczu bez potwierdzenia.
- **Obecny objaw:** B29 — „Dalej” w kreatorze kasuje `duplicate.boards` i resetuje `ui.lang` do `'pl'`; „Wstecz” nie cofa kasowania.

#### A2 — Niezależne wpisanie 4 rozdań na T1 i 4 na T2
- **Kroki:** Na T1 wpisać R1–R4 dla `t1`; na T2 wpisać R1–R4 dla `t2` (zgodnie z zestawem kontrolnym), bez wymiany kodów. W R1 sprawdzić podgląd `#entry-score`, w R4 użyć etykiety PASS.
- **Po naprawach:** wpisy trafiają odpowiednio do `boards[b].t1` i `boards[b].t2`; T2 widzi własne wyniki i pośrednie saldo jeszcze przed importem; podgląd `#entry-score` i dialog mają spójną etykietę perspektywy.
- **Obecny objaw:** B3 — T2 pokazuje same `—` w tabeli, `playedCount = 0`, IMP 0/0; B11 — rozbieżność znaku dla rozgrywającego E/W; B14 — `prev`/`next` zapisuje bez potwierdzenia.

#### A3 — Wymiana wyników T1 → T2 i T2 → T1 przez QR
- **Kroki:** Na T1 „Udostępnij swój QR” → T2 „Importuj wyniki” → skan; następnie na T2 „Udostępnij swój QR” → T1 „Importuj wyniki” → skan. Sprawdzić podsumowanie IMP, różnicę, VP i tabelę na obu telefonach.
- **Po naprawach:** oba telefony mają komplet `t1` i `t2` dla R1–R4; `md-imp-a = '-5'`, `md-imp-b = '+5'`, „Różnica: 5 IMP dla Gwiazdka”, `md-vp-a = '8.0'`, `md-vp-b = '12.0'`, wiersz „Razem IMP” = `−5 / +5`, liczba ukończonych 4/8.
- **Obecny objaw:** ✅ B1/B2/B5/B7 naprawione — [VM] daje „Różnica: 5 IMP dla Gwiazdka”, VP `8.0 / 12.0`, „Razem IMP” `-5 / +5`, tekst udostępniania z poprawną datą i kontraktami; błędy te nie są już do odtworzenia.

#### A4 — Ekran wpisu: PASS, orientacja NS/EW, korekta, numer rozdania
- **Kroki:** Na T1 sprawdzić `3NT E =` (podgląd, dialog, tabela); ustawić PASS na R4; przejść `next`/`prev` i sprawdzić `#entry-board-num` (1/8…8/8); przejść do „Dane meczu” i wrócić do wpisu.
- **Po naprawach:** podgląd, dialog i tabela używają jednoznacznej, spójnej perspektywy; PASS zapisuje `level: 'PASS'` i jest widoczny w tabeli oraz eksporcie; numer rozdania i pozycja `ui.currentBoard` są zachowane; wyjście bez potwierdzenia nie gubi ani nie zapisuje zmian po cichu.
- **Obecny objaw:** B11 (`−400` / `+400` / `−400`), B12 (pusty formularz = „PASS” bez walidacji, sam poziom `3` zapisywalny), B14/B15 (cichy zapis w `next`/`prev`, utrata przy wyjściu i „Odrzuć”). `#entry-board-num` działa poprawnie (`deals-entry.js:70–71`) — **nie zgłaszać jako błąd**.

#### A5 — Zawodnicy, udostępnianie i podsumowanie
- **Kroki:** Wpisać nazwiska zawodników na T1 i T2; użyć „Udostępnij wyniki” (Web Share, a przy braku — fallback); sprawdzić datę, nazwy drużyn, kontrakty i podsumowanie; sprawdzić kartę „Dane meczu”.
- **Po naprawach:** data z `state.createdAt`, nazwy drużyn w nagłówku, czytelne kontrakty z symbolami kolorów, poprawne diff/VP, nazwiska w tekście, brak „wyniku częściowego” po 4/8 bez oznaczenia.
- **Obecny objaw:** ✅ B6 naprawione (karta meczu z nazwami drużyn i datą, `#match-name` z nazwami drużyn); ✅ B7 naprawione (`Data:` ze `state.createdAt`, `PASS`, `♥`, poprawny diff/VP i `.toFixed(1)`).

#### A6 — Dokończenie meczu 8/8 i spójność VP
- **Kroki:** Wpisać i wymienić pozostałe R5–R8; sprawdzić 8/8, saldo IMP/VP (VP_A + VP_B = 20) i wygenerować QR pełnego meczu.
- **Po naprawach:** liczba ukończonych = 8 = `boardsCount`, VP z tabeli 20 z poprawnym `diff`, sumy IMP zgodne z tabelą, QR mieści się i ma 4 moduły cichej strefy.
- **Obecny objaw:** ✅ B1/B2/B5 naprawione (podsumowanie i tabela są poprawne); pozostaje B23 — cicha strefa 1 moduł (oraz B4 przy braku oznaczenia wyniku częściowego). QR dla 8 rozdań mieści się (~1272 B [VM]).

#### A7 — Pełny mecz 16-rozdaniowy i limit QR
- **Kroki:** Ustawić `boardsCount = 16`, wpisać i wymienić 16 pełnych rozdań, kliknąć „Udostępnij swój QR”.
- **Po naprawach:** QR powstaje dla 16 rozdań (kompaktowy format lub poziom L) albo pojawia się jednoznaczny komunikat o rozmiarze z działającym fallbackiem tekstowym — **nigdy** komunikat o skanerze; poprawna cicha strefa.
- **Obecny objaw:** B22 — przy 16 rekordach (~2470 B > 2331 B dla 40-M) QR nie powstaje, w podglądzie `match.qrError`, a w `#md-import-status` mylący komunikat `match.scannerUnavailable`; fallback to `textarea`.

#### A8 — Trwałość stanu: reload, zamknięcie przeglądarki, restart telefonu
- **Kroki:** Po A6 zamknąć i ponownie otworzyć przeglądarkę, a następnie zrestartować telefon; wejść przez Home → „Kontynuuj” na T1 i T2; sprawdzić wyniki i `ui.currentBoard`.
- **Po naprawach:** wszystkie wyniki, nazwy, `matchId`, rola i pozycja rozdania przetrwują; Home wskazuje właściwy tryb i właściwy mecz; SW świadczy poprawnie wersję r20.
- **Obecny objaw:** B14/B15 mogą nadpisać lub zgubić ostatnie zmiany przy nawigacji; B26/B33 — Home dla Miltona pokazuje „rozdanie 1/8”; B39/B40 — ryzyko błędnego cache SW. **Restart telefonu i realne zachowanie SW nie były testowane.**

#### A9 — Korekta wpisu i ponowny import (zestaw kontrolny, wariant)
- **Kroki:** Na T2 poprawić R2 z `4H N =` na `4H N +1` (4♥ +1 przy NS vul = 650 → różnica R2 = −30 → −1 IMP dla A); ponownie udostępnić QR z T2 i zaimportować na T1.
- **Po naprawach:** saldo **A = −6 IMP, B = +6 IMP**, „Różnica: 6 IMP dla Gwiazdka”, VP_A + VP_B = 20, nowszy wpis wygrywa ze starszym QR.
- **Obecny objaw:** B20 — ponowny import bezwarunkowo nadpisuje (brak `updatedAt`); ✅ B1/B5 naprawione — podsumowanie („Różnica: 6 IMP dla Gwiazdka”) i „Razem IMP” (`-6 / +6`) są zgodne z saldem.

#### N1 — Skanowanie w złym trybie i odrzucenie złych danych
- **Kroki:** (a) W oknie „Importuj wyniki” na T1 wkleić/skanować kod `join` z innego meczu; (b) w oknie „Dołącz do meczu” na Home wkleić kod `results`; (c) wkleić śmieciowy JSON i pusty tekst; (d) sprawdzić, czy `PASS` z R4 jest obecny w eksporcie i imporcie.
- **Po naprawach:** (a) kod `join` w trybie importu jest odrzucany z komunikatem i **bez zmiany danych**; (b) komunikat wyjaśnia, że to kod wyników, nie dołączenia; (c) błąd parse’u bez zmiany `boards` i z możliwością ponownego skanu bez restartu kamery; (d) `PASS` (`level: 'PASS'`) jest prawidłowo eksportowany i liczony.
- **Obecny objaw:** ✅ **B17 naprawione** — (a) kod `join` w trybie importu jest odrzucany z komunikatem `scan.wrongMode` i bez zmiany danych [VM]; (b) B24 — polski komunikat „Import wyników niedostępny na tym ekranie.”; (c) B24 — `stopScan` przed `applyScanInput` wyłącza kamerę, chciwy regex uszkadza JSON z kilkoma obiektami; (d) `PASS` działa poprawnie (punkt kontrolny).

#### N2 — Import z obcego `matchId`, obcego stołu i własnego stołu
- **Kroki:** (a) Wkleić kod `results` z innym `matchId`; kliknąć „Anuluj”, a potem powtórzyć i kliknąć „OK”. (b) Wkleić `tableId: 't3'` dla rozdania 1. (c) Wkleić wynik własnego stołu T1 na T1.
- **Po naprawach:** (a) ostrzeżenie z tłumaczonym komunikatem, „Anuluj” i „OK” nie mieszają obcych wyników z bieżącym meczem; (b) nieznany `tableId` odrzucany; (c) import własnego stołu zablokowany lub wymaga jawnego potwierdzenia nadpisania.
- **Obecny objaw:** B18/B35 — `confirm` po polsku; po „Anuluj” brak komunikatu i stary status w `#scan-status`, po „OK” obce wyniki doklejają się do meczu; `t3` → `t1` z komunikatem „Stole 1”; B20 — brak ochrony własnego stołu.

#### N3 — Konflikty `updatedAt`, starszy QR i uszkodzony payload
- **Kroki:** (a) Po A9 wkleić na T1 stary QR sprzed korekty R2; (b) wkleić payload `results` z `contract: null` na drugim elemencie; (c) wkleić `board: 999` i `board: 2.5`.
- **Po naprawach:** (a) starszy wpis nie cofa nowszego (porównanie `updatedAt`), użytkownik dostaje jasny komunikat; (b) cały payload walidowany przed mutacją — brak błędu i brak rozjazdu `state`/`localStorage`; (c) nieprawidłowe numery rozdań odrzucane.
- **Obecny objaw:** B20 — starszy QR cofa korektę; B19 — `TypeError` po częściowym nadpisaniu pamięci (np. `board2.t2.level = '2'` w pamięci, `null` w `localStorage`) oraz klucze `999`, `2.5` w `boards`.

#### N4 — Walidacja formularza i przypadkowe wyjścia
- **Kroki:** (a) Zostawić pusty poziom i kliknąć „Zapisz” → „Zaakceptuj”; (b) wybrać tylko poziom `3` i zatwierdzić; (c) wpisać wynik i kliknąć Home lub „Dane meczu” bez zapisu; (d) zmienić wpis i kliknąć `next`/`prev`; (e) kliknąć „Odrzuć” / Escape.
- **Po naprawach:** (a)/(b) dialog i zapis blokują niekompletny kontrakt; (c) wyjście ostrzega albo zapisuje jawnie; (d) `prev`/`next` nie zapisuje bez potwierdzenia; (e) „Odrzuć” przywraca stan sprzed edycji bez utraty zatwierdzonych danych.
- **Obecny objaw:** B12 — dialog pokazuje „PASS”, akceptacja zapisuje `level: ''`; sam poziom `3` daje `3— —` i trafia do QR; B15 — zmiany giną przy Home/„Dane meczu” i „Odrzuć”; B14 — cichy zapis w `prev`/`next`.

#### N5 — Współistnienie sesji Milton i meczu Duplicate
- **Kroki:** Rozegrać część meczu Duplicate na T1, a następnie z Home uruchomić nową sesję Miltona (potwierdzić dialog); sprawdzić `localStorage` (`duplicate.boards`), kartę „Kontynuuj”, `matchId`/`createdAt`, liczniki po zarejestrowaniu wielu rozdań Miltona; spróbować wrócić do zapisanego meczu Duplicate bez jego kasowania.
- **Po naprawach:** dane Duplicate i Miltona są wyraźnie rozdzielone, karta „Kontynuuj” wskazuje aktualną sesję z poprawnym postępem, a zapisany mecz Duplicate można wznowić bez uruchamiania kreatora kasującego `boards`.
- **Obecny objaw:** `duplicate.boards` **zostają zachowane** w `localStorage` (`startNewMiltonSession` ich nie kasuje — to działa poprawnie), ale B26 — `matchId`/`createdAt` są wspólne, samowolne przełączenie przy otwarciu `milton.html`, „Kontynuuj” prowadzi tylko do Miltona i powrót do Duplicate wymaga kreatora (B29 kasującego dane); B33 — „rozdanie 1/8” niezależnie od liczby wpisów, rozjazd licznika w Miltonie.

#### N6 — PWA, offline, kamera, limit pamięci i restart
- **Kroki:** (a) Przed pierwszym załadowaniem ilustracji przejść offline i odświeżyć Home; (b) w menu Chrome Android wybrać „Zainstaluj aplikację”; (c) uruchomić skaner bez zgody na kamerę / na `http` / po odrzuceniu zgody i wkleić kod ręcznie; (d) wypełnić `localStorage` albo wywołać błąd `setItem` i zapisać rozdanie; (e) zrestartować telefon w połowie meczu i sprawdzić dane oraz wersję cache SW.
- **Po naprawach:** (a) obrazek lub poprawny placeholder, bez dokumentu HTML w miejscu PNG; (b) instalacja PWA działa (zamknięcie #14); (c) tłumaczony komunikat i działający wklej ręczny; (d) czytelny komunikat o braku miejsca bez utraty spójności UI; (e) dane i SW r20 przetrwają restart.
- **Obecny objaw (część statyczna [VM], testy na telefonie NIEWYKONANE):** B39 — `duplicate_guide.png` nie jest w `ASSETS`, offline zwraca HTML zamiast PNG; B41 / #14 — brak wymaganych ikon PNG i instalacja zgłoszona jako nierozpoznawana; B34 — w EN UI komunikaty kamery są po polsku; B27 — `saveState` rzuca wyjątek i zostawia UI/formularz nieaktualne. **Żaden z kroków N6 nie został wykonany na fizycznym telefonie ani w przeglądarce.**

---

**Podsumowanie wykonanych i niewykonanych checksów:** wykonano `node --check` dla wszystkich plików JS, oficjalne `node tests/scoring.test.js` (PASS 32/32 w chwili audytu; **PASS 33/33 po naprawie B25**) oraz pozostałe 3 testy Node (FAIL, B13), diagnostykę w pamięci **[VM]** i przegląd statyczny kodu i dokumentacji. Po naprawach wykonano dodatkowo `node --check` dla `scoring.js`, `js/app.js`, `js/match-details.js`, `js/i18n.js`, `tests/scoring.test.js` (PASS) oraz diagnostykę **[VM]** dla B25 (`loadState` + render bez `TypeError`), B17 (odrzucenie `join` w import przy braku zapisu stanu), B1/B2/B5/B7 (zestaw kontrolny w PL i EN + odmiana `rozdanie/rozdania/rozdań`). **Niewykonane:** testy przeglądarkowe (także headless), smoke test UI, render CSS na małych ekranach, kamera i skanowanie QR, Web Share, instalacja/aktualizacja PWA na Androidzie, tryb offline w przeglądarce, restarty telefonów oraz testy na dwóch fizycznych telefonach (A1–A9, N1–N6) — brak `.opencode/local-environment.md` i urządzeń zgodnie z `AGENTS.md`.
