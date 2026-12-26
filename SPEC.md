# SPEC — Bridge Counter MVP

## 1. Podsumowanie

Amatorska PWA mobile dla znajomych do liczenia brydża. Darmowa, mało obsługowa, open source.

- **Platforma**: PWA (telefon, „Dodaj do ekranu głównego”), bez App Store / Google Play.
- **Hosting**: statyczny (GitHub Pages, HTTPS), brak własnego serwera.
- **MVP bez backendu**: brak kont i bazy serwerowej; dane lokalnie na urządzeniu. Sync/merge przez QR/kod.
- **Ryzyko utraty danych**: ograniczane przez auto-zapis lokalny + eksport/QR (backup/przekazanie).

Tryby:
- **Duplicate**: 2 stoły, 8 graczy, 4 pary, rozdania 1–16, wpis tylko wyniku; wynik porównawczy IMP/VP.
- **Milton**: 1 stół, 4 graczy, wpis PC + wynik; rozliczenie IMP wg tabeli oczekiwanego zapisu.

> **Status tego dokumentu (redesign workflow Duplicate):** sekcje oznaczone jako „(cel redesignu)” opisują docelowy stan UX dla zmiany „Score Entry + Match Data + Captain overview + score confirmation”. Nie oznaczają one wdrożenia w kodzie. Stan faktyczny implementacji pozostaje opisany w `docs/architecture.md`. Do czasu wdrożenia implementacja może nie spełniać nowych wymagań.

### 1.1 Zasada UX (nadrzędna)

- **Bridge Counter to aplikacja do liczenia brydża mobile-first, zoptymalizowana pod szybki i prosty wpis wyniku podczas gry. Nie jest to przede wszystkim panel zarządzania meczem.**
- **Najważniejsze zadanie użytkownika**: szybkie i dokładne wpisanie wyniku bieżącego rozdania.
- **Dwa główne obszary Duplicate (cel redesignu)**:
  1. **Wpis wyniku (Score Entry)** — prosty, mobilny ekran roboczy do szybkiego wpisywania wyników rozdań.
  2. **Dane meczu (Match Data)** — centralne miejsce zarządzania meczem: wymiana wyników między stołami, przegląd meczu, gracze, edycja danych rozdań.
- Ekran aktywnej gry priorytetyzuje: numer bieżącego rozdania, nawigację poprzednie/następne rozdanie, formularz wpisu kontraktu i rezultatu oraz wyraźne potwierdzenie/feedback po zapisaniu wpisu.
- Informacje drugorzędne i zarządzanie meczem pozostają dostępne, ale nie konkurują wizualnie z wpisem wyniku.

**Ograniczenia (niezmienniki przy zmianach UX/UI):**
- Nie usuwać istniejących funkcji scoringu ani nie zmieniać formuł/obliczeń.
- Zachować przepływy Duplicate i Milton.
- Zachować dane i kompatybilność `localStorage` (`bridge-counter-v2`, migracja z `bridge-counter-v1`).
- Zachować mechanizmy QR dołączania i synchronizacji/merge (reuse, bez niepotrzebnej przebudowy).
- Zachować funkcjonalność cofania/edycji wpisu, jeśli jest już zaimplementowana (np. edycja przez wybór rozdania / nawigację do wpisu).
- Zachować eksport (tekst/CSV/share) i kompatybilność PWA/GitHub Pages/offline.
- Nie dodawać backendu, kont, chmury ani synchronizacji realtime.
- Import nigdy nie może po cichu nadpisać lokalnych wyników własnego stołu; konflikty muszą być jawne.

## 2. Aktorzy i role

- **Kapitan stołu (Stół 1 / Stół 2)** — osoba wpisująca wyniki swojego stołu. Domyślnie pracuje w widoku stołu.
- **Kapitan (widok kapitana)** — widok zbiorczy: status rozdań, pełna tabelka, IMP/VP, eksport/publikacja. Każdy kapitan stołu może przełączyć się w ten widok.
- **Milton** — pojedynczy użytkownik na 1 urządzeniu.

Założenie produktu: obie osoby wpisujące są kapitanami. Przełączenie do widoku kapitana jest dozwolone, ale musi być świadome (ostrzeżenie).

## 3. Wymagania funkcjonalne

### 3.1 Wspólne
- **F-MOB-1**: UI mobile-first, używalne dotykowo na telefonie.
- **F-MOB-2**: Działa offline; dane lokalne przetrwają odświeżenie.
- **F-MOB-3**: Założenia i rozdajacy wyznaczane z numeru rozdania 1–16.
- **F-MOB-4**: Wpis wyniku: `PASS` albo `poziom (1-7) + miano (♣♦♥♠NT) + [X/XX] + rozgrywający (N/E/S/W) + rezultat (=, +n, -n)`.
- **F-MOB-5**: Brak wpisywania kart/rozkładów.
- **F-EXP-1**: Eksport pełnej tabelki wyników (podsumowanie + wszystkie rozdania).
- **F-EXP-2**: Udostępnienie przez Web Share API (WhatsApp/e-mail) gdy dostępne.
- **F-EXP-3**: Fallback: kopiuj tekst, pobierz CSV.

### 3.1a Aktywny ekran gry — wpis wyniku (priorytet UX)

