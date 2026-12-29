# Bridge Counter --- założenia projektu synchronizacji online

**Dokument roboczy:** architektura i wymagania\
**Projekt:** Bridge Counter\
**Aplikacja:** publiczna aplikacja PWA (HTML, CSS, JavaScript),
udostępniana przez GitHub Pages\
**Cel zmian:** dodanie synchronizacji wyników meczu pomiędzy dwoma
stołami za pomocą Firebase, bez przebudowy istniejącej logiki brydżowej.

------------------------------------------------------------------------

## 1. Cel przedsięwzięcia

Bridge Counter ma nadal działać jako lekka aplikacja PWA, którą można
uruchomić i zainstalować z GitHub Pages. Do obecnego mechanizmu
lokalnego przechowywania danych i wymiany przez QR ma zostać dodana
opcjonalna synchronizacja online.

Synchronizacja ma umożliwiać dwóm telefonom pracującym przy dwóch
stołach w różnych pomieszczeniach wspólną obsługę jednego meczu. Wyniki
wprowadzone przy jednym stole powinny być automatycznie przekazywane do
drugiego telefonu, możliwie szybko po zapisaniu.

Zmiana ma rozszerzyć istniejącą aplikację, a nie zastąpić jej od
podstaw. Należy zachować dotychczasowe zasady punktacji, obsługi rozdań,
obliczeń oraz prezentacji wyników.

## 2. Ustalone założenia

### 2.1. Aplikacja i jej dystrybucja

-   Aplikacja pozostaje publicznie dostępna w repozytorium GitHub.
-   Aplikacja jest publikowana jako PWA, np. przez GitHub Pages.
-   Każdy może pobrać i uruchomić aplikację.
-   Nie jest wymagane publikowanie aplikacji w sklepach mobilnych.
-   Nie planuje się budowania własnego serwera ani utrzymywania własnego
    backendu.
-   Rozwiązanie powinno być możliwie proste w utrzymaniu i mieścić się w
    bezpłatnych planach usług, o ile ich aktualne limity na to
    pozwalają.

### 2.2. Technologie

-   Frontend: HTML, CSS i zwykły JavaScript.
-   Lokalny zapis danych: obecny mechanizm aplikacji, obecnie zakładany
    jako `localStorage` --- należy potwierdzić w kodzie repozytorium
    przed implementacją.
-   Synchronizacja online: Firebase Realtime Database.
-   Logowanie: Firebase Authentication z dostawcą Google.
-   Ochrona dostępu: Firebase Security Rules.
-   Dodatkowa ochrona przed nadużyciami: rozważenie Firebase App Check.

### 2.3. Niezależne społeczności

Przyjęty jest model **A: osobny projekt Firebase dla każdej
społeczności**.

-   Jedna społeczność korzysta z jednej własnej instancji/projektu
    Firebase.
-   Każda społeczność ma własną bazę danych, użytkowników i mecze.
-   Wszystkie społeczności korzystają z tej samej publicznej wersji
    aplikacji.
-   Osoba spoza społeczności może utworzyć własną społeczność i
    skonfigurować własny projekt Firebase.
-   Dane różnych społeczności nie są współdzielone.

Przykład:

``` text
Publiczna aplikacja Bridge Counter
  |
  +-- Społeczność A
  |     +-- własny projekt Firebase
  |     +-- własny klucz społeczności
  |     +-- własne mecze i użytkownicy
  |
  +-- Społeczność B
        +-- własny projekt Firebase
        +-- własny klucz społeczności
        +-- własne mecze i użytkownicy
```

## 3. Klucz społeczności

Każda społeczność otrzymuje jeden klucz społeczności.

-   Klucz służy do rozpoznania społeczności i wybrania konfiguracji
    odpowiedniego projektu Firebase.
-   Użytkownik otrzymuje klucz od członka danej społeczności.
-   Po wpisaniu klucza aplikacja wybiera odpowiednią konfigurację
    Firebase.
