/* Bridge Counter V2 – minimal i18n (PL/EN) */

const I18N = {
  pl: {
    'lang.pl': 'Polski',
    'lang.en': 'English',
    'lang.label': 'Język',
    'lang.aria': 'Język: Polski',

    'common.appName': 'ePierniczek',
    'common.home': 'Strona główna',
    'common.close': 'Zamknij',
    'common.back': 'Wstecz',
    'common.next': 'Dalej',
    'common.teamA': 'Drużyna A',
    'common.teamB': 'Drużyna B',
    'common.ns': 'NS',
    'common.ew': 'EW',
    'common.dealer': 'Rozd.',
    'common.vul': 'Zał.',
    'common.none': '—',
    'common.vs': ' vs ',
    'common.board': 'Rozdanie',
    'common.vp': 'VP',
    'common.imp': 'IMP',
    'common.sum': 'SUMA',
    'common.save': 'Zapisz',
    'common.cancel': 'Anuluj',
    'common.boards': 'rozdania',
    'common.boardsOf': 'rozdania',

    'home.title': 'ePierniczek — Your Mobile BridgeMate',
    'home.eyebrow': 'Your Mobile BridgeMate',
    'home.chooseAction': 'Wybierz działanie',
    'home.welcomeDesc': 'Wznowienie istniejącej gry, dołączenie lub rozpoczęcie nowej rozgrywki',
    'home.continueMatch': 'Kontynuuj mecz',
    'home.continue': 'Kontynuuj',
    'home.proceedNewGame': 'Rozpocznij nową grę',
    'home.guideAlt': 'Schemat meczu na dwóch stołach',
    'home.guideTitle': 'Jak działa mecz na dwóch stołach?',
    'home.guideDesc': 'Dwa stoły, dwa telefony, jeden wspólny wynik.',
    'home.joinQr': 'QR dołączenia',
    'home.joinQrAria': 'QR dołączenia: kierunek od Stołu 1 do Stołu 2',
    'home.table1Role': 'Stół 1 – Organizator',
    'home.table2Role': 'Stół 2 – Drugi stół',
    'home.t1s1': 'Zakłada nowy mecz.',
    'home.t1s2': 'Wyświetla QR dołączenia dla drugiego stołu.',
    'home.t1s3': 'Rozgrywa rozdania i zapisuje swoje wyniki.',
    'home.t1s4': 'Skanuje QR wyników otrzymany od Stołu 2.',
    'home.t1s5': 'Importuje wyniki drugiego stołu.',
    'home.t1s6': 'Otrzymuje wspólną tabelę wyników i zwycięzcę.',
    'home.t2s1': 'Skanuje QR dołączenia otrzymany od Stołu 1.',
    'home.t2s2': 'Dołącza do tego samego meczu.',
    'home.t2s3': 'Rozgrywa te same rozdania i zapisuje swoje wyniki.',
    'home.t2s4': 'Generuje i pokazuje QR z wynikami.',
    'home.t2s5': 'Przekazuje QR wyników do zeskanowania przez Stół 1.',
    'home.sharedDealsAria': 'Rozgrywane rozdania',
    'home.sharedDealsTitle': 'Oba stoły rozgrywają te same rozdania.',
    'home.sharedDealsDesc': 'Każdy zapisuje wyniki na swoim telefonie.',
    'home.resultsQr': 'QR wyników',
    'home.resultsQrAria': 'QR wyników: kierunek od Stołu 2 do Stołu 1',
    'home.finalAria': 'Wspólna tabela wyników',
    'home.finalTitle': 'Po imporcie wyniki spotykają się w jednym miejscu.',
    'home.finalDesc': 'ePierniczek łączy oba zapisy, oblicza IMP i prezentuje końcową tabelę oraz zwycięzcę.',
    'home.newGameAria': 'Nowa gra',
    'home.newMatch': 'Nowy mecz',
    'home.newMatchDesc': 'Mecz na dwóch stołach, IMP i VP',
    'home.newMilton': 'Nowa sesja Milton',
    'home.newMiltonDesc': 'Rozgrywka jednostołowa z tabelą oczekiwanego zapisu.',
    'home.joinMatch': 'Dołącz do meczu',
    'home.joinMatchDesc': 'Skanuj kod QR lub wklej kod dołączenia dla Stół 2.',
    'home.startedAt': 'Rozpoczęto {date}',
    'home.meta': '{names} · rozdanie {board}/{max}',
    'home.newMatchWarningTitle': 'Nowy mecz — uwaga',
    'home.newMiltonWarningTitle': 'Nowa sesja Milton — uwaga',
    'home.newMatchWarning': 'Rozpoczęcie nowego meczu usunie zapisane rozdania, wyniki i ustawienia poprzedniej gry na tym urządzeniu. Czy chcesz kontynuować, czy anulować?',
    'home.newMiltonWarning': 'Rozpoczęcie nowej sesji Milton usunie zapisane rozdania i wyniki poprzedniej sesji na tym urządzeniu. Czy chcesz kontynuować, czy anulować?',

    'newMatch.title': 'Nowy mecz',
    'newMatch.pageTitle': 'ePierniczek — Nowy mecz',
    'newMatch.configTitle': 'Nowy mecz — Konfiguracja',
    'newMatch.configDesc': 'Podaj parametry nowej rozgrywki. Drużyna A/B, liczba rozdań i skala VP.',
    'newMatch.teamA': 'Drużyna A',
    'newMatch.teamB': 'Drużyna B',
    'newMatch.boardsCount': 'Liczba rozdań',
    'newMatch.vpScale': 'Skala VP',
    'newMatch.vp20': '20 VP (8 rozdań)',
    'newMatch.vp30': '30 VP',
    'newMatch.joinTitle': 'Dołączenie drugiego stołu (QR)',
    'newMatch.joinDesc': 'Drugi stół musi zeskanować poniżej kod QR, aby dołączyć do meczu jako Stół 2.',
    'newMatch.startMatch': 'Rozpocznij mecz',

    'entry.pageTitle': 'ePierniczek — Wpis wyniku',
    'entry.title': 'Wpis wyniku',
    'entry.matchData': 'Dane meczu',
    'entry.noActiveMatch': 'Brak aktywnego meczu',
    'entry.noActiveMatchDesc': 'Najpierw założyć mecz na ekranie startowym lub zaimportować istniejący.',
    'entry.activeMatch': 'Aktywny mecz',
    'entry.matchLabel': 'Mecz {id}',
    'entry.vulnerable': 'Po partii',
    'entry.dealer': 'Rozdający',
    'entry.boardNav': 'Board {board}/{max}',
    'entry.selectBoard': 'Wybierz rozdanie',
    'entry.previous': 'Poprzednie',
    'entry.next': 'Następne',
    'entry.entryTitle': 'Wpis wyniku',
    'entry.hintDefault': 'Wybierz kontrakt i rezultat.',
    'entry.hintFill': 'Uzupełnij kontrakt i wynik',
    'entry.level': 'Poziom',
    'entry.strain': 'Miano',
    'entry.double': 'Kontra',
    'entry.declarer': 'Rozgrywał',
    'entry.result': 'Wynik',
    'entry.noDouble': 'bez',
    'entry.scoreNs': 'Zapis (NS)',
    'entry.saveNext': 'Zapisz i następne',
    'entry.confirmTitle': 'Potwierdź zapis',
    'entry.confirmMessage': 'Czy na pewno chcesz zapisać ten kontrakt i wynik?',
    'entry.confirmClose': 'Zamknij okno',
    'entry.confirmReject': 'Odrzuć',
    'entry.confirmAccept': 'Zaakceptuj',
    'entry.confirmScoreLabel': 'Zapis strony rozgrywającej',
    'entry.tricksFewer': 'O jedną lewę mniej',
    'entry.tricksMore': 'O jedną lewę więcej',
    'entry.selectedLevel': 'Wybrano poziom.',
    'entry.selectedStrain': 'Wybrano miano.',
    'entry.selectedDouble': 'Wybrano kontrę.',
    'entry.selectedDeclarer': 'Wybrano rozgrywającego.',
    'entry.selectedResult': 'Wybrano wynik.',
    'entry.saved': 'Zapisano rozdanie {board}.',
    'entry.asContract': 'zgodnie z kontraktem',
    'entry.tricksTaken': 'wziął {result}',
    'entry.resultMissing': 'rezultat —',

    'match.pageTitle': 'ePierniczek — Dane meczu',
    'match.title': 'Dane meczu',
    'match.backToEntry': 'Wpis wyników',
    'match.backShort': 'Wpis',
    'match.noActive': 'Brak aktywnego meczu',
    'match.start': 'Start',
    'match.teamA': 'Drużyna A',
    'match.teamB': 'Drużyna B',
    'match.boardsPlayed': '{played} / {total} rozdań',
    'match.diff': 'Różnica: {diff} IMP dla {team}',
    'match.totalImp': 'Razem IMP',
    'match.players': 'Zawodnicy',
    'match.playersDesc': 'Każdy stół zarządza swoimi własnymi zawodnikami.',
    'match.table1': 'Stół 1',
    'match.table2': 'Stół 2',
    'match.deals': 'Rozdania',
    'match.dealsDesc': 'Wyniki rozdań na obu stołach oraz różnica IMP.',
    'match.exchangeTitle': 'Wymiana wyników i dołączenie',
    'match.shareQr': 'Udostępnij QR wyników',
    'match.showJoinQr': 'Pokaż QR dołączenia',
    'match.importQr': 'Importuj QR wyników drugiego stołu',
    'match.shareResults': 'Udostępnij wyniki meczu',
    'match.shareTextTitle': 'Udostępnij wyniki',
    'match.shareTextDesc': 'Skopiuj tekst i wklej do WhatsApp.',
    'match.shareTextLabel': 'Tekst do udostępnienia',
    'match.shareDate': 'Data:',
    'match.noMatchFirst': 'Brak aktywnego meczu – najpierw założyć mecz.',
    'match.noSavedDeals': 'Brak zapisanych rozdania – najpierw wpisz kontrakty w Widoku/Wpis.',
    'match.qrError': 'Nie udało się wygenerować QR ({error}). Użyj kodu tekstowego poniżej.',
    'match.scannerUnavailable': 'Skaner niedostępny – wklej kod JSON poniżej',
    'match.shareOnlyDuplicate': 'Udostępnianie tylko dla meczu Duplicate.',
    'match.importNoData': 'Brak danych wyników.',
    'match.importOtherMatch': 'Ten kod pochodzi z innego meczu ({id}). Zaimportować mimo to?',
    'match.importSuccess': 'Pomyślnie zaimportowano wyniki ze Stołu {table}.',

    'milton.pageTitle': 'ePierniczek — Milton',
    'milton.title': 'Sesja Milton',
    'milton.settings': 'Ustawienia par',
    'milton.settingsDesc': 'Zapis miltonowy: wynik porównywany z tabelą oczekiwaną dla liczby PC. Różnica przeliczana na IMP.',
    'milton.pairNs': 'Para NS',
    'milton.pairEw': 'Para EW',
    'milton.result': 'Wynik',
    'milton.balanceZero': 'Saldo: 0 IMP',
    'milton.balance': 'Saldo: {leader} +{diff} IMP',
    'milton.registerTitle': 'Zarejestruj kolejne rozdanie',
    'milton.registerDesc': 'Wpisz liczbę PC pary NS i kontrakt. Numer rozdania, założenia i rozdający są przypisywane automatycznie.',
    'milton.hcpLabel': 'PC pary NS',
    'milton.level': 'Poziom kontraktu',
    'milton.strain': 'Miano',
    'milton.double': 'Kontra / rekontra',
    'milton.declarer': 'Rozgrywający',
    'milton.resultLabel': 'Wynik',
    'milton.registerBtn': 'Zarejestruj rozdanie',
    'milton.deals': 'Rozdania',
    'milton.dealsDesc': 'Zarejestrowane rozdania. Założenia i rozdający wynikają z automatycznego numeru pudełka; oczekiwany zapis liczony jest dla NS.',
    'milton.expectedNs': 'Oczekiwany (NS)',
    'milton.contract': 'Kontrakt',
    'milton.scoreNs': 'Zapis NS',
    'milton.diff': 'Różnica',
    'milton.impNs': 'IMP NS',
    'milton.impEw': 'IMP EW',
    'milton.refTitle': 'Tabela miltonowa (oczekiwany zapis)',
    'milton.refPre': 'Przed partią',
    'milton.refPost': 'Po partii',
    'milton.refNote': 'Tabela wg powszechnie stosowanego zapisu miltonowego (20–40 PC). „Po partii” = strona NS w założeniach.',
    'milton.hcpRequired': 'Enter NS high card points (PC) as a value from 0 to 40.',
    'milton.levelRequired': 'Choose PASS or a contract level.',
    'milton.contractRequired': 'Complete the contract (strain and declarer) or choose PASS.',
    'milton.resultRequired': 'Select a result for the played contract.',
    'milton.registered': 'Rozdanie {board} zarejestrowane.',
    'milton.dealerLabel': 'Rozdający',

    'scan.joinTitle': 'Dołącz do meczu',
    'scan.joinDesc': 'Zeskanuj QR od założyciela meczu albo wklej kod JSON. Dołączysz jako Stół 2.',
    'scan.joinAction': 'Dołącz',
    'scan.importTitle': 'Importuj wyniki drugiego stołu',
    'scan.importDesc': 'Zeskanuj QR / wklej kod JSON / wczytaj plik z wynikami drugiego stołu.',
    'scan.importAction': 'Zaimportuj',
    'scan.startCamera': 'Uruchom kamerę',
    'scan.stop': 'Stop',
    'scan.loadJson': 'Wczytaj plik JSON',
    'scan.codeJson': 'Kod / JSON',
    'scan.placeholder': 'Wklej tutaj kod JSON...',
    'scan.apply': 'Zastosuj',
    'scan.startingCamera': 'Uruchamiam kamerę...',
    'scan.pointCamera': 'Skieruj kamerę na kod QR.',
    'scan.cameraError': 'Nie udało się uruchomić kamery. Użyj wklejenia kodu lub pliku JSON.',
    'scan.noCamera': 'Brak dostępu do kamery.',
    'scan.readQr': 'Odczytano kod QR.',
    'scan.noScanner': 'Brak biblioteki skanera. Wklej kod JSON ręcznie.',
    'scan.fileLoaded': 'Wczytano plik: {name}',
    'scan.empty': 'Pusty kod.',
    'scan.invalidFormat': 'Nieprawidłowy format.',
    'scan.unknownFormat': 'Nieznany format kodu.',
    'scan.wrongMode': 'To jest kod dołączania — użyj okna „Dołącz do meczu” zamiast importu wyników.',
    'scan.errorPrefix': 'Błąd: {message}',
    'scan.joined': 'Dołączono do meczu {id} jako Stół 2.',
    'save.error.quotaspace': 'Brak miejsca w pamięci urządzenia na zapisanie danych.',
    'save.error.security': 'Nie można zapisać danych: localStorage jest zablokowany.',
    'save.error.generic': 'Nie udało się zapisać danych.',
    'load.recovery': 'Odzyskano dane z kopii zapasowej.',
    'load.failure': 'Nie udało się odzyskać danych, rozpoczęto od nowa.',
  },
  en: {
    'lang.pl': 'Polski',
    'lang.en': 'English',
    'lang.label': 'Language',
    'lang.aria': 'Language: English',

    'common.appName': 'ePierniczek',
    'common.home': 'Home',
    'common.close': 'Close',
    'common.back': 'Back',
    'common.next': 'Next',
    'common.teamA': 'Team A',
    'common.teamB': 'Team B',
    'common.ns': 'NS',
    'common.ew': 'EW',
    'common.dealer': 'Dealer',
    'common.vul': 'Vul.',
    'common.none': '—',
    'common.vs': ' vs ',
    'common.board': 'Board',
    'common.vp': 'VP',
    'common.imp': 'IMP',
    'common.sum': 'TOTAL',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.boards': 'boards',
    'common.boardsOf': 'boards',

    'home.title': 'ePierniczek — Your Mobile BridgeMate',
    'home.eyebrow': 'Your Mobile BridgeMate',
    'home.chooseAction': 'Choose an action',
    'home.welcomeDesc': 'Resume an existing game, join one, or start a new session',
    'home.continueMatch': 'Continue match',
    'home.continue': 'Continue',
    'home.proceedNewGame': 'Start new game',
    'home.guideAlt': 'Diagram of a two-table match',
    'home.guideTitle': 'How does a two-table match work?',
    'home.guideDesc': 'Two tables, two phones, one shared result.',
    'home.joinQr': 'Join QR',
    'home.joinQrAria': 'Join QR: direction from Table 1 to Table 2',
    'home.table1Role': 'Table 1 – Organizer',
    'home.table2Role': 'Table 2 – Second table',
    'home.t1s1': 'Creates a new match.',
    'home.t1s2': 'Shows the join QR for the second table.',
    'home.t1s3': 'Plays the boards and records its results.',
    'home.t1s4': 'Scans the results QR received from Table 2.',
    'home.t1s5': 'Imports the other table’s results.',
    'home.t1s6': 'Gets the combined results table and the winner.',
    'home.t2s1': 'Scans the join QR received from Table 1.',
    'home.t2s2': 'Joins the same match.',
    'home.t2s3': 'Plays the same boards and records its results.',
    'home.t2s4': 'Generates and shows the results QR.',
    'home.t2s5': 'Passes the results QR to be scanned by Table 1.',
    'home.sharedDealsAria': 'Boards played',
    'home.sharedDealsTitle': 'Both tables play the same boards.',
    'home.sharedDealsDesc': 'Each records results on its own phone.',
    'home.resultsQr': 'Results QR',
    'home.resultsQrAria': 'Results QR: direction from Table 2 to Table 1',
    'home.finalAria': 'Combined results table',
    'home.finalTitle': 'After import, the results meet in one place.',
    'home.finalDesc': 'ePierniczek combines both records, calculates IMPs, and shows the final table and the winner.',
    'home.newGameAria': 'New game',
    'home.newMatch': 'New match',
    'home.newMatchDesc': 'A two-table match with IMPs and VPs',
    'home.newMilton': 'New Milton session',
    'home.newMiltonDesc': 'Single-table play with an expected-score table.',
    'home.joinMatch': 'Join a match',
    'home.joinMatchDesc': 'Scan a QR code or paste a join code for Table 2.',
    'home.startedAt': 'Started {date}',
    'home.meta': '{names} · board {board}/{max}',
    'home.newMatchWarningTitle': 'New match — warning',
    'home.newMiltonWarningTitle': 'New Milton session — warning',
    'home.newMatchWarning': 'Starting a new match will remove saved boards, results, and settings from the previous game on this device. Do you want to continue or cancel?',
    'home.newMiltonWarning': 'Starting a new Milton session will remove saved boards and results from the previous session on this device. Do you want to continue or cancel?',

    'newMatch.title': 'New match',
    'newMatch.pageTitle': 'ePierniczek — New match',
    'newMatch.configTitle': 'New match — Setup',
    'newMatch.configDesc': 'Enter the settings for the new game. Team A/B, number of boards, and VP scale.',
    'newMatch.teamA': 'Team A',
    'newMatch.teamB': 'Team B',
    'newMatch.boardsCount': 'Number of boards',
    'newMatch.vpScale': 'VP scale',
    'newMatch.vp20': '20 VP (8 boards)',
    'newMatch.vp30': '30 VP',
    'newMatch.joinTitle': 'Add the second table (QR)',
    'newMatch.joinDesc': 'The second table must scan the QR code below to join the match as Table 2.',
    'newMatch.startMatch': 'Start match',

    'entry.pageTitle': 'ePierniczek — Enter result',
    'entry.title': 'Enter result',
    'entry.matchData': 'Match details',
    'entry.noActiveMatch': 'No active match',
    'entry.noActiveMatchDesc': 'First create a match on the home screen or import an existing one.',
    'entry.activeMatch': 'Active match',
    'entry.matchLabel': 'Match {id}',
    'entry.vulnerable': 'Vulnerable',
    'entry.dealer': 'Dealer',
    'entry.boardNav': 'Board {board}/{max}',
    'entry.selectBoard': 'Choose board',
    'entry.previous': 'Previous',
    'entry.next': 'Next',
    'entry.entryTitle': 'Enter result',
    'entry.hintDefault': 'Choose a contract and result.',
    'entry.hintFill': 'Complete the contract and result',
    'entry.level': 'Level',
    'entry.strain': 'Strain',
    'entry.double': 'Double',
    'entry.declarer': 'Declarer',
    'entry.result': 'Result',
    'entry.noDouble': 'none',
    'entry.scoreNs': 'Score (NS)',
    'entry.saveNext': 'Save and next',
    'entry.confirmTitle': 'Confirm save',
    'entry.confirmMessage': 'Are you sure you want to save this contract and result?',
    'entry.confirmClose': 'Close dialog',
    'entry.confirmReject': 'Discard',
    'entry.confirmAccept': 'Accept',
    'entry.confirmScoreLabel': 'Declarer side score',
    'entry.tricksFewer': 'One trick fewer',
    'entry.tricksMore': 'One trick more',
    'entry.selectedLevel': 'Level selected.',
    'entry.selectedStrain': 'Strain selected.',
    'entry.selectedDouble': 'Double selected.',
    'entry.selectedDeclarer': 'Declarer selected.',
    'entry.selectedResult': 'Result selected.',
    'entry.saved': 'Board {board} saved.',
    'entry.asContract': 'made as contracted',
    'entry.tricksTaken': 'made {result}',
    'entry.resultMissing': 'result —',

    'match.pageTitle': 'ePierniczek — Match details',
    'match.title': 'Match details',
    'match.backToEntry': 'Enter results',
    'match.backShort': 'Entry',
    'match.noActive': 'No active match',
    'match.start': 'Start',
    'match.teamA': 'Team A',
    'match.teamB': 'Team B',
    'match.boardsPlayed': '{played} / {total} boards',
    'match.diff': 'Difference: {diff} IMP for {team}',
    'match.totalImp': 'Total IMP',
    'match.players': 'Players',
    'match.playersDesc': 'Each table manages its own players.',
    'match.table1': 'Table 1',
    'match.table2': 'Table 2',
    'match.deals': 'Boards',
    'match.dealsDesc': 'Board results at both tables and the IMP difference.',
    'match.exchangeTitle': 'Results exchange and joining',
    'match.shareQr': 'Share results QR',
    'match.showJoinQr': 'Show join QR',
    'match.importQr': 'Import other table results QR',
    'match.shareResults': 'Share match results',
    'match.shareTextTitle': 'Share results',
    'match.shareTextDesc': 'Copy the text and paste it into WhatsApp.',
    'match.shareTextLabel': 'Text to share',
    'match.shareDate': 'Date:',
    'match.noMatchFirst': 'No active match – create a match first.',
    'match.noSavedDeals': 'No saved boards – enter contracts in the Entry view first.',
    'match.qrError': 'Could not generate QR ({error}). Use the text code below.',
    'match.scannerUnavailable': 'Scanner unavailable – paste the JSON code below',
    'match.shareOnlyDuplicate': 'Sharing is only available for Duplicate matches.',
    'match.importNoData': 'No results data found.',
    'match.importOtherMatch': 'This code comes from a different match ({id}). Import anyway?',
    'match.importSuccess': 'Successfully imported results from Table {table}.',

    'milton.pageTitle': 'ePierniczek — Milton',
    'milton.title': 'Milton session',
    'milton.settings': 'Pair settings',
    'milton.settingsDesc': 'Milton scoring: the result is compared with the expected score for the NS HCP count. The difference is converted to IMPs.',
    'milton.pairNs': 'NS pair',
    'milton.pairEw': 'EW pair',
    'milton.result': 'Result',
    'milton.balanceZero': 'Balance: 0 IMP',
    'milton.balance': 'Balance: {leader} +{diff} IMP',
    'milton.registerTitle': 'Register next deal',
    'milton.registerDesc': 'Enter the NS high card points and contract. The deal number, vulnerability and dealer are assigned automatically.',
    'milton.hcpLabel': 'NS High Card Points (HCP)',
    'milton.level': 'Contract level',
    'milton.strain': 'Strain',
    'milton.double': 'Double / redouble',
    'milton.declarer': 'Declarer',
    'milton.resultLabel': 'Result',
    'milton.registerBtn': 'Register deal',
    'milton.deals': 'Boards',
    'milton.dealsDesc': 'Registered boards. Vulnerability and dealer come from the automatic board number; the expected score is calculated for NS.',
    'milton.expectedNs': 'Expected (NS)',
    'milton.contract': 'Contract',
    'milton.scoreNs': 'NS score',
    'milton.diff': 'Difference',
    'milton.impNs': 'NS IMP',
    'milton.impEw': 'EW IMP',
    'milton.refTitle': 'Milton table (expected score)',
    'milton.refPre': 'Not vulnerable',
    'milton.refPost': 'Vulnerable',
    'milton.refNote': 'Table based on the commonly used Milton scoring (20–40 HCP). “Vulnerable” = NS side vulnerable.',
    'milton.hcpRequired': 'Enter NS high card points (HCP) as a value from 0 to 40.',
    'milton.levelRequired': 'Choose PASS or a contract level.',
    'milton.contractRequired': 'Complete the contract (strain and declarer) or choose PASS.',
    'milton.resultRequired': 'Select a result for the played contract.',
    'milton.registered': 'Board {board} registered.',
    'milton.dealerLabel': 'Dealer',

    'scan.joinTitle': 'Join a match',
    'scan.joinDesc': 'Scan the QR code from the match creator or paste the JSON code. You will join as Table 2.',
    'scan.joinAction': 'Join',
    'scan.importTitle': 'Import other table results',
    'scan.importDesc': 'Scan a QR code / paste JSON / load a file with the other table\'s results.',
    'scan.importAction': 'Import',
    'scan.startCamera': 'Start camera',
    'scan.stop': 'Stop',
    'scan.loadJson': 'Load JSON file',
    'scan.codeJson': 'Code / JSON',
    'scan.placeholder': 'Paste JSON code here...',
    'scan.apply': 'Apply',
    'scan.startingCamera': 'Starting camera...',
    'scan.pointCamera': 'Point the camera at the QR code.',
    'scan.cameraError': 'Could not start the camera. Paste the code or load a JSON file instead.',
    'scan.noCamera': 'Camera access is not available.',
    'scan.readQr': 'QR code read.',
    'scan.noScanner': 'Scanner library is missing. Paste the JSON code manually.',
    'scan.fileLoaded': 'File loaded: {name}',
    'scan.empty': 'Empty code.',
    'scan.invalidFormat': 'Invalid format.',
    'scan.unknownFormat': 'Unknown code format.',
    'scan.wrongMode': 'This is a join code — use "Join a match" instead of importing results.',
    'scan.errorPrefix': 'Error: {message}',
    'scan.joined': 'Joined match {id} as Table 2.',
    'save.error.quotaspace': 'Not enough storage space to save data.',
    'save.error.security': 'Cannot save data: localStorage is blocked.',
    'save.error.generic': 'Failed to save data.',
    'load.recovery': 'Data recovered from backup.',
    'load.failure': 'Could not recover data, starting fresh.',
  }
};

