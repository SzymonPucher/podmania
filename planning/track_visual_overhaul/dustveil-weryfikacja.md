# Dustveil Gorge po przebudowie

[Plan techniczny](plan-techniczny.md) · [Dane trasy](../../src/maps/map1_dustveil_remastered.ts) · [Testy regresji](../../scripts/test-dustveil.mjs)

> **Aktualizacja, 1 stycznia 2027.** Z odcinka PK1 → PK2 usunięto filar i kotlinę. Odświeżona trasa ma teraz tę samą kolejność i położenie elementów co [oryginał](../../src/maps/map1_dustveil.ts), łącznie z ciasną serpentyną przed jaskinią. Pomiary grafiki i płynności poniżej pochodzą sprzed tej zmiany.

## Co sprawdzić w locie

Oś trasy ma 3072,64 m, a brama mety stoi około 3021 m od początku osi. Za nią pozostaje miejsce na wyhamowanie. Pierwsze pięć bramek służy do wznawiania lotu.

| Odcinek | Zmiana | Wskazówka do próby |
| --- | --- | --- |
| Start → PK1 | Chłodny cień i nasłonecznione ściany, rozszerzenie do 49 m przed prawym łukiem | Wejść w łuk z obu stron. W przybliżeniu na 392 m korytarz ma 22 m. |
| PK1 → PK2 | Serpentyna z oryginału, 22–27 m szerokości, przechyły do 16° | Przejść oba łuki bez dotknięcia ścian i wyprostować tor przed wlotem do jaskini. |
| PK2 → PK3 | Nawrotka pod sklepieniem, bursztynowe i turkusowe skupiska kryształów | Sprawdzić czytelność łuku z kokpitu i powrót do bramki wewnątrz jaskini. |
| PK3 → PK4 | Wyjście na jasny płaskowyż, próg i wyższe ściany wokół szerokiego lądowiska | Wycelować w środek między turkusowymi światłami. Powtórzyć skok z nitro przy prawej ścianie. |
| PK4 → PK5 | Wysoki, wąski kanion przed uskokiem i dolna kotlina o szerokości do 56 m | Porównać dwa kąty podejścia do bursztynowych świateł. |
| PK5 → meta | Szykana, iglice i otwarcie do 46 m | Utrzymać prędkość na wylocie w kierunku szachownicy. |

## Jak odtworzyć modele i testy

Z katalogu głównego projektu uruchomić poniższe polecenia. Skrypt Blendera jest edytowalnym źródłem zestawu. Parametr `--source` pozwala dodatkowo zapisać osobną scenę do oglądania i dalszej edycji. Katalog `.vite` musi istnieć, jeśli wybierze się tę ścieżkę. Do uruchomienia gry wystarcza dołączony GLB.

```powershell
New-Item -ItemType Directory -Force .vite
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background -t 4 --factory-startup --python-exit-code 7 --python scripts/blender/build_dustveil.py -- --out src/assets/models/environment/dustveil.glb --source .vite/dustveil.blend
node scripts/test-dustveil.mjs
npm run build
npm run preview
```

- [Generator Blendera](../../scripts/blender/build_dustveil.py) tworzy sześć rodzajów brył, każdy w trzech poziomach szczegółowości. Paczka Meshopt z teksturami WebP zajmuje 3 163 444 bajty. Piasek, piaskowiec i spękane skały tła mają osobne pary map koloru i normalnych w rozdzielczości 1024 × 1024. [Rozmieszczenie skał](../../src/world/track/dustveil/landscape.ts) ustala także przesunięcie obu tekstur dla każdej kopii modelu.
- [Geometria terenu](../../src/world/track/dustveil/terrain.ts) powstaje w Three.js z przekrojów trasy. Do kolizji nadal służą pełna siatka podłoża, sufit i granice korytarza. Przy rysowaniu cztery skrajne pasy podłoża po każdej stronie zastępuje zakrzywiona skarpa. Jej wysokość i szerokość zmieniają się wzdłuż trasy. Mieszanie piasku i piaskowca obejmuje zarówno kolor, jak i normalne. Gruz jest dekoracyjny. Jego położenie wynika z widocznych trójkątów skarpy. Cień kontaktowy trafia przy ładowaniu do jednokanałowej tekstury 128 × 4096.
- [Ładowanie](../../src/world/track/dustveil/kit.ts) następuje przy wyborze mapy. Po błędzie lub przekroczeniu 6,5 s pobierania wchodzą zastępcze modele proceduralne. Model pozostaje stały w trakcie lotu. [Poziomy jakości](../../src/world/track/dustveil/quality.ts) ograniczają szczegóły i cienie, później rozdzielczość oraz poświatę. Próg uwzględnia tempo odświeżania zmierzone w menu.