-   Klucz może być przekazywany znajomym; nie jest traktowany jako hasło
    ani jako samodzielny mechanizm bezpieczeństwa.
-   Zmiana lub unieważnienie klucza powinna być możliwa, ale dokładny
    mechanizm rotacji wymaga zaprojektowania.

**Ważne rozróżnienie:** konfiguracja Firebase używana w aplikacji
klienckiej nie jest sekretem. Sam klucz społeczności ani konfiguracja
klienta Firebase nie mogą stanowić zabezpieczenia danych. Dostęp musi
być kontrolowany przez uwierzytelnianie i reguły bezpieczeństwa po
stronie Firebase.

### 3.1. Dołączanie do społeczności

Docelowy przebieg:

1.  Użytkownik instaluje lub otwiera Bridge Counter.
2.  Wpisuje klucz społeczności.
3.  Loguje się przez Google.
4.  Aplikacja łączy się z projektem Firebase przypisanym do klucza.
5.  Jeżeli logowanie i reguły bezpieczeństwa pozwalają na dostęp,
    użytkownik może korzystać ze społeczności.

Nie przewiduje się ręcznego zatwierdzania każdego użytkownika przez
administratora. Znajomość klucza społeczności ma oznaczać, że użytkownik
jest zaproszony do korzystania z danej społeczności, ale technicznie
dostęp nadal musi być egzekwowany przez Firebase Security Rules.

## 4. Uwierzytelnianie i bezpieczeństwo

### 4.1. Logowanie

-   Podstawową metodą logowania będzie „Kontynuuj z Google".
-   Nie planuje się tworzenia osobnego systemu haseł Bridge Counter.
-   Firebase Authentication dostarcza aplikacji uwierzytelnioną
    tożsamość użytkownika (UID).
-   UID może służyć do identyfikowania autora zmian i przypisania
    urządzenia do stołu.

### 4.2. Zasady bezpieczeństwa

Reguły Firebase muszą być egzekwowane po stronie usługi, a nie wyłącznie
w kodzie JavaScript.

Należy zaprojektować reguły, które co najmniej:

-   wymagają uwierzytelnienia użytkownika;
-   ograniczają zapis do danych właściwej społeczności i meczu;
-   rozdzielają uprawnienia stołu 1 i stołu 2;
-   uniemożliwiają telefonowi stołu 1 modyfikowanie wyników stołu 2 i
    odwrotnie;
-   walidują dozwolony format i zakres zapisywanych danych;
-   ograniczają możliwość usuwania lub zmiany danych meczu;
-   uniemożliwiają odczyt danych innych społeczności.

Reguły muszą być testowane w Firebase Emulator Suite przed wdrożeniem.

### 4.3. Ograniczanie niekontrolowanego użycia

Celem jest ograniczenie ryzyka przypadkowego lub masowego obciążenia
bazy przez osoby spoza środowiska społeczności.

Planowane środki:

-   dostęp do konkretnego projektu wymaga znajomości klucza społeczności
    i zalogowania Google;
-   Firebase Security Rules ograniczają zakres operacji;
-   należy rozważyć Firebase App Check jako dodatkową ochronę przed
    nieautoryzowanymi klientami;
-   należy monitorować wykorzystanie bazy i limity bezpłatnego planu;
-   należy ograniczyć rozmiar i częstotliwość operacji tam, gdzie jest
    to możliwe;
-   należy przewidzieć możliwość wyłączenia synchronizacji dla
    społeczności.

App Check nie zastępuje Authentication ani Security Rules. Sam klucz
społeczności nie gwarantuje ochrony przed nadużyciami ani przekroczeniem
limitów. Dokładne możliwości limitowania operacji zależą od wybranej
struktury danych i mechanizmów Firebase.

Nie należy zakładać, że dowolnie duża liczba użytkowników będzie
bezkosztowa. Trzeba sprawdzić aktualne limity planu Firebase przed
uruchomieniem produkcyjnym i monitorować zużycie.

## 5. Mecze i dołączanie przez QR

### 5.1. Tworzenie meczu