function getLang() {
  const lang = state && state.ui && state.ui.lang;
  return lang === 'en' ? 'en' : 'pl';
}

function t(key, vars) {
  const lang = getLang();
  const dict = I18N[lang] || I18N.pl;
  let out = dict[key];
  if (out === undefined) out = (I18N.pl && I18N.pl[key]);
  if (out === undefined) out = key;
  if (vars && typeof out === 'string') {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}

function setLang(lang) {
  if (!state || !state.ui) return;
  state.ui.lang = lang === 'en' ? 'en' : 'pl';
  saveState();
  applyTranslations(document);
}

function applyTranslations(root) {
  const scope = root || document;
  const lang = getLang();
  document.documentElement.lang = lang;

  scope.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key);
  });
  scope.querySelectorAll('[data-i18n-html]').forEach((node) => {
    const key = node.getAttribute('data-i18n-html');
    if (key) node.innerHTML = t(key);
  });
  scope.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key) node.setAttribute('placeholder', t(key));
  });
  scope.querySelectorAll('[data-i18n-title]').forEach((node) => {
    const key = node.getAttribute('data-i18n-title');
    if (key) node.setAttribute('title', t(key));
  });
  scope.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    const key = node.getAttribute('data-i18n-aria-label');
    if (key) node.setAttribute('aria-label', t(key));
  });
  scope.querySelectorAll('[data-i18n-value]').forEach((node) => {
    const key = node.getAttribute('data-i18n-value');
    if (key) node.value = t(key);
  });

  const titleKey = scope.querySelector('[data-i18n-document-title]');
  if (titleKey) {
    const key = titleKey.getAttribute('data-i18n-document-title');
    if (key) document.title = t(key);
  }

  syncLangMenu();
}

function syncLangMenu() {
  const lang = getLang();
  const btn = document.getElementById('btn-language');
  if (btn) {
    btn.setAttribute('aria-label', t('lang.aria'));
    btn.setAttribute('title', t('lang.label'));
    const label = btn.querySelector('[data-lang-label]') || btn.querySelector('span');
    if (label) label.textContent = lang.toUpperCase();
    const flag = btn.querySelector('[data-lang-flag]');
    if (flag) flag.textContent = lang === 'en' ? 'EN' : 'PL';
  }
  document.querySelectorAll('.language-option[data-lang]').forEach((opt) => {
    const isActive = opt.getAttribute('data-lang') === lang;
    opt.setAttribute('aria-checked', String(isActive));
    opt.classList.toggle('active', isActive);
  });
}

function initI18n() {
  // Normalize persisted lang (safety when loaded after state)
  if (state && state.ui && !['pl', 'en'].includes(state.ui.lang)) {
    state.ui.lang = 'pl';
  }
  applyTranslations(document);
}
