/**
 * Polish UI translations, keyed by the English source text.
 * Keep `{placeholders}` and inline HTML tags identical to the English key.
 * Track names stay as proper nouns; track subtitles/descriptions live in plMaps.ts.
 */
export const PL: Record<string, string> = {
  // --- Boot & race loaders -------------------------------------------------
  'Loading PodMania': 'Ładowanie PodMania',
  'Igniting twin turbines': 'Odpalanie bliźniaczych turbin',
  'Time Trial': 'Jazda na czas',
  'Loading Track': 'Ładowanie trasy',
  'Preparing track': 'Przygotowywanie trasy',
  'Building track': 'Budowanie trasy',
  'Warming up turbines': 'Rozgrzewanie turbin',

  // --- HUD -----------------------------------------------------------------
  NITRO: 'NITRO',
  COOL: 'CHŁÓD',
  'Hull Integrity': 'Stan kadłuba',
  'Last CP': 'Ostatni PK',
  Restart: 'Restart',
  Menu: 'Menu',
  Mute: 'Wycisz',
  Nitro: 'Nitro',
  'Nitro Boost': 'Dopalacz nitro',
  Coolant: 'Chłodziwo',
  'Engine Coolant': 'Chłodzenie silników',
  CP: 'PK',
  Pause: 'Pauza',
  'Toggle minimal HUD': 'Przełącz minimalny HUD',
  'Enter Fullscreen': 'Pełny ekran',
  'Exit Fullscreen': 'Wyjdź z pełnego ekranu',
  Fullscreen: 'Pełny ekran',
  '⛶ Enable Fullscreen': '⛶ Włącz pełny ekran',
  '⛶ Exit Fullscreen': '⛶ Wyjdź z pełnego ekranu',
  'Normal Canyon': 'Zwykły kanion',
  BEST: 'REKORD',
  'Fullscreen option': 'Opcja pełnego ekranu',
  'Fullscreen Available': 'Dostępny pełny ekran',
  'Tap for full-screen view': 'Dotknij, aby grać na pełnym ekranie',
  Dismiss: 'Zamknij',
  'Dismiss fullscreen prompt': 'Zamknij podpowiedź pełnego ekranu',
  'Left Engine': 'Lewy silnik',
  'Right Engine': 'Prawy silnik',
  Heat: 'Temp.',
  'LAP {lap} / {total}': 'OKR. {lap} / {total}',
  'CP {cp} / {total}': 'PK {cp} / {total}',
  'OVERHEAT {pct}%': 'PRZEGRZANIE {pct}%',
  EMPTY: 'PUSTY',
  'GO!': 'START!',
  'ENGINES ON TO LAND!': 'WŁĄCZ SILNIKI DO LĄDOWANIA!',
  'ENGINES ON NOW — BOOST!': 'SILNIKI TERAZ — BOOST!',
  'CUT BOTH ENGINES ({sec}s)': 'WYŁĄCZ OBA SILNIKI ({sec}s)',
  'FALSE START! +5.0s PENALTY': 'FALSTART! +5,0s KARY',
  'VECTOR BOOST! +{kmh} KM/H': 'WEKTOROWY BOOST! +{kmh} KM/H',
  'DAMPED LANDING': 'MIĘKKIE LĄDOWANIE',
  'HARD IMPACT -{pct}%': 'TWARDE UDERZENIE -{pct}%',
  'ENGINE OVERHEAT -{pct}%': 'PRZEGRZANIE SILNIKA -{pct}%',
  'FINAL LAP! ({lap} / {total})': 'OSTATNIE OKRĄŻENIE! ({lap} / {total})',

  // --- Main menu -----------------------------------------------------------
  Language: 'Język',
  'Twin-turbine podracer time trials across pure dirt canyons, caves & chasm jumps.':
    'Wyścigi na czas dwuturbinowym ścigaczem przez dzikie kaniony, jaskinie i skoki nad przepaściami.',
  'Start Game': 'Rozpocznij grę',
  Leaderboards: 'Rankingi',
  'How to Play': 'Jak grać',
  Updates: 'Aktualizacje',
  Options: 'Opcje',
  'Login with Google': 'Zaloguj przez Google',
  'Signing in…': 'Logowanie…',
  'Sign in to sync your times & compete on leaderboards':
    'Zaloguj się, aby synchronizować czasy i rywalizować w rankingach',
  Pilot: 'Pilot',
  'Total Score: 0': 'Łączny wynik: 0',
  'Total Score: {score}': 'Łączny wynik: {score}',
  'Sign out': 'Wyloguj',
  'Syncing cloud times…': 'Synchronizowanie czasów w chmurze…',
  'Cloud sync blocked by Firestore rules — publish firebase/firestore.rules in Firebase Console.':
    'Synchronizację zablokowały reguły Firestore — opublikuj firebase/firestore.rules w konsoli Firebase.',
  'Firestore database not ready — create Cloud Firestore in Firebase Console.':
    'Baza Firestore nie jest gotowa — utwórz Cloud Firestore w konsoli Firebase.',
  'Offline — cloud times could not be synced yet, so PB was not saved.':
    'Brak połączenia — nie udało się zsynchronizować czasów, więc rekord nie został zapisany.',
  'Cloud leaderboards are not configured yet — set VITE_FIREBASE_* environment variables.':
    'Rankingi w chmurze nie są jeszcze skonfigurowane — ustaw zmienne środowiskowe VITE_FIREBASE_*.',
  'Signed in, but failed to load Google profile.':
    'Zalogowano, ale nie udało się wczytać profilu Google.',
  'Google sign-in cancelled.': 'Anulowano logowanie przez Google.',
  'Redirecting to Google Sign-In…': 'Przekierowywanie do logowania Google…',
  'Popup was blocked and redirect sign-in failed.':
    'Okienko zostało zablokowane, a logowanie przez przekierowanie nie powiodło się.',
  'Google sign-in failed.': 'Logowanie przez Google nie powiodło się.',

  // --- Options -------------------------------------------------------------
  '← Back': '← Wstecz',
  Volume: 'Głośność',
  'SFX Volume': 'Głośność efektów',
  'Music Volume': 'Głośność muzyki',
  'Camera View': 'Widok kamery',
  'Behind the pod': 'Zza ścigacza',
  'Track Version': 'Wersja tras',
  Original: 'Oryginalna',
  Remastered: 'Odświeżona',
  'Remaster available': 'Jest odświeżona wersja',
  'Remastered loads the rebuilt version of outlined tracks. All other tracks stay the same.':
    'Odświeżona wczytuje przebudowaną wersję tras z obwódką. Pozostałe trasy się nie zmieniają.',
  'First person': 'Pierwsza osoba',
  "First person puts you in the pilot's seat, with both engines pulling ahead of you.":
    'Widok z pierwszej osoby sadza cię w fotelu pilota, a oba silniki ciągną cię od przodu.',
  'Keyboard Controls': 'Sterowanie klawiaturą',
  Custom: 'Własne',
  'Reset Defaults': 'Przywróć domyślne',
  'Mod & Utility': 'Moduł i funkcje',
  '100% Thrust': 'Ciąg 100%',
  '70% Thrust': 'Ciąg 70%',
  '30% Thrust': 'Ciąg 30%',
  'Reverse (-30%)': 'Wsteczny (-30%)',
  'Nitro / Coolant': 'Nitro / Chłodziwo',
  'Last Checkpoint': 'Ostatni punkt kontrolny',
  'Restart Run': 'Restart przejazdu',
  'Minimal HUD': 'Minimalny HUD',
  'Toggle Mute': 'Wycisz / włącz dźwięk',
  'Restored default keyboard controls.': 'Przywrócono domyślne sterowanie.',
  'That key cannot be bound. Press another key or Esc.':
    'Tego klawisza nie można przypisać. Naciśnij inny klawisz lub Esc.',
  'Bound {key} (swapped with {other}).': 'Przypisano {key} (zamieniono z: {other}).',
  'Saved {key} to player cookie.': 'Zapisano {key} w ciasteczku gracza.',
  'Press any key to bind, or Esc to cancel.':
    'Naciśnij dowolny klawisz, aby go przypisać, lub Esc, aby anulować.',
  'Press key…': 'Naciśnij klawisz…',
  'Press any key to assign, or Esc to cancel':
    'Naciśnij dowolny klawisz, aby go przypisać, lub Esc, aby anulować',
  'Thrust Level': 'Poziom ciągu',
  'Shared across both engines (-30% to 100%, strictly increasing, top level above 80%).':
    'Wspólne dla obu silników (od -30% do 100%, ściśle rosnące, najwyższy poziom powyżej 80%).',
  'Average Thrust (Multi-Key)': 'Uśredniony ciąg (wiele klawiszy)',
  'Hold 2+ thrust keys on an engine to apply their average thrust (e.g. 100% + 70% = 85%).':
    'Przytrzymaj 2+ klawisze ciągu jednego silnika, aby zastosować ich średnią wartość (np. 100% + 70% = 85%).',
  'Thrust level {slot}': 'Poziom ciągu {slot}',
  'Left {pct}%': 'Lewy {pct}%',
  'Right {pct}%': 'Prawy {pct}%',
  'Average thrust enabled (saved to player cookie).':
    'Włączono uśredniony ciąg (zapisano w ciasteczku gracza).',
  'Average thrust disabled.': 'Wyłączono uśredniony ciąg.',

  // --- Race setup ----------------------------------------------------------
  'Race Setup': 'Przygotowanie wyścigu',
  '★ 0 / 180 Stars': '★ 0 / 180 gwiazdek',
  '★ {earned} / {max} Stars': '★ {earned} / {max} gwiazdek',
  'Choose your pod': 'Wybierz ścigacz',
  'each pod races differently': 'każdy ścigacz jeździ inaczej',
  'Pod loadout': 'Wyposażenie ścigacza',
  'Pick difficulty': 'Wybierz poziom trudności',
  'filters the tracks below': 'filtruje trasy poniżej',
  'Track difficulty': 'Poziom trudności tras',
  'Select a track': 'Wybierz trasę',
  'then hit Race': 'i kliknij Ścigaj się',
  '{count} Showcases': '{count} pokazów',
  'Tracks 1–{count}': 'Trasy 1–{count}',
  '{laps}-Lap Loop': 'Pętla, {laps} okr.',
  '3+ Min Epic': 'Epicka, 3+ min',
  'Coming Soon': 'Wkrótce',
  Race: 'Ścigaj się',
  'Best:': 'Rekord:',
  'Mastery:': 'Mistrzostwo:',
  'View Track Rankings': 'Pokaż ranking trasy',
  Ranks: 'Ranking',
  Start: 'Start',
  Easy: 'Łatwy',
  Medium: 'Średni',
  Hard: 'Trudny',
  Expert: 'Ekspert',
  'Canyon Initiate • Forgiving widths & foundational terrain':
    'Adept kanionu • Szerokie trasy i podstawowy teren',
  'Skilled Runner • Multi-tier routes, wallrides & elemental hazards':
    'Wprawny kierowca • Wielopoziomowe trasy, jazda po ścianach i żywioły',
  'Rift Veteran • High-risk ledges, barrier chicanes & continental marathons':
    'Weteran rozpadlin • Ryzykowne półki, szykany i kontynentalne maratony',
  'Apex Legend • True void leaps, crumbling spans & championship gauntlets':
    'Legenda szczytów • Skoki nad otchłanią, kruszące się mosty i mistrzowskie próby',
  'Forgiving canyon widths, sweeping banked turns & foundational terrain.':
    'Szerokie kaniony, płynne wyprofilowane zakręty i podstawowy teren.',
  'Multi-tier split routes, banked wallrides, crosswinds & elemental hazards.':
    'Wielopoziomowe rozwidlenia, jazda po ścianach, boczny wiatr i żywioły.',
  'High-risk cliff ledges, barrier chicanes, ion rails & continental marathons.':
    'Ryzykowne półki skalne, szykany z barier, szyny jonowe i kontynentalne maratony.',
  'True void leaps, crumbling spans, razor narrows & championship gauntlets.':
    'Skoki nad otchłanią, kruszące się mosty, wąskie przesmyki i mistrzowskie próby.',
  Desert: 'Pustynia',
  Volcanic: 'Wulkan',
  Glacier: 'Lodowiec',
  Skyway: 'Podniebny szlak',
  Geode: 'Geoda',
  Badlands: 'Badlandy',
  Starlight: 'Gwiezdny blask',

  // --- Pods ----------------------------------------------------------------
  'Unmodified Pod': 'Ścigacz seryjny',
  'Stock Pod': 'Ścigacz seryjny',
  'Stock Loadout': 'Wyposażenie seryjne',
  'Factory-spec twin-turbine podracer with zero weight penalties.':
    'Fabryczny dwuturbinowy ścigacz bez kar za wagę.',
  'Full 100% base acceleration & top speed': 'Pełne 100% przyspieszenia i prędkości maksymalnej',
  'Full Vector Landing Boost': 'Pełny wektorowy boost przy lądowaniu',
  'No auxiliary tank or airborne thrust mod': 'Brak dodatkowego zbiornika i modułu ciągu w powietrzu',
  'Nitro Boosters': 'Dopalacze nitro',
  'Mod 01 · Hold Space': 'Moduł 01 · Przytrzymaj Spację',
  '10s pressurized nitro tank multiplying active engine thrust by 2x (refills each lap).':
    '10-sekundowy zbiornik nitro podwajający ciąg silników (uzupełnia się co okrążenie).',
  'Hold Space (10s tank, multi-burst): 2x applied engine power (200% at 100%, 140% at 70%)':
    'Przytrzymaj Spację (zbiornik 10s, wiele serii): 2x moc silników (200% przy 100%, 140% przy 70%)',
  'Full tank refill when advancing to the next lap on multi-lap tracks':
    'Pełne uzupełnienie zbiornika po rozpoczęciu kolejnego okrążenia',
  '30% Vector Landing Boost on proper landing': '30% wektorowego boostu przy poprawnym lądowaniu',
  '-5% overall acceleration & max speed (weight)': '-5% przyspieszenia i prędkości maks. (waga)',
  '+14%/s booster heat & -2.5%/s hull damage while active (25% full tank)':
    '+14%/s temperatury silników i -2,5%/s kadłuba podczas użycia (25% na pełny zbiornik)',
  'Cooled Engines': 'Chłodzone silniki',
  'Mod 02 · Hold Space': 'Moduł 02 · Przytrzymaj Spację',
  'Passive thermal shielding plus 10s liquid cryo-coolant (refills each lap).':
    'Pasywna osłona termiczna i 10 s ciekłego kriochłodziwa (uzupełnia się co okrążenie).',
  'Passive: 10% slower heat buildup & 10% faster engine cooling':
    'Pasywnie: 10% wolniejsze nagrzewanie i 10% szybsze chłodzenie silników',
  'Hold Space (10s tank, multi-burst): -30%/s heat on both engines (refills on new lap)':
    'Przytrzymaj Spację (zbiornik 10s, wiele serii): -30%/s temperatury obu silników (uzupełnia się co okrążenie)',
  'Overdrive: +20% engine power while the coolant flows': 'Overdrive: +20% mocy silników, gdy płynie chłodziwo',
  'Why it works: chilled intake air is denser, so the engines take in more oxygen, burn more fuel and make more thrust':
    'Dlaczego to działa: schłodzone powietrze wlotowe jest gęstsze, więc silniki pobierają więcej tlenu, spalają więcej paliwa i dają większy ciąg',
  '80% Vector Landing Boost on proper landing': '80% wektorowego boostu przy poprawnym lądowaniu',
  '-3% overall acceleration & max speed (weight)': '-3% przyspieszenia i prędkości maks. (waga)',
  'Flying Engines': 'Silniki lotne',
  'Mod 03 · Passive': 'Moduł 03 · Pasywny',
  'Stabilized aero-turbines built to fire safely and cleanly through big air.':
    'Stabilizowane aeroturbiny, które bezpiecznie pracują podczas długich lotów.',
  'Aero uplift: engine thrust carries you up to 27% of gravity in the air for longer jumps (cut engines to drop faster)':
    'Siła nośna: ciąg silników równoważy w locie do 27% grawitacji i wydłuża skoki (wyłącz silniki, by opaść szybciej)',
  '35% stronger steering in mid-air, with less sideways drift':
    '35% silniejsze skręcanie w powietrzu i mniejszy dryf na boki',
  'Wings: 10% better steering and grip when cornering on the ground':
    'Skrzydła: 10% lepsze skręcanie i przyczepność w zakrętach na ziemi',
  'Zero airborne engine damage — fire thrusters freely to steer & accelerate mid-air':
    'Zero uszkodzeń silników w powietrzu — swobodnie skręcaj i przyspieszaj w locie',
  'No ground drag in the air: fire thrusters on long jumps to push past grounded top speed':
    'W locie nie ma oporu podłoża: ciąg na długich skokach pozwala przekroczyć prędkość maksymalną z ziemi',
  'No 0.2s engine cut needed before landing (keep engines on to land safely)':
    'Bez wyłączania silników na 0,2s przed lądowaniem (ląduj bezpiecznie z włączonymi)',
  '-8% overall acceleration & max speed (weight)': '-8% przyspieszenia i prędkości maks. (waga)',
  'No speed boost on proper landing': 'Brak przyspieszenia przy poprawnym lądowaniu',

  // --- Leaderboards --------------------------------------------------------
  'Refresh rankings': 'Odśwież rankingi',
  '↻ Refresh': '↻ Odśwież',
  'Global Standings': 'Klasyfikacja ogólna',
  'Track Rankings': 'Rankingi tras',
  'Difficulty filter': 'Filtr trudności',
  'Track selector': 'Wybór trasy',
  '← All Standings': '← Cała klasyfikacja',
  '{tier} Tracks': '{tier} — trasy',
  'Loading rankings…': 'Wczytywanie rankingów…',
  'No cloud times recorded on this track yet. Sign in with Google and set the first record!':
    'Na tej trasie nie ma jeszcze czasów w chmurze. Zaloguj się przez Google i ustanów pierwszy rekord!',
  'No global standings yet. Sign in with Google and complete a track to appear here!':
    'Klasyfikacja ogólna jest jeszcze pusta. Zaloguj się przez Google i ukończ trasę, aby się tu pojawić!',
  'View track details for {name}': 'Pokaż wyniki tras gracza {name}',
  'Track Podiums: #1 Gold · #2 Silver · #3 Bronze': 'Podia na trasach: #1 złoto · #2 srebro · #3 brąz',
  'Track Mastery Stars earned across all tracks': 'Gwiazdki mistrzostwa zdobyte na wszystkich trasach',
  'Track Leaderboard Podiums (#1 / #2 / #3)': 'Podia w rankingach tras (#1 / #2 / #3)',
  'Track Mastery Stars': 'Gwiazdki mistrzostwa',
  Podiums: 'Podia',
  Stars: 'Gwiazdki',
  'Total Score': 'Łączny wynik',
  'Global {rank} · {score} pts': 'Globalnie {rank} · {score} pkt',
  Track: 'Trasa',
  Difficulty: 'Trudność',
  Rank: 'Miejsce',
  Time: 'Czas',
  Mastery: 'Mistrzostwo',
  Pod: 'Ścigacz',
  Gap: 'Strata',
  Date: 'Data',
  '{stars} / 3 Mastery Stars': '{stars} / 3 gwiazdek mistrzostwa',

  // --- Pause / wreck / finish ----------------------------------------------
  'Run Paused': 'Przejazd wstrzymany',
  'Audio Settings': 'Ustawienia dźwięku',
  'Devmap Checkpoint Teleport': 'Teleport do punktu kontrolnego (devmapa)',
  'Select checkpoint to teleport to': 'Wybierz punkt kontrolny do teleportacji',
  Teleport: 'Teleportuj',
  Resume: 'Wznów',
  'Restart (R)': 'Restart (R)',
  'Restart ({key})': 'Restart ({key})',
  'HUD: Full (H)': 'HUD: pełny (H)',
  'HUD: Full ({key})': 'HUD: pełny ({key})',
  'HUD: Minimal ({key})': 'HUD: minimalny ({key})',
  'Main Menu': 'Menu główne',
  'RAPID UNSCHEDULED DISASSEMBLY': 'NAGŁY NIEPLANOWANY DEMONTAŻ',
  'Hull integrity reached 0%. Keep both engines off for at least 0.2s while airborne (unless using Flying Engines), watch your heat and nitro drain, and activate both engines right before hitting the ground!':
    'Kadłub spadł do 0%. W powietrzu wyłącz oba silniki na co najmniej 0,2s (chyba że masz silniki lotne), pilnuj temperatury i zużycia nitro, a oba silniki włącz tuż przed zetknięciem z ziemią!',
  'Respawn CP (Backspace)': 'Wróć do PK (Backspace)',
  'Respawn CP ({key})': 'Wróć do PK ({key})',
  'Restart Run (R)': 'Restart przejazdu (R)',
  'Restart Run ({key})': 'Restart przejazdu ({key})',
  "Good news: both engines are still working. Bad news: they're now in different time zones.":
    'Dobra wiadomość: oba silniki nadal działają. Zła wiadomość: są teraz w różnych strefach czasowych.',
  'The good news is you found the track limit. The bad news is it was vertical.':
    'Dobra wiadomość: znalazłeś granicę toru. Zła wiadomość: była pionowa.',
  'Your warranty expired roughly 0.003 seconds before impact.':
    'Twoja gwarancja wygasła jakieś 0,003 sekundy przed uderzeniem.',
  "On the bright side, your pod is now 400% more aerodynamic—if you count 'confetti' as a shape.":
    'Z plusów: twój ścigacz jest teraz o 400% bardziej aerodynamiczny — jeśli „konfetti” uznać za kształt.',
  'Physics just reminded you that brakes are a suggestion, not a feature.':
    'Fizyka właśnie przypomniała, że hamulce to sugestia, a nie funkcja.',
  'Pit crew report: we recovered the cockpit, half a turbine, and your dignity. Actually, scratch the last one.':
    'Raport mechaników: odzyskaliśmy kokpit, pół turbiny i twoją godność. Właściwie to skreślcie ostatnie.',
  'Gravity: 1. Your twin-turbine death trap: 0.': 'Grawitacja: 1. Twoja dwuturbinowa pułapka: 0.',
  'Run Complete': 'Przejazd ukończony',
  'NEW PERSONAL BEST!': 'NOWY REKORD OSOBISTY!',
  Score: 'Wynik',
  'Sign in to save your score': 'Zaloguj się, aby zapisać wynik',
  'Save Your Score & Compete': 'Zapisz wynik i rywalizuj',
  "You're racing as a guest. Log in to save your scores for other players to see and compete on the leaderboard.":
    'Ścigasz się jako gość. Zaloguj się, aby zapisać wyniki widoczne dla innych graczy i rywalizować w rankingu.',
  'Track Standings': 'Ranking trasy',
  'Race Again (R)': 'Jedź ponownie (R)',
  'Race Again ({key})': 'Jedź ponownie ({key})',
  'Loading…': 'Wczytywanie…',
  'Loading track standings…': 'Wczytywanie rankingu trasy…',
  'Guest Run': 'Przejazd gościa',
  'No cloud times recorded on this track yet.': 'Na tej trasie nie ma jeszcze czasów w chmurze.',
  'No cloud times recorded on this track yet. Log in above to set the first record!':
    'Na tej trasie nie ma jeszcze czasów w chmurze. Zaloguj się powyżej i ustanów pierwszy rekord!',
  'Your Rank: {rank} / {total}': 'Twoje miejsce: {rank} / {total}',
  '{count} Pilots': 'Pilotów: {count}',
  'Not ranked (Guest)': 'Poza rankingiem (gość)',

  // --- Modals & banners ----------------------------------------------------
  'First Time Racing?': 'Pierwszy wyścig?',
  'Read How to Play': 'Przeczytaj poradnik',
  Skip: 'Pomiń',
  'Hang in there, Pilot!': 'Nie poddawaj się, pilocie!',
  "Let's Fly": 'Lecimy',
  'Scroll or pick a topic': 'Przewiń lub wybierz temat',
  'Close How to Play': 'Zamknij poradnik',
  '✕ Close': '✕ Zamknij',
  'How to Play topics': 'Tematy poradnika',
  'Cookie consent': 'Zgoda na ciasteczka',
  Decline: 'Odrzuć',
  'Accept Cookies': 'Akceptuj ciasteczka',
  'Open in External Browser': 'Otwórz w zewnętrznej przeglądarce',
  'Copy Link': 'Kopiuj link',
  'Copied!': 'Skopiowano!',
  'Copy Failed': 'Nie udało się skopiować',
  'Dismiss browser notice': 'Zamknij komunikat o przeglądarce',
  'Got it': 'Rozumiem',
  Navigate: 'Nawigacja',
  Select: 'Wybierz',
  Back: 'Wstecz',
  Adjust: 'Zmień',
  Cycle: 'Przełącz',
  Tabs: 'Karty',
  Scroll: 'Przewiń',

  // --- How to Play: topics -------------------------------------------------
  Controls: 'Sterowanie',
  'Twin-Engine Control Scheme': 'Sterowanie dwoma silnikami',
  Keyboard: 'Klawiatura',
  'Mobile Touch': 'Ekran dotykowy',
  'Xbox Controller': 'Pad Xbox',
  Turning: 'Skręcanie',
  'Differential-Thrust Turning': 'Skręcanie różnicą ciągu',
  Overheating: 'Przegrzewanie',
  'Engine Heat & Lockout': 'Temperatura i blokada silnika',
  'Hull Integrity & Speed Tiers': 'Stan kadłuba i progi prędkości',
  'Safe Landing & Boost': 'Lądowanie i boost',
  'Safe Landing & Vector Boost': 'Bezpieczne lądowanie i wektorowy boost',
  'Air Damage & Crashes': 'Uszkodzenia w locie i kraksy',
  'Pod Configs': 'Konfiguracje',
  'Pod Configurations & Mods': 'Konfiguracje ścigacza i moduły',
  Stock: 'Seryjny',
  Cooling: 'Chłodzenie',
  Flying: 'Lotny',
  "You've reached the end of all {count} pilot mechanics.":
    'To już wszystkie mechaniki pilotażu ({count}).',
  '↑ Back to Top': '↑ Na górę',
  'Got It — Close': 'Jasne — zamknij',

  // --- How to Play: takeaways ----------------------------------------------
  '<strong>Left Engine:</strong> <kbd>A</kbd> -30% (Reverse) · <kbd>S</kbd> 30% · <kbd>D</kbd> 70% · <kbd>F</kbd> 100% · Release = 0%.':
    '<strong>Lewy silnik:</strong> <kbd>A</kbd> -30% (wsteczny) · <kbd>S</kbd> 30% · <kbd>D</kbd> 70% · <kbd>F</kbd> 100% · Puszczenie = 0%.',
  "<strong>Right Engine:</strong> <kbd>K</kbd> 100% · <kbd>L</kbd> 70% · <kbd>;</kbd> 30% · <kbd>'</kbd> -30% (Reverse) · Release = 0%.":
    "<strong>Prawy silnik:</strong> <kbd>K</kbd> 100% · <kbd>L</kbd> 70% · <kbd>;</kbd> 30% · <kbd>'</kbd> -30% (wsteczny) · Puszczenie = 0%.",
  '<strong>Mod Tank:</strong> Hold <kbd>Space</kbd> for Nitro Boost or Engine Coolant (if equipped).':
    '<strong>Zbiornik modułu:</strong> Przytrzymaj <kbd>Spację</kbd>, aby użyć nitro lub chłodziwa (jeśli są zamontowane).',
  '<strong>Quick Keys:</strong> <kbd>Backspace</kbd> Last CP · <kbd>R</kbd> Restart · <kbd>H</kbd> Minimal HUD · <kbd>Esc</kbd> Pause.':
    '<strong>Skróty:</strong> <kbd>Backspace</kbd> ostatni PK · <kbd>R</kbd> restart · <kbd>H</kbd> minimalny HUD · <kbd>Esc</kbd> pauza.',
  '<strong>Twin Sliders:</strong> Left &amp; right screen halves control each engine independently. Higher = more thrust; release = 0%.':
    '<strong>Dwa suwaki:</strong> Lewa i prawa połowa ekranu sterują każdym silnikiem osobno. Wyżej = więcej ciągu; puszczenie = 0%.',
  '<strong>Full Snap &amp; Reverse:</strong> Top 20% of each rail snaps to <strong>100%</strong>; sliding below the bottom notch engages <strong>-30% Reverse</strong>.':
    '<strong>Pełny ciąg i wsteczny:</strong> Górne 20% każdej szyny daje od razu <strong>100%</strong>; zjazd poniżej dolnego wcięcia włącza <strong>-30% wstecznego</strong>.',
  '<strong>Center Mod Zone:</strong> Slide either finger inward past the dashed line to activate <strong>Nitro</strong> or <strong>Coolant</strong> while keeping throttle.':
    '<strong>Środkowa strefa modułu:</strong> Przesuń palec do środka za przerywaną linię, aby włączyć <strong>nitro</strong> lub <strong>chłodziwo</strong> bez utraty ciągu.',
  '<strong>Left Stick (Up / Down):</strong> Smoothly controls <strong>Left Engine</strong> from <strong>0% to 100%</strong> forward, or pull down for <strong>-30% Reverse</strong>. Center = 0%.':
    '<strong>Lewa gałka (góra / dół):</strong> Płynnie steruje <strong>lewym silnikiem</strong> od <strong>0% do 100%</strong> do przodu; w dół daje <strong>-30% wstecznego</strong>. Środek = 0%.',
  '<strong>Right Stick (Up / Down):</strong> Smoothly controls <strong>Right Engine</strong> from <strong>0% to 100%</strong> forward, or pull down for <strong>-30% Reverse</strong>. Center = 0%.':
    '<strong>Prawa gałka (góra / dół):</strong> Płynnie steruje <strong>prawym silnikiem</strong> od <strong>0% do 100%</strong> do przodu; w dół daje <strong>-30% wstecznego</strong>. Środek = 0%.',
  '<strong>Mod Tank:</strong> Hold <kbd>RB</kbd> (Right Bumper) to activate <strong>Nitro Boost</strong> or <strong>Engine Coolant</strong> (if equipped).':
    '<strong>Zbiornik modułu:</strong> Przytrzymaj <kbd>RB</kbd> (prawy bumper), aby użyć <strong>nitro</strong> lub <strong>chłodziwa</strong> (jeśli są zamontowane).',
  '<strong>Quick Buttons:</strong> <kbd>View</kbd> Last Checkpoint · <kbd>Menu</kbd> Pause / Resume.':
    '<strong>Szybkie przyciski:</strong> <kbd>View</kbd> ostatni punkt kontrolny · <kbd>Menu</kbd> pauza / wznowienie.',
  '<strong>Menus:</strong> <kbd>D-Pad</kbd> / <kbd>Left Stick</kbd> Navigate · <kbd>A</kbd> Select · <kbd>B</kbd> Back · <kbd>LB</kbd>/<kbd>RB</kbd> Tabs · <kbd>Right Stick</kbd> Scroll.':
    '<strong>Menu:</strong> <kbd>D-Pad</kbd> / <kbd>lewa gałka</kbd> nawigacja · <kbd>A</kbd> wybór · <kbd>B</kbd> wstecz · <kbd>LB</kbd>/<kbd>RB</kbd> karty · <kbd>prawa gałka</kbd> przewijanie.',
  '<strong>No Steering Wheel:</strong> You turn strictly by creating a thrust difference between your Left and Right engines.':
    '<strong>Bez kierownicy:</strong> Skręcasz wyłącznie różnicą ciągu między lewym i prawym silnikiem.',
  '<strong>Push Outside, Cut Inside:</strong> More <strong>Right</strong> thrust turns <strong>Left</strong> (and vice versa). The pod leans into the turn for extra carving grip.':
    '<strong>Zewnętrzny mocniej, wewnętrzny słabiej:</strong> Więcej ciągu z <strong>prawej</strong> skręca w <strong>lewo</strong> (i odwrotnie). Ścigacz pochyla się w zakręt, co daje lepszą przyczepność.',
  '<strong>Hairpin Airbrake:</strong> Drop the inside engine to <strong>0%</strong> or <strong>-30% Reverse</strong> while keeping the outside at 100% to whip around tight corners.':
    '<strong>Hamulec na nawrotach:</strong> Zredukuj wewnętrzny silnik do <strong>0%</strong> lub <strong>-30% wstecznego</strong>, a zewnętrzny trzymaj na 100%, by ostro zawrócić.',
  '<strong>Mid-Air Physics:</strong> Thrusters apply full thrust and rotation in mid-air, curving your flight path in an arc (standard engines still take high-air overload damage).':
    '<strong>Fizyka w locie:</strong> Silniki dają pełny ciąg i obrót także w powietrzu, zakrzywiając tor lotu (zwykłe silniki nadal obrywają za przeciążenie wysoko w powietrzu).',
  '<strong>Independent Heat:</strong> Each engine tracks heat from 0% to 100%. Heat scales smoothly above <strong>80%</strong> thrust (<strong>0%/s</strong>) up to <strong>+10%/s</strong> at <strong>100%</strong>.':
    '<strong>Osobna temperatura:</strong> Każdy silnik nagrzewa się od 0% do 100%. Powyżej <strong>80%</strong> ciągu (<strong>0%/s</strong>) temperatura rośnie płynnie aż do <strong>+10%/s</strong> przy <strong>100%</strong>.',
  '<strong>Overheat Penalty:</strong> Hitting <strong>100%</strong> deals <strong>-10% Hull</strong> and locks that engine to <strong>0%</strong> until it cools back down to <strong>70%</strong>.':
    '<strong>Kara za przegrzanie:</strong> Osiągnięcie <strong>100%</strong> zabiera <strong>-10% kadłuba</strong> i blokuje silnik na <strong>0%</strong>, dopóki nie ostygnie do <strong>70%</strong>.',
  '<strong>Cooling Rates:</strong> Scales smoothly with throttle: <strong>70%</strong> cools <strong>-5%/s</strong> · <strong>30%</strong> cools <strong>-10%/s</strong> · <strong>0%</strong> cools <strong>-20%/s</strong>. Water fords &amp; Coolant speed this up.':
    '<strong>Tempo chłodzenia:</strong> Zależy od ciągu: <strong>70%</strong> chłodzi <strong>-5%/s</strong> · <strong>30%</strong> chłodzi <strong>-10%/s</strong> · <strong>0%</strong> chłodzi <strong>-20%/s</strong>. Brody i chłodziwo to przyspieszają.',
  '<strong>Performance Penalties:</strong> Dropping below <strong>75%</strong> cuts speed &amp; accel by <strong>-5%</strong>, below <strong>50%</strong> by <strong>-10%</strong>, and below <strong>25%</strong> by <strong>-20%</strong>.':
    '<strong>Kary za uszkodzenia:</strong> Poniżej <strong>75%</strong> prędkość i przyspieszenie spadają o <strong>-5%</strong>, poniżej <strong>50%</strong> o <strong>-10%</strong>, a poniżej <strong>25%</strong> o <strong>-20%</strong>.',
  '<strong>0% = Wrecked:</strong> Reaching 0% triggers Rapid Unscheduled Disassembly. Respawn at your last checkpoint (<kbd>Backspace</kbd>) to restore 100% hull.':
    '<strong>0% = wrak:</strong> Przy 0% następuje nagły nieplanowany demontaż. Wróć do ostatniego punktu kontrolnego (<kbd>Backspace</kbd>), aby odzyskać 100% kadłuba.',
  '<strong>Watch Out For:</strong> Un-flared landings, firing standard engines high in mid-air, overheats (-10%), wall scrapes, and &gt;200 km/h head-on hits.':
    '<strong>Uważaj na:</strong> lądowania bez odpalenia silników, używanie zwykłych silników wysoko w powietrzu, przegrzania (-10%), otarcia o ściany i czołowe uderzenia &gt;200 km/h.',
  '<strong>1. Shut Off Mid-Air ({coast}s Cooldown):</strong> Cut <strong>both</strong> boosters to <strong>0%</strong> for at least <strong>{coast}s</strong> until <em>COAST READY</em>. Firing above {highAir}m (after {grace}s grace) damages your hull and resets the timer.':
    '<strong>1. Wyłącz w locie ({coast}s):</strong> Zredukuj <strong>oba</strong> silniki do <strong>0%</strong> na co najmniej <strong>{coast}s</strong>, aż pojawi się <em>GOTOWE</em>. Odpalenie powyżej {highAir}m (po {grace}s od wybicia) uszkadza kadłub i zeruje licznik.',
  '<strong>2. Ignite Within {flare} ms Before Touchdown:</strong> Turn <strong>both</strong> boosters back on in the final <strong>{flare} ms</strong> before hitting the ground for <strong>0% damage</strong> and a <strong>Vector Boost</strong>.':
    '<strong>2. Odpal w ciągu {flare} ms przed przyziemieniem:</strong> Włącz <strong>oba</strong> silniki w ostatnich <strong>{flare} ms</strong> przed zetknięciem z ziemią, by mieć <strong>0% uszkodzeń</strong> i <strong>wektorowy boost</strong>.',
  '<strong>Any Forward % Works:</strong> You do <em>not</em> need 100% — any forward thrust on both engines (30%, 70%, 100%, or touch >0%) triggers a safe landing, with higher % giving a stronger speed boost.':
    '<strong>Wystarczy dowolny ciąg:</strong> <em>Nie</em> potrzebujesz 100% — każdy ciąg do przodu na obu silnikach (30%, 70%, 100% lub dotyk >0%) daje bezpieczne lądowanie, a wyższy procent mocniejszy boost.',
  '<strong>Flying Engines Mod:</strong> Prevents airborne booster damage and skips the cooldown (keep boosters on to land safely, without Vector Boost).':
    '<strong>Moduł silników lotnych:</strong> Chroni przed uszkodzeniami w powietrzu i pomija odliczanie (ląduj z włączonymi silnikami, ale bez wektorowego boostu).',
  '<strong>Airborne Booster Damage:</strong> Using standard boosters mid-air above <strong>{highAir}m</strong> (after {grace}s takeoff grace) damages your hull continuously and resets the <strong>{coast}s</strong> cooldown.':
    '<strong>Uszkodzenia w locie:</strong> Używanie zwykłych silników powyżej <strong>{highAir}m</strong> (po {grace}s od wybicia) stale niszczy kadłub i zeruje odliczanie <strong>{coast}s</strong>.',
  '<strong>Missed {flare} ms Flare:</strong> Landing without both boosters active (or before the {coast}s cooldown finishes) causes <strong>-6% to -55%</strong> hull damage and scrubs <strong>35%</strong> speed.':
    '<strong>Spóźnione odpalenie ({flare} ms):</strong> Lądowanie bez obu włączonych silników (lub przed upływem {coast}s) zabiera <strong>od -6% do -55%</strong> kadłuba i <strong>35%</strong> prędkości.',
  '<strong class="htp-bonus">Zero Weight Penalty:</strong> <span class="htp-bonus">Full <strong>100%</strong> base acceleration &amp; top speed (~517 km/h) — fastest baseline of all pods.</span>':
    '<strong class="htp-bonus">Bez kary za wagę:</strong> <span class="htp-bonus">Pełne <strong>100%</strong> przyspieszenia i prędkości maksymalnej (~517 km/h) — najszybsza baza ze wszystkich ścigaczy.</span>',
  '<strong class="htp-bonus">Full Vector Boost:</strong> <span class="htp-bonus">Executing a clean 0.2s mid-air cut + pre-touchdown flare grants <strong>100% Vector Landing Boost</strong>.</span>':
    '<strong class="htp-bonus">Pełny wektorowy boost:</strong> <span class="htp-bonus">Czyste wyłączenie na 0,2s w locie i odpalenie tuż przed lądowaniem daje <strong>100% wektorowego boostu</strong>.</span>',
  '<strong class="htp-tradeoff">Trade-off:</strong> <span class="htp-tradeoff">No <kbd>Space</kbd> / <kbd>RB</kbd> mod tank, and standard engines take airborne overload damage above <strong>{highAir}m</strong>.</span>':
    '<strong class="htp-tradeoff">Wada:</strong> <span class="htp-tradeoff">Brak zbiornika modułu pod <kbd>Spacją</kbd> / <kbd>RB</kbd>, a zwykłe silniki obrywają za przeciążenie powyżej <strong>{highAir}m</strong>.</span>',
  '<strong class="htp-bonus">{nitroTank}s Nitro Tank (Lap Refill):</strong> <span class="htp-bonus">Hold <kbd>Space</kbd> (or <kbd>RB</kbd> / center mod zone) for <strong>{nitroMult}x applied engine power</strong> (e.g. 200% at 100%, 140% at 70%). Refills on each new lap.</span>':
    '<strong class="htp-bonus">Zbiornik nitro {nitroTank}s (uzupełniany co okrążenie):</strong> <span class="htp-bonus">Przytrzymaj <kbd>Spację</kbd> (lub <kbd>RB</kbd> / środkową strefę), aby mieć <strong>{nitroMult}x mocy silników</strong> (np. 200% przy 100%, 140% przy 70%). Uzupełnia się na każdym okrążeniu.</span>',
  '<strong class="htp-tradeoff">Trade-off — Weight, Heat &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{nitroWeight}%</strong> base accel &amp; top speed, <strong>+{nitroHeat}%/s</strong> heat while active, and <strong>{nitroVector}%</strong> Vector Landing Boost.</span>':
    '<strong class="htp-tradeoff">Wada — waga, temperatura i lądowania:</strong> <span class="htp-tradeoff"><strong>-{nitroWeight}%</strong> przyspieszenia i prędkości maks., <strong>+{nitroHeat}%/s</strong> temperatury podczas użycia i tylko <strong>{nitroVector}%</strong> wektorowego boostu.</span>',
  '<strong class="htp-tradeoff">Trade-off — Hull Burn:</strong> <span class="htp-tradeoff">Deals <strong>-{nitroHull}%/s</strong> hull damage while firing nitro (up to <strong>-{nitroHullFull}%</strong> for a full tank) — use in controlled bursts.</span>':
    '<strong class="htp-tradeoff">Wada — przypalanie kadłuba:</strong> <span class="htp-tradeoff">Nitro zabiera <strong>-{nitroHull}%/s</strong> kadłuba (do <strong>-{nitroHullFull}%</strong> na pełny zbiornik) — używaj krótkimi seriami.</span>',
  '<strong class="htp-bonus">Passive Thermal Shielding:</strong> <span class="htp-bonus"><strong>-{coolHeat}%</strong> slower heat buildup and <strong>+{coolCool}%</strong> faster passive cooling at all times.</span>':
    '<strong class="htp-bonus">Pasywna osłona termiczna:</strong> <span class="htp-bonus">Zawsze <strong>-{coolHeat}%</strong> wolniejsze nagrzewanie i <strong>+{coolCool}%</strong> szybsze chłodzenie.</span>',
  '<strong class="htp-bonus">{coolTank}s Cryo-Coolant Tank (Lap Refill):</strong> <span class="htp-bonus">Hold <kbd>Space</kbd> (or <kbd>RB</kbd> / center mod zone) for <strong>-{coolantRate}%/s</strong> heat on both engines and an overdrive of <strong>+{coolPower}%</strong> engine power. Refills on each new lap.</span>':
    '<strong class="htp-bonus">Zbiornik kriochłodziwa {coolTank}s (uzupełniany co okrążenie):</strong> <span class="htp-bonus">Przytrzymaj <kbd>Spację</kbd> (lub <kbd>RB</kbd> / środkową strefę), aby mieć <strong>-{coolantRate}%/s</strong> temperatury obu silników i overdrive: <strong>+{coolPower}%</strong> mocy. Uzupełnia się na każdym okrążeniu.</span>',
  '<strong class="htp-tradeoff">Trade-off — Weight &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{coolWeight}%</strong> base acceleration &amp; top speed and <strong>{coolVector}%</strong> Vector Landing Boost.</span>':
    '<strong class="htp-tradeoff">Wada — waga i lądowania:</strong> <span class="htp-tradeoff"><strong>-{coolWeight}%</strong> przyspieszenia i prędkości maks. oraz tylko <strong>{coolVector}%</strong> wektorowego boostu.</span>',
  '<strong class="htp-bonus">Aero Uplift &amp; Air Control:</strong> <span class="htp-bonus">Engine thrust generates lift for longer jumps, with <strong>35%</strong> stronger mid-air steering and less sideways drift. Cut engines to drop faster.</span>':
    '<strong class="htp-bonus">Siła nośna i sterowność:</strong> <span class="htp-bonus">Ciąg silników wytwarza siłę nośną i wydłuża skoki, a skręcanie w locie jest o <strong>35%</strong> silniejsze, z mniejszym dryfem na boki. Wyłącz silniki, by opaść szybciej.</span>',
  '<strong class="htp-bonus">Wing Grip:</strong> <span class="htp-bonus"><strong>10%</strong> better steering and grip when cornering on the ground.</span>':
    '<strong class="htp-bonus">Przyczepność dzięki skrzydłom:</strong> <span class="htp-bonus">O <strong>10%</strong> lepsze skręcanie i przyczepność w zakrętach na ziemi.</span>',
  '<strong class="htp-bonus">Zero Mid-Air Damage:</strong> <span class="htp-bonus">Stabilized aero-turbines let you fire thrusters freely in mid-air to steer and accelerate with <strong>0%</strong> overload damage.</span>':
    '<strong class="htp-bonus">Zero uszkodzeń w locie:</strong> <span class="htp-bonus">Stabilizowane aeroturbiny pozwalają swobodnie skręcać i przyspieszać w powietrzu przy <strong>0%</strong> uszkodzeń.</span>',
  '<strong class="htp-bonus">Airborne Speed Gains:</strong> <span class="htp-bonus">With no ground drag in the air, thrusting through long jumps pushes you past grounded top speed.</span>':
    '<strong class="htp-bonus">Zysk prędkości w locie:</strong> <span class="htp-bonus">W locie nie ma oporu podłoża, więc ciąg na długich skokach pozwala przekroczyć prędkość maksymalną z ziemi.</span>',
  '<strong class="htp-bonus">No {coast}s Cooldown Needed:</strong> <span class="htp-bonus">Keep boosters on through jumps and land safely without cutting engines.</span>':
    '<strong class="htp-bonus">Bez odliczania {coast}s:</strong> <span class="htp-bonus">Trzymaj silniki włączone podczas skoków i ląduj bezpiecznie bez ich wyłączania.</span>',
  '<strong class="htp-tradeoff">Trade-off — Speed &amp; Landings:</strong> <span class="htp-tradeoff"><strong>-{flyWeight}%</strong> base accel &amp; top speed (~476 km/h) and disables <strong>Vector Landing Boost</strong> on touchdown.</span>':
    '<strong class="htp-tradeoff">Wada — prędkość i lądowania:</strong> <span class="htp-tradeoff"><strong>-{flyWeight}%</strong> przyspieszenia i prędkości maks. (~476 km/h) oraz brak <strong>wektorowego boostu</strong> przy lądowaniu.</span>',

  // --- How to Play: animation captions -------------------------------------
  'FULL THRUST: F + K': 'PEŁNY CIĄG: F + K',
  'FULL THRUST: F (100%) + K (100%)': 'PEŁNY CIĄG: F (100%) + K (100%)',
  'CRUISE / COOL: D (70%) + L (70%)': 'PRZELOT / CHŁODZENIE: D (70%) + L (70%)',
  'LIGHT THRUST: S (30%) + ; (30%)': 'LEKKI CIĄG: S (30%) + ; (30%)',
  "REVERSE AIRBRAKE: A (-30%) + ' (-30%)": "HAMOWANIE WSTECZNYM: A (-30%) + ' (-30%)",
  'TURN RIGHT: LEFT HIGH (F) + RIGHT LOW (;)': 'SKRĘT W PRAWO: LEWY MOCNO (F) + PRAWY SŁABO (;)',
  'MOD TANK: HOLD SPACE (NITRO / COOLANT)': 'MODUŁ: PRZYTRZYMAJ SPACJĘ (NITRO / CHŁODZIWO)',
  'SLIDE UP FOR THROTTLE': 'PRZESUŃ W GÓRĘ, BY DODAĆ CIĄGU',
  'SLIDE UP: TOP 20% SNAPS TO 100%': 'W GÓRĘ: GÓRNE 20% DAJE OD RAZU 100%',
  'BELOW NOTCH: -30% REVERSE (SHARP LEFT)': 'PONIŻEJ WCIĘCIA: -30% WSTECZNY (OSTRO W LEWO)',
  'SLIDE INWARD: ACTIVATE NITRO / COOLANT': 'DO ŚRODKA: WŁĄCZ NITRO / CHŁODZIWO',
  'RELEASE FINGER = 0% IDLE': 'PUSZCZENIE PALCA = 0% (JAŁOWY)',
  'FULL THRUST: PUSH BOTH STICKS UP': 'PEŁNY CIĄG: OBIE GAŁKI W GÓRĘ',
  'FULL THRUST: LEFT & RIGHT STICKS UP (100%)': 'PEŁNY CIĄG: LEWA I PRAWA GAŁKA W GÓRĘ (100%)',
  'REVERSE AIRBRAKE: PULL STICKS DOWN (-30%)': 'HAMOWANIE WSTECZNYM: GAŁKI W DÓŁ (-30%)',
  'CARVE RIGHT: LEFT STICK HIGH + RIGHT LOW': 'SKRĘT W PRAWO: LEWA GAŁKA WYSOKO + PRAWA NISKO',
  'MOD TANK: HOLD RB (NITRO / COOLANT)': 'MODUŁ: PRZYTRZYMAJ RB (NITRO / CHŁODZIWO)',
  'BALANCED THRUST (100% / 100%) = STRAIGHT': 'RÓWNY CIĄG (100% / 100%) = PROSTO',
  'CARVE LEFT: RIGHT 100% > LEFT 30%': 'SKRĘT W LEWO: PRAWY 100% > LEWY 30%',
  'HAIRPIN RIGHT: LEFT 100% + RIGHT -30% REVERSE': 'NAWROT W PRAWO: LEWY 100% + PRAWY -30% WSTECZNY',
  '100% THRUST: +10%/s HEAT BUILDUP': 'CIĄG 100%: +10%/s TEMPERATURY',
  'OVERHEAT! -10% HULL · LOCKED TO 0% UNTIL 70%': 'PRZEGRZANIE! -10% KADŁUBA · BLOKADA NA 0% DO 70%',
  'RECOVERED AT 70% · FEATHER AT 70% (-5%/s COOL)': 'ODBLOKOWANY PRZY 70% · JEDŹ NA 70% (-5%/s)',
  '100%–75% HULL: NOMINAL (FULL SPEED)': 'KADŁUB 100%–75%: SPRAWNY (PEŁNA PRĘDKOŚĆ)',
  '< 75% HULL: -5% ACCEL & MAX SPEED': 'KADŁUB < 75%: -5% PRZYSP. I PRĘDKOŚCI',
  '< 50% HULL: -10% ACCEL & MAX SPEED': 'KADŁUB < 50%: -10% PRZYSP. I PRĘDKOŚCI',
  '< 25% HULL: -20% ACCEL & MAX SPEED': 'KADŁUB < 25%: -20% PRZYSP. I PRĘDKOŚCI',
  '0% HULL: RAPID UNSCHEDULED DISASSEMBLY!': 'KADŁUB 0%: NAGŁY NIEPLANOWANY DEMONTAŻ!',

  // --- How to Play: canvas labels ------------------------------------------
  'LEFT ENGINE': 'LEWY SILNIK',
  'RIGHT ENGINE': 'PRAWY SILNIK',
  '100% SNAP': '100% OD RAZU',
  '0% NEUTRAL': '0% LUZ',
  '-30% REV': '-30% WSTECZ',
  'NITRO / COOL': 'NITRO / CHŁÓD',
  'NITRO / COOL ACTIVE': 'NITRO / CHŁÓD AKTYWNE',
  PAUSE: 'PAUZA',
  'L ENG': 'L SIL',
  'LEFT ENG': 'LEWY SIL',
  'R ENG': 'P SIL',
  'RIGHT ENG': 'PRAWY SIL',
  '70% UNLOCK': 'ODBLOKOWANIE 70%',
  'LOCKED (0%)': 'BLOKADA (0%)',
  'EFFECTIVE TOP SPEED': 'REALNA PRĘDKOŚĆ MAKS.',
  'AIRBORNE THRUST >{highAir}m = HULL DMG': 'CIĄG W LOCIE >{highAir}m = USZKODZENIA',
  '{flare}ms WINDOW': 'OKNO {flare}ms',
  READY: 'GOTOWE',
  'BOOSTERS: 0% / 0% (OFF)': 'SILNIKI: 0% / 0% (WYŁ.)',
  'BOOSTERS: ON (ANY >0% SAFE)': 'SILNIKI: WŁ. (KAŻDE >0% BEZPIECZNE)',
  '1. CUT ({coast}s)': '1. WYŁĄCZ ({coast}s)',
  '2. READY': '2. GOTOWE',
  '3. FLARE ({flare}ms)': '3. ODPAL ({flare}ms)',
  'HIGH AIR (>{highAir}m)': 'WYSOKO (>{highAir}m)',
  '+SPEED · FURTHER': '+PRĘDKOŚĆ · DALEJ',
  'AIR THRUST:': 'CIĄG W LOCIE:',
  'NO THRUST:': 'BEZ CIĄGU:',
  'IMPACT & THRUST DMG': 'USZK. OD UDERZENIA I CIĄGU',
  'IMPACT DMG': 'USZK. OD UDERZENIA',
  '✓ 100% SPEED': '✓ 100% PRĘDKOŚCI',
  '✓ VECTOR BOOST': '✓ WEKTOROWY BOOST',
  '✗ NO MOD TANK': '✗ BRAK ZBIORNIKA',
  '✓ +50% POWER': '✓ +50% MOCY',
  '✗ -5% SPEED': '✗ -5% PRĘDKOŚCI',
  '✗ -3% SPEED': '✗ -3% PRĘDKOŚCI',
  '✗ 20%/s NITRO HULL BURN': '✗ NITRO PALI KADŁUB 20%/s',
  '✓ -30%/s HEAT, +20% POWER': '✓ -30%/s TEMP., +20% MOCY',
  'HIGH AIR (>{highAir}m) · 0% DMG': 'WYSOKO (>{highAir}m) · 0% USZK.',
  '✓ 0% AIR DMG': '✓ 0% USZK. W LOCIE',
  '✗ NO VECTOR BOOST': '✗ BRAK WEKTOROWEGO BOOSTU',
  'Applied Thrust': 'Ciąg',
  'Engine Heat': 'Temperatura',
  Hull: 'Kadłub',
  Speed: 'Prędkość',

  // AI rivals, Canyon Crown campaign screens and race HUD
  "An Edge ({armed}/{total})": "Przewaga ({armed}/{total})",
  "Tilted Grid ({armed}/{total})": "Przechylona stawka ({armed}/{total})",
  "Stacked Deck ({armed}/{total})": "Znaczone karty ({armed}/{total})",
  "Race {n}": "Wyścig {n}",
  "Side event": "Wydarzenie poboczne",
  "Finish ahead of {name}": "Skończ przed: {name}",
  "Race positions": "Pozycje w wyścigu",
  "Completed Clean (no Paddock Plays)": "Ukończono czysto (bez zagrań w padoku)",
  "Clean": "Czysto",
  "Completed with Paddock Plays — beat clean for a laurel": "Ukończono z zagraniami w padoku. Wygraj czysto, by zdobyć laur",
  "Plays": "Zagrania",
  "Done": "Ukończone",
  "Ready": "Gotowe",
  "After race {n}": "Po wyścigu {n}",
  "Locked": "Zablokowane",
  "Act {n}": "Akt {n}",
  "{done} / {total} clean": "{done} / {total} czysto",
  "AI race campaign · {races} / {totalRaces} races · {side} / {totalSide} side events": "Kampania z AI · wyścigi {races} / {totalRaces} · wydarzenia poboczne {side} / {totalSide}",
  "Full-speed rivals on every grid — fly them <strong>Clean</strong> for a ✨ laurel, or tilt the odds with pre-race <strong>Paddock Plays</strong>.": "Rywale na pełnej prędkości w każdej stawce. Leć <strong>czysto</strong> po ✨ laur albo przechyl szanse przedwyścigowymi <strong>zagraniami w padoku</strong>.",
  "Paddock Plays": "Zagrania w padoku",
  "Fair Fight Only": "Tylko uczciwa walka",
  "Optional pre-race schemes to rattle rivals or tamper with their pods.": "Opcjonalne przedwyścigowe intrygi, by wytrącić rywali z równowagi albo pomajstrować przy ich ścigaczach.",
  "Reset": "Resetuj",
  "Edit Plays →": "Zmień zagrania →",
  "Visit Paddock →": "Odwiedź padok →",
  "Armed": "Uzbrojone",
  "How do you play it?": "Jak to rozegrasz?",
  "Grid:": "Pole startowe:",
  "Start P{n}": "Start z P{n}",
  "Race Clean": "Ścigaj się czysto",
  "Keep It Clean": "Zostań przy czystej grze",
  "Briefing": "Odprawa",
  "The Paddock": "Padok",
  "Available paddock plays": "Dostępne zagrania w padoku",
  "✓ Armed · Remove": "✓ Uzbrojone · Usuń",
  "Arm This Play": "Uzbrój to zagranie",
  "On track:": "Na torze:",
  "Back to Briefing": "Wróć do odprawy",
  "Race {n} of {total}": "Wyścig {n} z {total}",
  "Skip to race {n}": "Przejdź do wyścigu {n}",
  "Starting P{n}": "Start z P{n}",
  "Objective": "Cel",
  "Mags' tip:": "Rada Mags:",
  "Your opponent": "Twój przeciwnik",
  "On the grid": "Na starcie",
  "Your pod": "Twój ścigacz",
  "Rivals": "Rywale",
  "Laps": "Okrążenia",
  "Fewer rivals": "Mniej rywali",
  "More rivals": "Więcej rywali",
  "Fewer laps": "Mniej okrążeń",
  "More laps": "Więcej okrążeń",
  "Opponent": "Przeciwnik",
  "Any unlocked campaign track, full-speed rivals": "Dowolny odblokowany tor kampanii, rywale na pełnej prędkości",
  "Race type": "Rodzaj wyścigu",
  "— Full-speed rivals, zero tricks.": "· Rywale na pełnej prędkości, zero sztuczek.",
  "Paddock Plays unlocked — talk to Mags before your next run!": "Zagrania w padoku odblokowane. Pogadaj z Mags przed następnym przejazdem!",
  "Objective complete": "Cel osiągnięty",
  "Objective failed": "Cel nieosiągnięty",
  "You are the Canyon Crown champion!": "Jesteś mistrzem Korony Kanionu!",
  "Unlocked:": "Odblokowano:",
  "Adjust Paddock Plays": "Zmień zagrania w padoku",
  "Campaign": "Kampania",
  "Next race": "Następny wyścig",
  "Race again": "Ścigaj się ponownie",
  "Out, lap {n}": "Odpadł, okr. {n}",
  "Races against rivals are not saved to time trial records. Unfinished rivals show a projected time.": "Wyścigi z rywalami nie trafiają do rekordów jazdy na czas. Rywale, którzy nie dojechali, mają czas szacowany.",
  "{place} of {total}": "{place} z {total}",
  "Wrecked out": "Rozbity, koniec wyścigu",
  "Knocked out, {place}": "Wyeliminowany, {place}",
  "Last pod standing!": "Ostatni ścigacz na placu boju!",
  "Victory!": "Zwycięstwo!",
  "{name} wins": "Wygrywa {name}",
  "Your rival": "Twój rywal",
  "You": "Ty",
  "YOU": "TY",
  "{laps}: one pod goes out on each but the last": "{laps}: na każdym oprócz ostatniego odpada jeden ścigacz",
  "OUT": "ODP",
  "FIN": "META",
  "Last one out": "Ostatni odpada",
  "KNOCKOUT! LAST ONE OUT, EVERY LAP": "ELIMINACJE! OSTATNI ODPADA NA KAŻDYM OKRĄŻENIU",
  "ONE WRECK AND YOU ARE OUT": "JEDEN WYPADEK I ODPADASZ",
  "{name} IS OUT! {left} LEFT": "{name} ODPADA! ZOSTAŁO {left}",
  "LAST PLACE! PASS SOMEONE": "OSTATNIE MIEJSCE! WYPRZEDŹ KOGOŚ",
  "NO RESETS IN A NO-WRECK RUN": "BEZ RESETÓW W BIEGU BEZ WYPADKÓW",
  "KNOCKED OUT!": "ODPADASZ!",
  "BACK IN THE RACE": "WRACASZ DO WYŚCIGU",
  "VICTORY! P1": "ZWYCIĘSTWO! P1",
  "Finished P{position} of {total}": "Meta: P{position} z {total}",
  "Race Results": "Wyniki wyścigu",
  "AI race · not saved to records": "Wyścig z AI · nie trafia do rekordów",
  "{m} m to go": "jeszcze {m} m",
  "EXHAUST WASH! PULL OUT": "STRUGA SPALIN! ZJEDŹ Z NIEJ",
  "Start Time Trials": "Jazda na czas",
  "Against other players": "Przeciw innym graczom",
  "Canyon Crown Campaign": "Kampania Korona Kanionu",
  "Free Race vs AI": "Wolny wyścig z AI",
  "Race vs AI": "Wyścig z AI",
  "Free Race": "Wolny wyścig",
  "Retry": "Spróbuj ponownie",
  "DNF": "DNF",
  "Best lap": "Najlepsze okr.",
  "Final lap": "Ostatnie okrążenie",
  "🏆 Canyon Crown Campaign": "🏆 Kampania Korona Kanionu",
  "Gamepad Controls": "Sterowanie padem",
  "Sticks (LS / RS)": "Gałki (LS / RS)",
  "Triggers (L2 / R2)": "Spusty (L2 / R2)",
  "Meta Quest 2": "Meta Quest 2",
  "Triggers: L2/R2 thrust, L1/R1 reverse (-30%), X for Nitro / Coolant. Meta Quest 2: Triggers thrust, Grips reverse (-30%), A/X Nitro/Coolant, B Respawn, Y Recenter VR.":
    "Spusty: L2/R2 gaz, L1/R1 wstecz (-30%), X Nitro / Chłodziwo. Meta Quest 2: Spusty gaz, Gripy wstecz (-30%), A/X Nitro/Chłodziwo, B Respawn, Y Wyśrodkuj VR.",
  "VR Mode (Meta Quest 2)": "Tryb VR (Meta Quest 2)",
  "🥽 Enter VR (Quest 2)": "🥽 Wejdź w VR (Quest 2)",
  "🥽 Enter VR (First Person)": "🥽 Wejdź w VR (Pierwsza osoba)",
  "🥽 Enter VR": "🥽 Wejdź w VR",
  "🥽 Exit VR": "🥽 Wyjdź z VR",
  "WebXR VR ready! Hold Grip to grab levers: pull back for thrust, push forward for reverse. Press Y to recenter.":
    "WebXR VR gotowe! Przytrzymaj Grip, aby złapać dźwignie: ruch w tył = gaz, w przód = hamowanie/wstecz. Y wyśrodkowuje widok.",
  "WebXR VR ready! Hold Grip to grab levers: push forward for thrust, pull back for reverse. Press Y to recenter.":
    "WebXR VR gotowe! Przytrzymaj Grip, aby złapać dźwignie: ruch w przód = gaz, w tył = hamowanie/wstecz. Y wyśrodkowuje widok.",
  "Reverse Hand Assignment": "Odwrócone przypisanie rąk",
  "On: left hand controls the right engine, right hand the left engine. Off: each hand controls the engine on its own side.":
    "Wł.: lewa ręka steruje prawym silnikiem, a prawa lewym. Wył.: każda ręka steruje silnikiem po swojej stronie.",
  "Push Levers to Go Forward": "Pchnij dźwignie, aby jechać do przodu",
  "On: push levers for thrust, pull for reverse. Off: pull levers for thrust, push for reverse.":
    "Wł.: pchanie dźwigni = gaz, ciągnięcie = wstecz. Wył.: ciągnięcie dźwigni = gaz, pchanie = wstecz.",
  "Open PodMania in Meta Quest Browser to race in first-person WebXR VR.":
    "Otwórz PodManię w przeglądarce Meta Quest, aby ścigać się w pierwszoosobowym WebXR VR.",
};