-   Użytkownik rozpoczynający mecz tworzy nowy mecz w swojej
    społeczności.
-   Mecz otrzymuje unikalny identyfikator.
-   Telefon tworzący mecz zostaje przypisany do stołu 1.
-   Aplikacja generuje kod QR umożliwiający drugiemu telefonowi
    dołączenie do tego meczu.

### 5.2. Dołączanie drugiego stołu

-   Drugi telefon skanuje QR.
-   Aplikacja rozpoznaje społeczność i identyfikator meczu.
-   Drugi telefon loguje użytkownika przez Google, jeśli nie jest
    jeszcze zalogowany.
-   Po pomyślnym dołączeniu zostaje przypisany do stołu 2.
-   QR powinien zawierać dane potrzebne do znalezienia meczu oraz
    ograniczony, przeznaczony do dołączenia token lub mechanizm
    zaproszenia. Nie powinien zawierać danych logowania ani sekretów
    administracyjnych.

### 5.3. Liczba urządzeń

Przyjęte założenie:

**Jeden aktywny mecz = dokładnie dwa aktywne telefony, po jednym na
każdy stół.**

-   Telefon A obsługuje stół 1.
-   Telefon B obsługuje stół 2.
-   Nie powinno być dwóch równoczesnych urządzeń zapisujących wyniki
    tego samego stołu.
-   Należy przewidzieć kontrolowaną procedurę odzyskania lub
    przeniesienia roli stołu po utracie telefonu albo zmianie
    urządzenia.

Mechanizm atomowego zajmowania roli stołu i odzyskiwania dostępu wymaga
szczegółowego zaprojektowania. Nie należy opierać go wyłącznie na
kontroli w interfejsie.

## 6. Synchronizacja wyników

### 6.1. Zasada ogólna

Firebase Realtime Database będzie przechowywać wspólne dane meczu. Każdy
telefon subskrybuje zmiany dotyczące meczu i otrzymuje aktualizacje bez
ręcznego odświeżania.

-   Stół 1 zapisuje wyłącznie swoje wyniki.
-   Stół 2 zapisuje wyłącznie swoje wyniki.
-   Zapis wyniku na jednym telefonie powoduje przesłanie zmiany do
    Firebase.
-   Drugi telefon otrzymuje aktualizację automatycznie.
-   Dane lokalne nadal są zachowywane na urządzeniu.

### 6.2. Proponowany logiczny model danych

Poniższy zapis jest modelem koncepcyjnym; dokładna struktura Firebase
zostanie dopracowana podczas implementacji.

``` text
communities/
  {communityId}/
    matches/
      {matchId}/
        info/
          status
          teamA
          teamB
          boardsCount
          vpScale

        tables/
          table1/
            boards/
              {boardNumber}/
                result
                updatedAt
                updatedBy

          table2/
            boards/
              {boardNumber}/
                result
                updatedAt
                updatedBy
```

Dane powinny być zorganizowane tak, aby można było ograniczyć
uprawnienia do konkretnego meczu i konkretnego stołu.

### 6.3. Ochrona przed konfliktami

Każdy zapis wyniku powinien zawierać odpowiednie metadane, np.:

-   identyfikator rozdania;
-   identyfikator stołu;
-   identyfikator użytkownika;
-   identyfikator urządzenia lub sesji;
-   czas aktualizacji;
-   wersję albo identyfikator zmiany.

Należy zaprojektować obsługę ponawiania zapisu, duplikatów i konfliktów.
Nie wolno bezwarunkowo nadpisywać nowszych danych starszym stanem
lokalnym.

## 7. Widoczność wyników --- zachowanie obecnej logiki

To wymaganie jest kluczowe i musi zostać zachowane.

**Telefon przy danym stole nie pokazuje wyniku drugiego stołu dla
rozdania, dopóki na własnym stole nie zostanie wprowadzone to samo
rozdanie.**

Przykład:

  Rozdanie     Stół 1   Stół 2 Widok stołu 1
  ---------- -------- -------- ---------------
  1               420     brak 420
  2              -100      -50 oba wyniki
  3               620     brak 620
  4               140      170 oba wyniki