- **F-UX-1 (zadanie główne)**: Najważniejszym zadaniem jest szybkie i dokładne wpisanie wyniku bieżącego rozdania. Ekran aktywnej gry jest widokiem domyślnym/prymarnym podczas rozgrywki.
- **F-UX-2 (priorytet treści na ekranie aktywnej gry)**: Na pierwszym planie muszą być widoczne (bez konieczności szukania): numer bieżącego rozdania, nawigacja poprzednie/następne rozdanie, formularz wpisu kontraktu i rezultatu oraz wyraźne potwierdzenie/feedback po zapisaniu wpisu (np. aktualizacja zapisu NS i statusu rozdania; akcja „Zapisz i następne” jako jawny krok przejścia).
- **F-UX-3 (mobile-first layout)**: Ekran aktywnej gry jest zoptymalizowany pod smartfon: minimalna pionowa przestrzeń i brak wizualnego szumu, formularz wpisu łatwo dostępny bez nadmiernego przewijania, czytelne etykiety i odpowiednio duże kontrolki dotykowe.
- **F-UX-4 (brak technicznych detali w widoku wpisu)**: Informacje techniczne (np. `matchId`, `deviceId`, identyfikatory wewnętrzne, surowe metadane synchronizacji) nie są wyświetlane w widoku wpisu wyniku, chyba że są niezbędne do aktualnie wykonywanej akcji (np. diagnostyka QR w dedykowanym widoku/akcji).
- **F-UX-5 (potwierdzenie zapisu)**: Po zapisaniu wpisu użytkownik otrzymuje natychmiastowy, jednoznaczny feedback (zaktualizowany zapis/wartość wynikowa oraz widoczny status rozdania). Feedback nie może wymagać przejścia do innego ekranu.
- **F-UX-6 (powrót z Match Data)**: Powrót z ekranu Match Data do Score Entry przywraca dokładnie tę samą boardę i stan formularza, który użytkownik posiadał przed nawigacją. Stan formularza (kontrakt, wynik) pozostaje nienaruszony.
- **F-UX-7 (przejście do następnej boardy po potwierdzeniu)**: Po potwierdzeniu zapisu w module score confirmation, naciśnięcie „Next board” otwiera formularz wpisu kolejnej boardy bezpośrednio (bez konieczności manualnego wybierania rozdań).
- **F-UX-8 (formularz wpisu — wybory klikowe)**: W formularzu wpisu (Score Entry, Duplicate) pola `level` (PASS/1–7), `strain`, `dbl`, `decl` są wybierane przyciskami (grupa radiowa: jedna aktywna wartość; kliknięcie w już wybrany przycisk nie zmienia wyboru). Pole `result` pozostaje listą rozwijaną. Wybór `PASS` ukrywa miano/kontra/rozgrywający i resetuje wynik na puste; blok miano/kontra/rozgrywający jest domyślnie ukryty i staje się widoczny po wybraniu poziomu 1–7. Kontrole są dotykowe (min 48×48 px) z widocznym stanie wybranym; w widoku kapitana są read-only. Te same pola (`level/strain/dbl/decl/result`), ten sam format zapisu, walidacja i auto-zapis pozostają bez zmian.

- **F-NAV-1a (Score Entry — obszar priorytetowy)**: Ekran wpisu wyniku to prosty, mobilny ekran roboczy skupiony na szybkim wpisywaniu wyników. Zawiera: numer bieżącego rozdania, formularz kontraktu (poziom, miano, kontra, rozdający, wynik), wyraźne przyciski zapisu oraz jedną widoczną akcję przechodzącą do Match Data. Nie wyświetla przycisków QR, importu, zarządzania graczami ani zarządzania planszą bezpośrednio na tym ekranie.
- **F-NAV-1b (Match Data — obszar zarządzania)**: Dedykowany ekran Match Data dostępny z Score Entry jako jawna akcja. Nie jest wyświetlany domyślnie na ekranie wpisu; dostępny przez przełącznik lub przycisk „Mecz Data”.
- **F-NAV-6 (kompaktowe potwierdzenie zapisu)**: Po zapisaniu wyniku wyświetlany jest kompaktowy podsumowanie (modal), który zawiera numer boardu, kontrakt, deklaranta, wynik oraz obliczony wynik. Użytkownik może go edytować lub potwierdzić. Po potwierdzeniu modal zmienia się w podsumowanie zapisanej wyniku. Po naciśnięciu „Next board” modal zamyka się a otwiera formularz kolejnej boardy.

### 3.2 Ekran startowy (Home / Onboarding), nawigacja i przepływy (UX)

#### Terminologia i rozróżnienie trybów
- **Duplicate (Mecz)**: Rozgrywka dwustołowa (Stół 1 i Stół 2), porównanie wyników w IMP i VP.
- **Milton (Sesja)**: Rozgrywka jednoosobowa / jednostolowa, rozliczenie IMP wg tabeli oczekiwanego zapisu.
- Konsekwentne stosowanie pojęć: *Duplicate match*, *Milton session*, *Continue match*, *Continue session*, *Join a match* (tylko Duplicate).