## Wyniki automatycznych prób

Zastosowano sterowanie silnikami w symulacji 120 Hz. Od PK1 do PK2 prędkość początkowa wynosiła 95 m/s. Sterownik wybierał punkt docelowy około 0,55 s przed pojazdem. Wyniki opisują konkretne przeloty testowe. Czasy medali i rekordy pozostały bez zmian.

| Przelot przez serpentynę | Długość | Czas | Stan kadłuba |
| --- | ---: | ---: | ---: |
| Bez nitro | 555,35 m | 5,258 s | 100% |
| Z nitro | 554,25 m | 4,133 s | 91% |

- Test porównuje kolejność i położenie elementów z oryginałem, szerokość serpentyny oraz brak skał i przeszkód na torze lotu. Sprawdzono orientację trójkątów podłoża, prześwit i położenia po wznowieniu lotu.
- Warianty podstawowy, Nitro, Cooled i Flying ukończyły po jednym pełnym przelocie i po pięć przelotów od kolejnych bramek. Łącznie 24 ukończenia. Ta część testów działa bez przeglądarki i bez tekstur.
- W trakcie testów wykryto błąd zaokrąglania dystansu w [AiRoute](../../src/race/AiRoute.ts). Ostatnia próbka zapisana w 32 bitach wypadała o 0,053 mm przed końcem trasy. Wspólna tablica dystansów używa teraz precyzji 64-bitowej.

### Skok z płaskowyżu

W czterech z pierwszych 24 wyścigów jeden z rywali (Brakka lub Vex) przeleciał nad prawą ścianą w okolicy 1895 m. Gra rejestrowała upadek poza trasą dopiero na 2050–2110 m. Podniesiono ściany nad rozpadliną i wzdłuż lądowiska aż do PK4. Szerokość trasy, profil skoku i położenie bramek pozostały bez zmian.

Test regresji powtarza cztery wyścigi, w których doszło do rozbić (ziarna 7, 10, 14 i 22). Każdy z siedmiu rywali musi ukończyć cały wyścig bez rozbicia pojazdu. W rozszerzonej próbie po zmianie (ziarna 1–96) rywale ukończyli wszystkie 672 przeloty bez rozbicia.

## Kontrola po przebudowie skarp i tła

1. Na 48 i 110 m sprawdzić w cieniu i słońcu, czy przejście piasku w skałę nie zawiera prostej linii. Na 330 m podlecieć do prawej ściany i sprawdzić osadzenie odłamków z kokpitu.
2. Na 196 m porównać pionowe szczeliny pobliskich iglic z dalszym płaskowyżem. Na 560 m sprawdzić czytelność łuków serpentyny, a na 1800 i 2470 m czytelność kolejnych planów podczas skoku.
3. Powtórzyć na obniżonym poziomie jakości. Przy braku GLB pozostają modelowane skarpy z cieniowaniem i zastępcze bryły. Szczegóły map koloru i normalnych wymagają wczytania GLB.

Test geometrii porównuje pozycje, normalne, kolory oraz współrzędne tekstur na czterech łączeniach każdego przekroju trasy. Weryfikuje wyłącznie wierzchołki użyte do rysowania. Po zmianach przeszły testy łączeń, 24 próby pilota i przelot siedmiu rywali.

W Edge z WebGL po pięciu zmianach Dustveil → Crimson Rift → Dustveil na starcie za każdym razem było 118 geometrii i 39 tekstur. Powrót z jaskini zachował instancję trasy. W ujęciu na 495 m przy pełnej jakości licznik renderera pokazał 206 wywołań rysowania i 468 690 trójkątów. Na 2470 m było to 192 i 392 242.

W czterech próbach z automatycznym dostosowaniem jakości pilot ukończył skrót w 31,81 s, bez błędów WebGL. Poniżej podano odstępy między klatkami w milisekundach. Próby bez nagrywania obejmują zwykłe renderowanie wyścigu. Czas na zegarze gry przy długich klatkach odbiega od czasu rzeczywistego.

| Próba | Mediana przed wyścigiem | Mediana w locie | 95. percentyl w locie | Klatki powyżej 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Z nagrywaniem, pierwsza | 16,7 | 16,7 | 133,9 | 297 / 1211 |
| Z nagrywaniem, druga | 41,7 | 41,8 | 250,2 | 271 / 710 |
| Bez nagrywania, pierwsza | 41,6 | 99,9 | 166,7 | 531 / 653 |
| Bez nagrywania, powtórka po porównaniu obu wersji | 16,7 | 16,7 | 33,2 | 2 / 1787 |