Zasady:

-   Jeśli własny stół nie ma jeszcze wyniku rozdania, wynik drugiego
    stołu nie jest pokazywany.
-   Jeśli własny stół ma wynik, a drugi jeszcze nie, pokazywany jest
    wyłącznie wynik własnego stołu.
-   Jeśli oba stoły mają wyniki tego samego rozdania, można pokazać oba
    wyniki i obliczenia wynikające z porównania.
-   Ta sama zasada obowiązuje niezależnie od tego, który telefon jest
    używany.

**Ważne:** jeżeli wymóg oznacza rzeczywistą poufność, a nie tylko
ukrycie wartości w interfejsie, trzeba zaprojektować także kontrolę
odczytu po stronie Firebase. Samo ukrycie wyniku w JavaScript nie chroni
przed odczytaniem go z bazy przez zmodyfikowanego klienta. Należy
sprawdzić, czy reguły Firebase mogą bezpiecznie egzekwować tę zasadę
przy przyjętym modelu danych. W razie potrzeby trzeba rozdzielić dane
własnego stołu i dane udostępniane po spełnieniu warunku.

## 8. Działanie offline i zachowanie dotychczasowego mechanizmu

Aplikacja ma nadal być użyteczna bez internetu.

-   Lokalny zapis wyników pozostaje dostępny.
-   Brak połączenia z Firebase nie powinien blokować wprowadzania
    wyników.
-   Zmiany oczekujące na synchronizację powinny być oznaczane jako
    lokalne/niezsynchronizowane.
-   Po odzyskaniu połączenia aplikacja próbuje wysłać oczekujące zmiany.
-   Należy unikać automatycznego nadpisywania nowszych wyników.
-   Dotychczasowy mechanizm QR lub eksportu/importu danych pozostaje
    jako rozwiązanie awaryjne.

Trzeba osobno zaprojektować kolejkę zmian offline i strategię
rozwiązywania konfliktów. Nie należy zakładać, że samo włączenie offline
persistence Firebase rozwiąże wszystkie konflikty pomiędzy lokalnym
`localStorage` i danymi zdalnymi.

## 9. Podział odpowiedzialności w aplikacji

Docelowo warto oddzielić logikę gry od mechanizmów przechowywania,
logowania i synchronizacji.

Proponowany podział logiczny:

  -----------------------------------------------------------------------
  Moduł                               Odpowiedzialność
  ----------------------------------- -----------------------------------
  `store.js`                          Lokalne przechowywanie danych i
                                      dostęp do stanu aplikacji

  `sync.js`                           Synchronizacja meczu z Firebase

  `auth.js`                           Logowanie Google i stan
                                      uwierzytelnienia

  `community.js`                      Wybór społeczności i konfiguracja
                                      połączenia

  `match.js`                          Tworzenie meczu, dołączanie i
                                      przypisanie stołów

  istniejąca logika gry               Punktacja, obliczenia i zasady
                                      brydżowe
  -----------------------------------------------------------------------

Nazwy plików są propozycją. Przed zmianami należy sprawdzić rzeczywistą
strukturę repozytorium i dopasować podział do istniejącego kodu.

## 10. Plan wdrożenia

1.  **Audyt obecnego repozytorium** --- potwierdzenie sposobu
    przechowywania danych, struktury meczu, formatu QR i logiki
    widoczności wyników.
2.  **Projekt schematu Firebase** --- struktura społeczności, meczów,
    stołów i rozdań.
3.  **Projekt uwierzytelniania** --- Google Authentication i wybór
    społeczności.
4.  **Reguły bezpieczeństwa** --- testy dostępu, przypisania stołów i
    widoczności wyników.
5.  **Tworzenie i dołączanie do meczu** --- QR z identyfikatorem meczu i
    bezpiecznym mechanizmem dołączenia.
6.  **Synchronizacja online** --- przesyłanie i odbieranie wyników.
7.  **Obsługa offline i konfliktów** --- kolejka zmian i ponawianie
    synchronizacji.