#### Ekran startowy i akcja „Kontynuuj” (`Continue`)
- Ekran startowy (home / wizard / stan początkowy) prezentuje jasne akcje dla nowego użytkownika:
  1. **Kontynuuj** (wznowienie istniejącej gry bez jej nadpisywania).
  2. **Nowy mecz Duplicate** (New Duplicate Match).
  3. **Nowa sesja Milton** (New Milton Session).
  4. **Dołącz do meczu** (Join a Match – wyłącznie dla Duplicate).
- Akcja „Kontynuuj” jest kontekstowa i wyświetla typ oraz pierwotną datę i godzinę rozpoczęcia gry (np. `Continue Duplicate match from 25 Dec 2026, 18:30` lub `Continue Milton session from 25 Dec 2026, 18:30`).
- Wznowienie przywraca poprzedni stan (zapisane wyniki, konfigurację, graczy) bez utraty danych. Jeśli brak zapisanej gry, przycisk Kontynuuj jest ukryty lub nieaktywny. Rozpoczęcie nowej gry nie nadpisuje starej bez ostrzeżenia / potwierdzenia.

#### Nawigacja i hierarchia widoków
- **F-NAV-1 (prosta i przewidywalna)**: Nawigacja jest prosta i przewidywalna; użytkownik zawsze rozumie, gdzie jest (aktywny mecz/sesja vs. Home) i jak wrócić do wpisu.
- **F-NAV-2 (wpis = widok główny)**: Wpis wyniku jest widokiem głównym podczas rozgrywki (Duplicate: przycisk Wpis w pasku górnym; Milton: ekran sesji z formularzem/tabelą wpisu).
- **F-NAV-3 (wyniki/podsumowanie = widoki drugorzędne)**: Wyniki i podsumowanie meczu są widokami drugorzędnymi (Duplicate: przycisk Wyniki oraz podpisek „Pierniczek”), dostępne celowo, bez dominowania nad wpisem.
- **F-NAV-4 (ustawienia/zarządzanie = podrzędne)**: Ustawienia i zarządzanie meczem (konfiguracja, składy, QR/połączenie, eksport/backup, akcje destrukcyjne) są dostępne bez zajmowania istotnej przestrzeni ekranu wpisu; umieszczane w sekcji/ekranie drugorzędnym (np. „Mecz”/ustawienia) lub za jawną akcją.
- **F-NAV-5 (Home nie niszczy gry)**: Powrót do Home nie kasuje i nie resetuje bieżącej gry. Z Home można wznowić grę przez „Kontynuuj”. Rozpoczęcie nowej gry lub dołączenie wymaga jawnego potwierdzenia, gdy nadpisuje lokalny stan.
- **F-NAV-7 (pasek górny aktywnego widoku)**: Podczas aktywnej gry (Duplicate) pasek górny pokazuje „Aktywny mecz” z informacją o roli i dacie/godzinie rozpoczęcia oraz przyciski Wpis, Wyniki, Dane_meczu (odpowiednio przejście do podzakładek `entry`, `score`, `setup`). Przycisk Start/Home wraca do ekranu startowego. Pasek nie zawiera duplikatu nawigacji (zakładki podrzędne są zastąpione przez przyciski w pasku) ani przycisku eksportu; w trybie Home (brak aktywnej gry) przyciski Wpis/Wyniki/Dane_meczu są ukryte.

#### Progressive disclosure (ujawnianie stopniowe)
- Informacje i kontrolki drugorzędne pozostają dostępne, ale są wizualnie podporządkowane wpisowi wyniku (nie konkurują z formularzem wpisu).
- Przykłady elementów drugorzędnych: `matchId` i `deviceId`, konfiguracja meczu, ustawienia zaawansowane, rzadziej używane akcje zarządzania (QR/połączenie, eksport/backup, reset danych).
- Takie elementy nie powinny być domyślnie eksponowane na ekranie aktywnego wpisu; są dostępne przez jawne przejście (np. do „Mecz”/ustawień lub dedykowanego dialogu).

#### Przepływ: Nowy mecz Duplicate (New Duplicate Match flow)
- **Krok 1 — Konfiguracja meczu**: Nazwy drużyn (np. Drużyna A / Drużyna B), liczba rozdań (1–16), skala VP (20 lub 30).
- **Krok 2 — Podsumowanie (Review)**: Podgląd konfiguracji z możliwością powrotu i edycji.
- **Krok 3 — Utworzenie meczu**: Utworzenie meczu Duplicate, przypisanie bieżącego urządzenia do Stołu 1 (lub wyboru roli stołu), wygenerowanie kodu QR / payloadu dołączenia dla Stołu 2.
- **Krok 4 — Konfiguracja stołu**: Każdy stół niezależnie wpisuje nazwiska swoich graczy (NS i EW) na swoim urządzeniu. Organizator meczu nie musi podawać nazwisk zawodników obu stołów w konfiguracji początkowej. Brak wymogu serwera — zachowana architektura wymiany danych QR.

#### Przepływ: Nowa sesja Milton (New Milton Session flow)
- Całkowicie oddzielony od Duplicate.
- **Krok 1 — Konfiguracja sesji**: Nazwy par/graczy NS i EW, liczba rozdań (1–16).
- **Krok 2 — Podsumowanie (Review)**: Podgląd i edycja przed startem.
- **Krok 3 — Start sesji**: Rozpoczęcie sesji Milton. **Brak** generowania kodu QR, **brak** wyboru stołu, **brak** opcji dołączania drugiego stołu, **brak** terminologii Duplicate. Nazwiska graczy można wpisywać i edytować bezpośrednio w widoku sesji.

