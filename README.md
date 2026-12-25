# Bridge Counter

Mobilna, amatorska aplikacja PWA dla znajomych do liczenia wyników w brydżu:
- **mecz duplicate**: 2 stoły, 8 graczy, 4 pary;
- **zapis miltonowy**: 1 stół, 4 graczy (gdy jest tylko czwórka).

## Założenia

- Działa na telefonie jako **PWA** (mobile-first, „Dodaj do ekranu głównego”) — bez publikacji w App Store / Google Play.
- **Darmowa i mało obsługowa**: hosting statyczny na **GitHub Pages** (HTTPS), brak własnego serwera, brak opłat.
- **MVP bez backendu**: brak kont i bazy po stronie serwera. Dane meczu zapisywane lokalnie na urządzeniu (`IndexedDB`/`localStorage`).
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

Zasady merge:
- Klucz rekordu: `(matchId, boardNo, tableId)`.
- Merge deterministyczny: last-write-wins wg `updatedAt` (z `deviceId`).
- Każdy stół edytuje tylko swoje rekordy.
- Import dodaje/aktualizuje tylko rekordy brakujące lub nowsze dla danego stołu.

Opcja przyszłościowa (poza MVP): auto-sync przez darmowy backend (np. Supabase/Firebase) pod tym samym modelem danych, bez zmiany logiki scoringu.

## Eksport / backup

- Eksport pełnej tabelki wyników (podsumowanie + rozbicie per rozdanie).
- Udostępnianie na telefonie: **WhatsApp / e-mail** przez Web Share API.
- Fallback: kopiuj tekst, pobierz CSV.
- Eksport/QR służy też jako backup (ochrona przed utratą danych przy problemie z urządzeniem).

## Architektura

Prototyp jest statyczny (bez buildu). Docelowy podział:

```text
bridge-counter/
  index.html      # UI (mobile-first, widoki: mecz/rola/wyniki/eksport)
  style.css       # style
  app.js          # logika UI, stan, przepływy
  scoring.js      # (docelowo) czysta logika: punktacja, IMP, VP, milton, meta rozdań
  store.js        # (docelowo) stan + localStorage/IndexedDB
  sync.js         # (docelowo) QR payload: encode/decode match + board results
  README.md
  SPEC.md
```

Zasady:
- **PWA + GitHub Pages**: statyczne pliki, HTTPS (wymagane m.in. dla kamery/skanera QR).
- Logika scoringu oddzielona od UI (łatwe testy).
- Brak backendu w MVP: „sync” = QR/kod z konfiguracją meczu i/lub wynikami stołu.
- Offline-first: lokalny zapis jest źródłem prawdy na urządzeniu.
- Minimalne zależności; preferowane sprawdzone biblioteki do QR (generator + skaner kamerą) lub fallback kod tekstowy.

## Stan prototypu

Zaimplementowane (single-device):
- widok duplicate 2 stoły (IMP/rozdanie, suma IMP, VP),
- widok milton (PC, oczekiwany zapis, IMP),
- wpis wyniku (PASS/kontrakt/rezultat), założenia z nr 1–16,
- zapis lokalny w `localStorage`.

Do zrobienia (MVP wg SPEC): PWA (manifest/service worker), tworzenie/dołączanie meczu QR, role Stół/Kapitan z ostrzeżeniem, przekazanie wyników QR, import/merge, eksport WhatsApp/share, trwały zapis.

## Uruchomienie

```bash
cd bridge-counter
python3 -m http.server 8000
```

Otwórz `http://localhost:8000` (lub adres komputera w sieci lokalnej na telefonie). Do skanowania QR na telefonie docelowo wymagany HTTPS (zapewniony przez GitHub Pages).