8.  **Testy dwóch telefonów** --- oba stoły, różne kolejności wpisywania
    wyników, utrata internetu, ponowne połączenie, ponowne dołączenie i
    próby niedozwolonego dostępu.
9.  **Wdrożenie etapowe** --- najpierw testowa społeczność Firebase,
    następnie konfiguracja produkcyjna.

## 11. Kryteria akceptacji

Rozwiązanie można uznać za gotowe, gdy:

-   [ ] Aplikację nadal można uruchomić z GitHub Pages i zainstalować
    jako PWA.
-   [ ] Dotychczasowa lokalna funkcjonalność działa bez Firebase.
-   [ ] Użytkownik może wybrać społeczność za pomocą jej klucza.
-   [ ] Użytkownik może zalogować się przez Google.
-   [ ] Dwie niezależne społeczności nie mają dostępu do swoich danych.
-   [ ] Użytkownik może utworzyć mecz i udostępnić go przez QR.
-   [ ] Drugi telefon może dołączyć do meczu jako drugi stół.
-   [ ] Każdy telefon zapisuje wyniki wyłącznie swojego stołu.
-   [ ] Wyniki synchronizują się automatycznie.
-   [ ] Wynik drugiego stołu nie jest widoczny przed wprowadzeniem
    wyniku tego samego rozdania na własnym stole.
-   [ ] Niedozwolone odczyty i zapisy są blokowane przez Firebase
    Security Rules.
-   [ ] Utrata internetu nie powoduje utraty lokalnie wprowadzonych
    wyników.
-   [ ] Po odzyskaniu internetu synchronizacja jest wznawiana bez
    niekontrolowanego nadpisywania danych.
-   [ ] Dotychczasowy mechanizm QR/importu pozostaje dostępny jako
    awaryjny sposób wymiany danych.
-   [ ] Zużycie Firebase można monitorować, a reguły i limity są
    sprawdzone przed uruchomieniem produkcyjnym.

## 12. Decyzje pozostawione do dopracowania

Poniższe kwestie nie są jeszcze ostatecznie rozstrzygnięte:

1.  Dokładny format klucza społeczności i sposób przechowywania katalogu
    konfiguracji społeczności.
2.  Czy konfiguracje społeczności będą wbudowane w aplikację, pobierane
    z katalogu, czy przekazywane w linku zaproszenia.
3.  Dokładny mechanizm rotacji klucza społeczności.
4.  Sposób bezpiecznego zajmowania roli stołu i odzyskiwania jej po
    utracie urządzenia.
5.  Czy dołączenie przez QR będzie jednorazowe, czasowe czy możliwe
    wielokrotnie.
6.  Dokładny model egzekwowania poufności wyników drugiego stołu po
    stronie Firebase.
7.  Strategia konfliktów przy równoczesnych lub offline'owych zmianach.
8.  Aktualne limity Firebase i sposób monitorowania zużycia.

------------------------------------------------------------------------

## Podsumowanie

Bridge Counter pozostaje publiczną aplikacją PWA. Synchronizacja online
jest opcjonalnym rozszerzeniem opartym na Firebase Realtime Database.
Każda społeczność ma własny projekt Firebase i własny klucz
społeczności. Użytkownicy logują się przez Google, a dostęp do danych
jest kontrolowany przez reguły Firebase.

Mecz jest wspólną przestrzenią pracy dwóch telefonów: po jednym na każdy
stół. Drugi stół dołącza przez QR. Wyniki synchronizują się
automatycznie, ale dotychczasowa zasada widoczności pozostaje
niezmieniona: wynik drugiego stołu jest udostępniany dopiero po
rozegraniu tego samego rozdania na własnym stole.

Najważniejsza zasada implementacyjna: **nie przebudowywać logiki
brydżowej bez potrzeby --- dodać bezpieczną warstwę uwierzytelniania,
społeczności i synchronizacji wokół istniejącej aplikacji.**