#### Przepływ: Dołącz do meczu Duplicate (Join a Match flow)
- Dostępne wyłącznie dla Duplicate.
- **Krok 1 — Dołączenie (Join)**: Skanowanie kodu QR lub wklejenie/import kodu dołączenia (zgodnie z mechanizmem payloadu QR).
- **Krok 2 — Potwierdzenie (Confirm)**: Wyświetlenie tożsamości meczu i konfiguracji z prośbą o potwierdzenie przed zastosowaniem.
- **Krok 3 — Konfiguracja stołu**: Przypisanie urządzenia do Stołu 2, umożliwienie Stół 2 wpisania własnych graczy bez rekonfiguracji całego meczu.
- **Krok 4 — Start**: Otwarcie istniejącego meczu Duplicate na Stole 2. Dołączenie nie usuwa istniejących lokalnych wyników w sposób niekontrolowany; w przypadku konfliktu danych obowiązują reguły scalania i ostrzeżenia.

#### Sekcja 3.3: Ekran Match Data (cel redesignu) — obszar zarządzania meczem
Ekran Match Data dostępny jest z Score Entry jako dedykowana akcja. Organizuje się go w cztery sekcje:

**A. Result exchange (Wymiana wyników)**

*Share our table's results (QR)*
- Generowanie kodu QR zawierającego aktualne wyniki stołu (dane matchId, tableId, lista BoardResult).
- Pozwolenie drugiemu stołowi na zeskanowanie kodu i zaimportowanie wyników.
- Zawiera identyfikację meczu, identyfikację stołu oraz wszystkie dostępne wyniki rozdań.
- Generowanie danych QR z ostatnio zapisanej stanu.
- Możliwość wygenerowania zaktualizowanego kodu QR po poprawkach.

*Import the other table's results (QR)*
- Skanowanie lub import kodu QR wygenerowanego przez drugie stoły.
- Pokazanie podglądu danych przed ich zastosowaniem.
- Import wyników drugiego stołu bez nadpisywania własnych wyników stołu.
- Bezpieczne obsługiwanie powtórzonych importów.
- Wykrywanie i jasne raportowanie konfliktów lub niekompatybilnych danych.
- Zachowanie istniejącego mechanizmu wymiany QR; nieprzewidywana przebudowa.

**B. Match overview (Podsumowanie meczu)**
- Dostęp do porównania wyników obu stołów.
- Obliczenia IMP na rozdanie po rozdaniu.
- Ogółem wyników meczu i VP (jeśli dostępne).
- Kapitanowski podgląd postępu meczu.

**C. Players (Zarządzanie zawodnikami)**
- Każdy stół zarządza swoimi własnymi zawodnikami.
- Zmiana nazwisk po rozpoczęciu gry nie tworzy nowego meczu ani nie kasuje zapisanych wyników.
- Zachowanie istniejącej zachowania danych i synchronizacji.

**D. Boards (Rozdania)**
- Możliwość przeglądu i edycji danych rozdań oraz wcześniej wpisanych wyników.
- Możliwość poprawiania błędów.
- Zachowanie istniejących obliczeń punktowych.
- Jasne odróżnianie niegranych rozdań, rozdań w toku i completed boardów.

**Captain overview – board progress (Podgląd kapitana – postęp rozdania)**
- Dedykowany widok przeglądający status każdego rozdania na obu stołach.
- Kapitan widzi:
  - które boards_complete na Stole 1,
  - które boards_complete na Stole 2,
  - które boards in progress,
  - które boards nie zostały jeszcze rozegrane,
  - które wyniki są dostępne lokalnie, a które zaimportowane z drugiego stołu.
- Kompaktowa tabela/listingu z oddzielnymi statusami dla Stołu 1 i Stołu 2.
- Bez implikowania wiedzy w czasie rzeczywistym dotyczącej aktywności na drugim stole.
- Bez live synchronization – pokazano tylko informacje dostępne z zaimportowanych lub lokalnie przechowywanych danych.
- Nie ujawnianie niedostępnych wyników ani kontraktów.
- Jasne odróżnienie między boardem bez zapisanego wyniku a boardem znanym jako niegrany, jeśli model danych nie może niezawodnie określić różnicy.

#### Przepływ: Dołącz do meczu Duplicate (Join a Match flow)
- Dostępne wyłącznie dla Duplicate.
- **Krok 1 — Dołączenie (Join)**: Skanowanie kodu QR lub wklejenie/import kodu dołączenia (zgodnie z mechanizmem payloadu QR).
- **Krok 2 — Potwierdzenie (Confirm)**: Wyświetlenie tożsamości meczu i konfiguracji z prośbą o potwierdzenie przed zastosowaniem.
- **Krok 3 — Konfiguracja stołu**: Przypisanie urządzenia do Stołu 2, umożliwienie Stół 2 wpisania własnych graczy bez rekonfiguracji całego meczu.
- **Krok 4 — Start**: Otwarcie istniejącego meczu Duplicate na Stole 2. Dołączenie nie usuwa istniejących lokalnych wyników w sposób niekontrolowany; w przypadku konfliktu danych obowiązują reguły scalania i ostrzeżenia.