W pierwszych trzech przelotach gra obniżyła jakość do poziomu 3. W pierwszej próbie bez nagrywania płynność była poniżej docelowych 30 FPS także po tej zmianie. W powtórce przy tej samej wersji gry jakość zmieniła się z 0 na 1 i wróciła do 0. Mediana odświeżania samej przeglądarki wahała się od 16,7 do 41,7 ms. Z tego względu różnicy względem historycznych pomiarów poniżej nie można w całości przypisać zmianom grafiki.

### Porównanie kosztu rysowania w jednej sesji

W tej samej sesji WebGL załadowano jednocześnie geometrię i GLB z `1051a2d` oraz nowy zestaw. Dla każdej pozycji kamery rysowano po jednej wersji na raz, odwracając kolejność w kolejnych ujęciach. Użyto punktów na 48, 330, 495, 560, 960, 1340, 1590, 1800, 2310, 2470, 2900 i 2980 m. Odczyt jednego piksela synchronizował pomiar z zakończeniem pracy GPU. Pominięto pierwszą klatkę i wzięto medianę z trzech kolejnych, następnie medianę z 12 widoków.

| Jakość | Poprzedni teren | Nowy teren | Różnica |
| --- | ---: | ---: | ---: |
| Pełna, poziom 0 | 18,35 ms | 19,60 ms | +1,25 ms |
| Najniższa, poziom 3 | 13,95 ms | 14,85 ms | +0,90 ms |

Pomiar obejmuje rysowanie statycznego kadru wraz z efektami końcowymi. Cały przelot obejmuje dodatkowo m.in. symulację, aktualizowanie sceny oraz oczekiwanie na następną klatkę przeglądarki.

## Próby w przeglądarce przed korektą skarp i tła

Microsoft Edge w trybie bezokienkowym, WebGL przez ANGLE i Intel UHD Graphics 620, okno 960 × 540. W grze z włączonym renderowaniem podawano wejścia pilota testowego. Pomiar obejmował odstępy między klatkami w czasie wyścigu. Na tej maszynie sama pętla przeglądarki bez rysowania miała medianę około 24 ms. Pomiar nie potwierdza stabilnych 60 FPS.

| Przelot | Mediana | 95. percentyl | Klatki powyżej 50 ms | Ukończenie |
| --- | ---: | ---: | ---: | ---: |
| Skrót, kamera za pojazdem, nagrywanie | 24,3 ms | 48,5 ms | 24 / 1200 | 31,81 s |
| Łuk, kokpit, nagrywanie | 24,3 ms | 48,8 ms | 28 / 1215 | 32,20 s |
| Osiem pojazdów w wyścigu | 24,6 ms | 49,4 ms | 31 / 1205 | 36,54 s |

W wyścigu z pełną stawką najsłabszą płynność miała jaskinia. W jej obrębie odnotowano 11 klatek powyżej 50 ms. Mediany sześciu sektorów wyniosły kolejno 24,6, 24,7, 24,7, 24,6, 24,5 i 24,5 ms, a 95. percentyle 49,6, 49,2, 49,7, 49,7, 49,0 i 49,2 ms.

W produkcyjnym podglądzie po załadowaniu gry pod kontrolą service workera otwarto mapę, odłączono sieć, przeładowano grę i ponownie uruchomiono Dustveil. W obu przypadkach gra otrzymała pełny GLB. Sprawdzono też usunięcie poprzedniej wersji pliku z własnego bufora.

Po pięciu cyklach Dustveil → Crimson Rift → Dustveil licznik WebGL po powrocie na start każdorazowo pokazał 114 geometrii i 36 tekstur. Powrót z jaskini na start zachował tę samą instancję trasy. W osobnej próbie pobranie GLB opóźniono o 8,5 s. Po przekroczeniu limitu załadował się model zastępczy. W oknie 390 × 844 przy DPR 2, po zmianie orientacji i na początkowo obniżonym poziomie jakości, pilot przeleciał skrót w 31,81 s z identycznymi międzyczasami jak w wersji z GLB.

**Przed przeniesieniem oprawy na kolejne mapy** pozostają pomiary na fizycznym telefonie po rozgrzaniu oraz obserwacja pierwszych prób 2–3 nowych graczy. Zmiana rozmiaru okna i testy sterownika w przeglądarce nie mierzą komfortu dotykowego sterowania ani łatwości odkrycia skrótu przez człowieka.