/** Rich static blocks in index.html (marked with data-i18n="key"). */
export const PL_HTML: Record<string, string> = {
  keybindsHint:
    'Kliknij przypisanie, aby je zmienić. <kbd>Esc</kbd> anuluje. Własne sterowanie zapisuje się tylko w ciasteczku gracza.',
  htpSuggestion:
    'Zajrzyj do poradnika <strong>Jak grać</strong>, by przed pierwszym przejazdem poznać sterowanie dwiema turbinami, zarządzanie temperaturą i lądowanie.',
  newPilotTip:
    '<strong>Sterowanie w PodManii na początku wymaga wprawy — i tak ma być.</strong> Daj sobie kilka minut — gdy załapiesz działanie silników, będziesz śmigać przez kaniony pełną prędkością. Dasz radę!',
  cookieBanner:
    '<strong>Zapisuj wyniki i czasy:</strong> PodMania używa ciasteczek przeglądarki, aby na tym urządzeniu przechowywać Twoje najlepsze czasy, wyniki i gwiazdki mistrzostwa dla każdej trasy. Po zalogowaniu najlepsze czasy zapisują się też w chmurze.',
  messengerBanner:
    'Logowanie przez Google nie działa w przeglądarce Messengera. Dotknij trzech kropek (<strong>•••</strong>) w prawym górnym rogu i wybierz <strong>Otwórz w zewnętrznej przeglądarce</strong> (lub <strong>Otwórz w Safari / Chrome</strong>).',
};

/**
 * Polish plural forms for counted phrases used with `tn()`, keyed by the English
 * singular: [1, 2–4 (not 12–14), 5+ and the rest].
 */
export const PL_PLURALS: Record<string, [string, string, string]> = {
  '{n} lap': ['{n} okrążenie', '{n} okrążenia', '{n} okrążeń'],
  '{n} rival': ['{n} rywal', '{n} rywale', '{n} rywali'],
  'Race · {n} play': ['Ścigaj się · {n} zagranie', 'Ścigaj się · {n} zagrania', 'Ścigaj się · {n} zagrań'],
  '{n} paddock play': ['{n} zagranie w padoku', '{n} zagrania w padoku', '{n} zagrań w padoku'],
  '{n} more track unlocks as you progress through the campaign.': [
    'Jeszcze {n} tor odblokujesz, idąc dalej w kampanii.',
    'Jeszcze {n} tory odblokujesz, idąc dalej w kampanii.',
    'Jeszcze {n} torów odblokujesz, idąc dalej w kampanii.',
  ],
};