#### Zarządzanie zawodnikami (Player management)
- Zarządzanie graczami jest powiązane z widokiem stołu / sesji, a nie z początkowym wizardem organizatora Duplicate.
- Duplicate: Każdy stół niezależnie zarządza swoimi zawodnikami (Stół 1: NS/EW, Stół 2: NS/EW).
- Milton: Pojedynczy stół zarządza parami NS i EW.
- Zmiana nazwisk zawodników po rozpoczęciu gry nie tworzy nowego meczu/sesji ani nie kasuje wyników.
- Informacje o zawodnikach są uwzględniane w eksporcie i synchronizacji QR, aby podsumowanie Duplicate identyfikowało graczy z obu stołów. Conflict resolution (różnice danych): zachowanie deterministyczne / jawna integracja (last-write-wins lub uzupełnienie pustych).
- Zarządzanie zawodnikami jest funkcją drugorzędną: dostępne, ale wizualnie podporządkowane wpisowi wyniku (zgodnie z progresywnym ujawnianiem).

#### Flow: Score confirmation (Kompaktowe potwierdzenie zapisu)

Proponowany przepływ:

1. Wpisz kontrakt i wynik.
2. Naciśnij **Save result**.
3. Wyświetlona zostanie kompaktowa modalka pokazująca tylko kluczowe informacje:
   - Numer boardu.
   - Kontrakt.
   - Deklarant.
   - Wynik (np. +1 lub -2).
   - Obliczony wynik.
4. Użytkownik może edytować lub potwierdzić.
5. Po potwierdzeniu wynik jest zapisany, a ta sama modalka zmienia się w podsumowanie zapisanej wyniku.
6. Wyświetlono wynik drugiego stołu i porównanie IMP (jeśli dostępne).
7. Jeśli wynik drugiego stołu jest niedostępny, wyświetlono krótki status oczekiwania bez blokowania użytkownika.
8. Jasna akcja **Next board** – po naciśnięciu modal się zamyka a otwiera formularz kolejnej boardy.

> **Milton compatibility**: Ten sam przepływ potwierdzenia używamy w Milton, ale bez porównywania drugiego stołu (brak sekcji porównania IMP).

**Important**:
- Nie wprowadzaj dwóch modal.
- Przepływ musi być szybki, mobilny i nie powodować podwójnych zapisów.
- Obsługa ostatniej boardy z specjalną obsługą (po ostatniej boardzie akcja „Next board” kończy zapis i wraca do widoku startu lub listy rozdań).

#### Nawigacja i stan zachowania

- **Score Entry jest głównym ekrem roboczym**.
- **Match Data jest oddzielnym obszarem zarządzania**.
- Powrót z Match Data przywraca dokładnie tę samą boardę i stan, który użytkownik posiadał przed nawigacją.
- Przejście do następnej boardy po potwierdzeniu otwiera formularz entry kolejnej boardy bezpośrednio.
- Unikaj zbędnych poziomów nawigacji i duplicated controls.
- Zrób główną akcję oczywistą na każdym ekranie.

#### Kompatybilność z Miltonem

- Zachowaj prostszy przepływ Miltona.
- Nie wprowadzaj drugiego stołu QR exchange ani podglądu kapitana dwóch stołów do Miltona.
- Wiuś ponownie kompaktowy przepływ potwierdzenia zapisu, gdzie jest to odpowiednie.
- Zachowaj istniejącą funkcjonalność punktowania i eksportu Milton.

#### Wymagania techniczne

- Zachowaj istniejącą logikę punktowania Duplicate i Milton.
- Zachowaj obliczenia IMP i VP.
- Zachowaj istniejące generowanie i importowanie kodów QR, gdzie jest to możliwe.
- Zachowaj kompatybilność lokalnego przechowywania, PWA i GitHub Pages.
- Nie wprowadzaj backendu, kont, chmury ani synchronizacji na żywo.
- Unikaj zbędnego refaktoringu.
- Import nigdy nie może po cichu nadpisać wyników lokalnego stołu; konflikty muszą być jawne.
- Zachowaj kompatybilność z istniejącymi zapisanych meczami.
- Zachowaj istniejącą funkcjonalność eksportu.

#### Wymagane testy

Dodawaj lub aktualizuj testy pokrywające:

- Nawigacja między Score Entry a Match Data.
- Przywrócenie wcześniej wybranego rozdania po powrocie z Match Data.
- Generowanie i importowanie QR w obie strony.
- Import wyników bez nadpisywania danych lokalnego stołu.
- Powtarzalne importy i obsługa konfliktów.
- Porównanie meczu i obliczenia IMP.
- Podgląd kapitana i rozróżnienie statusów boardów.
- Edycja nazwisk zawodników i wyników rozdań.
- Potwierdzenie zapisu, edycja i zapis.
- Dostępność i brak wyników drugiego stołu.
- Nawigacja do następnej boardy i zachowanie przy ostatniej boardy.
- Kompatybilność z Miltonem.

Rozróżnianie źródeł statycznych od rzeczywistych testów end-to-end w przeglądarce.

### 9. Decyzje architektoniczne

- **D-1 (zdecydowane)**: PWA, mobile-first; brak publikacji w sklepach.
- **D-2 (zdecydowane)**: hosting statyczny GitHub Pages (darmowy, HTTPS), brak własnego serwera.
- **D-3 (zdecydowane)**: MVP bez backendu; sync/merge przez QR/kod.
- **D-4 (zdecydowane)**: dane lokalne w `localStorage` (`bridge-counter-v2`, migracja z `bridge-counter-v1`) + auto-zapis + eksport/backup; IndexedDB pozostaje opcją przyszłościową.
- **D-5 (zdecydowane)**: obie osoby mogą być kapitanami; widok kapitana dostępny po ostrzeżeniu.
- **D-6 (zdecydowane)**: Milton = 1 urządzenie, lokalnie.
- **D-7 (zaimplementowane)**: format payloadu QR to kompaktowy JSON (bez base64url), z fallbackiem kod tekstowy / plik JSON; rozmiar QR ograniczany przez generator.
- **D-8 (zaimplementowane)**: vendored `qrcode-generator@1.4.4` + `jsqr@1.4.0`, z fallbackiem ręcznym; bez zależności zewnętrznych w runtime.
- **D-10 (redesign workflow Duplicate)**: nowe struktury Score Entry i Match Data, nawigacja, QR exchange, captain overview, score confirmation flow i preserved state – dokumentowane w tym SPEC.md jako cel redesignu; implementacja ma miejsce po akceptacji specyfikacji.
- **D-9 (przyszłość, poza MVP)**: opcjonalny auto-sync backend (np. Supabase/Firebase) bez zmiany modelu danych/scoringu.
- **D-11 (poza zakresem)**: dodatkowe formaty QR, zaawansowana synchronizaция, tryby turniejowe.

### 10. Powiązane dokumenty

- **Stan faktyczny implementacji**: `docs/architecture.md`.
- **Otwarte zgłoszenia i plany prac**: `BACKLOG.md`.
- **Zasady rozwoju i workflow**: `AGENTS.md`.

### 11. Poza zakresem MVP

- Backend realtime, konta, logowanie.
- Publikacja w App Store / Google Play.
- Ruch par (Howell/Mitchell), >2 stoły, turnieje.
- Wpis kart/rozkładów.
- Matchpointy.
- Automatyczne rozwiązywanie konfliktów edycji poza last-write-wins.
- Zarządzanie graczami jest powiązane z widokiem stołu / sesji, a nie z początkowym wizardem organizatora Duplicate.
- Duplicate: Każdy stół niezależnie zarządza swoimi zawodnikami (Stół 1: NS/EW, Stół 2: NS/EW).
- Milton: Pojedynczy stół zarządza parami NS i EW.
- Zmiana nazwisk zawodników po rozpoczęciu gry nie tworzy nowego meczu/sesji ani nie kasuje wyników.
- Informacje o zawodnikach są uwzględniane w eksporcie i synchronizacji QR, aby podsumowanie Duplicate identyfikowało graczy z obu stołów. Conflict resolution (różnice danych): zachowanie deterministyczne / jawna integracja (last-write-wins lub uzupełnienie pustych).
- Zarządzanie zawodnikami jest funkcją drugorzędną: dostępne, ale wizualnie podporządkowane wpisowi wyniku (zgodnie z progresywnym ujawnianiem).

### 3.3 Duplicate
- **F-DUP-1**: Konfiguracja meczu: nazwy drużyn, liczba rozdań (1–16), skala VP.
- **F-DUP-2**: Stałe mapowanie:
  - Stół 1: NS = Drużyna A, EW = Drużyna B
  - Stół 2: NS = Drużyna B, EW = Drużyna A
- **F-DUP-3**: Te same rozdania grane na obu stołach.
- **F-DUP-4**: Dla rozdania kompletnego (oba wpisy) liczony jest zapis NS na każdym stole, różnica i IMP.
- **F-DUP-5**: IMP rozdania przypisywane do drużyn wg porównania NS stół 1 vs NS stół 2.
- **F-DUP-6**: Suma IMP i VP liczona wyłącznie z rozdań kompletnych.
- **F-DUP-7**: Status per rozdanie: `brak / wpisany stół 1 / wpisany stół 2 / kompletny`.
- **F-DUP-8**: Widok kapitana pokazuje pełną tabelę i wynik meczu (IMP/VP) dla rozdań kompletnych.
- **F-DUP-9**: Opcjonalne uzupełnianie nazwisk graczy: W widoku "Wpis" (entry screen) pojawia się możliwość dodania lub edycji nazwisk graczy przy obu stołach. Jest to krok dodawany (non-mandatory) — brakujące nazwy nie blokują kontynuacji wpisywania wyników. Zmiana nazwisk po rozpoczęciu rozdania nie tworzy nowego meczu ani nie kasuje zapisanych wyników (zgodnie z zasadą §85 i F-DATA-3).

### 3.3 Milton
- **F-MIL-1**: Konfiguracja: nazwy par, liczba rozdań.
- **F-MIL-2**: Wpis: PC NS (0–40) + kontrakt/wynik.
- **F-MIL-3**: Oczekiwany zapis NS z tabeli miltonowej wg PC i założeń NS (przed/po partii).
- **F-MIL-4**: Różnica = `zapis NS - oczekiwany` → IMP.
- **F-MIL-5**: Dodatni IMP dla NS, ujemny dla EW.
- **F-MIL-6**: Suma IMP NS/EW.
- **F-MIL-7**: Tryb lokalny, bez synchronizacji.

### 3.4 Zakładanie meczu i dołączanie (QR)
- **F-QR-1**: Użytkownik może „Załóż mecz” (tworzy matchId i konfigurację) — staje się Stół 1.
- **F-QR-2**: Aplikacja generuje kod QR zawierający dane dołączenia do meczu (minimum: matchId, typ, nazwy, boardsCount, vpScale, rola docelowa=Stół 2).
- **F-QR-3**: Drugi użytkownik może „Dołącz do meczu” przez skan QR — staje się Stół 2 z tą samą konfiguracją.
- **F-QR-4**: Dołączenie nie wymaga backendu ani konta.
- **F-QR-5**: W razie problemu z kamerą istnieje fallback (kod tekstowy do skopiowania/wklejenia).

### 3.5 Przekazanie wyników i scalanie (QR/kod)
- **F-MERGE-1**: Użytkownik może wyeksportować wyniki swojego stołu jako QR/kod (payload: matchId, tableId, lista BoardResult).
- **F-MERGE-2**: Użytkownik (widok kapitana/stół) może zaimportować payload drugiego stołu (skan QR lub wklejenie kodu).
- **F-MERGE-3**: Import scala wyniki po kluczu `(matchId, boardNo, tableId)`.
- **F-MERGE-4**: Merge jest deterministyczny: last-write-wins wg `updatedAt`; rekord niesie `deviceId`.
- **F-MERGE-5**: Edycja/ponowny import nie tworzy duplikatów.
- **F-MERGE-6**: Po imporcie widok kapitana pokazuje scaloną tabelę i wynik IMP/VP.
- **F-MERGE-7**: Użytkownik może opublikować scalony wynik na WhatsApp/e-mail.

### 3.6 Trwałość danych
- **F-DATA-1**: Każdy wpis wyniku jest zapisywany lokalnie natychmiast (auto-save).
- **F-DATA-2**: Dane przetrwają zamknięcie apki i restart urządzenia (storage przeglądarki: IndexedDB lub localStorage).
- **F-DATA-3**: Użytkownik może wykonać backup (eksport/QR/kod) i przywrócić/importować stan.
- **F-DATA-4**: Aplikacja nie zależy od ciągłego połączenia internetowego po pierwszym załadowaniu (PWA offline przez service worker).
- **F-DATA-5**: Nawigacja w obrębie aplikacji (w tym powrót do Home) nie usuwa bieżącego stanu meczu/sesji; stan pozostaje dostępny do „Kontynuuj” do czasu jawnego resetu/nowej gry potwierdzonej przez użytkownika.

## 4. Wymagania prywatności (widoczność)

- **P-1**: Domyślny widok „Stół N” pokazuje i pozwala edytować wyłącznie wpisy stołu N.
- **P-2**: W widoku „Stół N” użytkownik nie widzi wyników rozdań, które nie były jeszcze wpisane na stole N.
- **P-3**: W widoku „Stół N” nie są pokazywane surowe wyniki drugiego stołu dla rozdań niekompletnych.
- **P-4**: Przełączenie do widoku „Kapitan” wymaga jawnej akcji i pokazuje ostrzeżenie: „Tryb kapitana może pokazać wyniki z drugiego stołu. Kontynuować?”
- **P-5**: Po świadomym przełączeniu do widoku kapitana użytkownik może zobaczyć scalone/kompletne wyniki (to zamierzony wyjątek).
- **P-6**: Suma IMP/VP liczona i prezentowana tylko z rozdań kompletnych.
- **P-7**: Milton nie ma widoku drugiego stołu (lokalny).
- **P-8 (progressive disclosure / prywatność kontekstowa)**: Identyfikatory techniczne (`matchId`, `deviceId`) i metadane synchronizacji nie są pokazywane na ekranie wpisu wyniku. Mogą być dostępne w kontekście akcji zarządzania/synchronizacji (np. QR/diagnostyka), gdzie są potrzebne.

## 5. Model danych (logiczny)

### Match
- `id` (kod meczu)
- `type`: `duplicate | milton`
- `boardsCount` (1–16)
- `teamA`, `teamB` / `nsName`, `ewName`
- `vpScale`
- `createdAt`, `status`

### BoardResult
- `matchId`
- `boardNo` (1–16)
- `tableId`: `t1 | t2 | milton`
- `level` (`PASS` lub 1–7)
- `strain` (`C|D|H|S|NT`)
- `dbl` (`|X|XX`)
- `decl` (`N|E|S|W`)
- `result` (`=|+n|-n`)
- `hcpNs` (tylko milton)
- `updatedAt`
- `deviceId`

### BoardMeta (wyliczane)
- `boardNo`, `vulnerability`, `dealer` (cykl 1–16)

### Score (wyliczane)
- `scoreNsT1`, `scoreNsT2` / `scoreNs`
- `impA`, `impB` / `impNs`, `impEw`
- `complete`
- `vpA`, `vpB`

### Payload QR/kod (logiczny)
- `kind`: `match-join | table-results`
- `version`
- `match` (dla join)
- `tableId`, `results[]` (dla transferu wyników)
- `exportedAt`

## 6. Reguły obliczeń

- Punktacja kontraktu: standardowa brydżowa (młode/starsze/NT, premia częściówka/korona, szlemik/szlem, nadróbki, wpadki bez kontry/X/XX, przed/po partii).
- Założenia rozdania: z numeru 1–16.
- IMP: tabela różnicy wg **WBF Law 78B** (górne granice wyłączne; np. 11–19 = 0, 20–49 = 1, 50–89 = 2 IMP): 0–10 = 0, 20–40 = 1, 50–80 = 2, 90–120 = 3, 130–160 = 4, 170–210 = 5, 220–260 = 6, 270–310 = 7, 320–360 = 8, 370–420 = 9, 430–490 = 10, 500–590 = 11, 600–740 = 12, 750–890 = 13, 900–1090 = 14, 1100–1290 = 15, 1300–1490 = 16, 1500–1740 = 17, 1750–1990 = 18, 2000–2240 = 19, 2250–2490 = 20, 2500–2990 = 21, 3000–3490 = 22, 3500–3990 = 23, 4000+ = 24 IMP.
- VP: skala dla liczby rozdań kompletnych, wynik 0..VPmax.
- Milton: tabela oczekiwanego zapisu PC 20–40 (NS przed/po partii); `actualNS - expectedNS -> IMP`.

## 7. Eksport

### Tekst (WhatsApp/e-mail)
- Nagłówek: mecz/tryb, data.
- Podsumowanie: VP/IMP.
- Tabela rozdań: nr, zał., rozd., wynik stół 1, wynik stół 2, IMP (duplicate) lub PC/oczekiwany/zapis/różnica/IMP (milton).

### CSV
- UTF-8.
- Separator `;` (locale PL) lub `,` spójnie.
- Nazwa: `bridge-counter-YYYYMMDD-HHMM.csv`.

## 8. Kryteria akceptacji (MVP)

- **AC-1**: Stół 1 zakłada mecz i pokazuje QR; Stół 2 skanuje QR i dołącza z tą samą konfiguracją.
- **AC-2**: Oba stoły wpisują wyniki lokalnie na osobnych urządzeniach.
- **AC-3**: Stół może przekazać swoje wyniki QR/kodem; drugi stół importuje i widzi scalony wynik.
- **AC-4**: W widoku Stół użytkownik nie widzi wyników rozdań niewpisanych na swoim stole (bez przejścia do trybu kapitana).
- **AC-5**: Przełączenie do trybu kapitana pokazuje ostrzeżenie przed ujawnieniem wyników.
- **AC-6**: Scoring poprawny (np. 3NT= NS przed partią = 400; wpadka bez 1 po partii X = -200; IMP 50–80 = 2; VP z rozdań kompletnych).
- **AC-7**: Eksport tworzy pełną tabelkę i umożliwia share na WhatsApp lub kopiowanie/pobranie CSV.
- **AC-8**: Po odświeżeniu i restarcie przeglądarki dane lokalne są zachowane.
- **AC-9**: Milton działa lokalnie na 1 urządzeniu.
- **AC-10**: Merge nie duplikuje rekordów i jest deterministyczny.
- **AC-11**: Aplikacja działa jako PWA (instalowalna, hostowana statycznie na HTTPS).

## 9. Decyzje architektoniczne

- **D-1 (zdecydowane)**: PWA, mobile-first; brak publikacji w sklepach.
- **D-2 (zdecydowane)**: hosting statyczny GitHub Pages (darmowy, HTTPS), brak własnego serwera.
- **D-3 (zdecydowane)**: MVP bez backendu; sync/merge przez QR/kod.
- **D-4 (zdecydowane)**: dane lokalne w `localStorage` (`bridge-counter-v2`, migracja z `bridge-counter-v1`) + auto-zapis + eksport/backup; IndexedDB pozostaje opcją przyszłościową.
- **D-5 (zdecydowane)**: obie osoby mogą być kapitanami; widok kapitana dostępny po ostrzeżeniu.
- **D-6 (zdecydowane)**: Milton = 1 urządzenie, lokalnie.
- **D-7 (zaimplementowane)**: format payloadu QR to kompaktowy JSON (bez base64url), z fallbackiem kod tekstowy / plik JSON; rozmiar QR ograniczany przez generator.
- **D-8 (zaimplementowane)**: vendored `qrcode-generator@1.4.4` + `jsqr@1.4.0`, z fallbackiem ręcznym; bez zależności zewnętrznych w runtime.
- **D-9 (przyszłość, poza MVP)**: opcjonalny auto-sync backend (np. Supabase/Firebase) bez zmiany modelu danych/scoringu.

## 10. Powiązane dokumenty

- **Stan faktyczny implementacji**: `docs/architecture.md`.
- **Otwarte zgłoszenia i plany prac**: `BACKLOG.md`.
- **Zasady rozwoju i workflow**: `AGENTS.md`.

## 11. Poza zakresem MVP

- Backend realtime, konta, logowanie.
- Publikacja w App Store / Google Play.
- Ruch par (Howell/Mitchell), >2 stoły, turnieje.
- Wpis kart/rozkładów.
- Matchpointy.
- Automatyczne rozwiązywanie konfliktów edycji poza last-write-wins.
