# Dustveil Gorge po przebudowie

[Plan techniczny](plan-techniczny.md) · [Dane trasy](../../src/maps/map1_dustveil.ts) · [Testy regresji](../../scripts/test-dustveil.mjs)

## Co sprawdzić w locie

Oś trasy ma 3077,57 m, a brama mety stoi około 3025 m od początku osi. Za nią pozostaje miejsce na wyhamowanie. Pierwsze pięć bramek służy do wznawiania lotu.

| Odcinek | Zmiana | Wskazówka do próby |
| --- | --- | --- |
| Start → PK1 | Chłodny cień i nasłonecznione ściany, rozszerzenie do 49 m przed prawym łukiem | Wejść w łuk z obu stron. W przybliżeniu na 392 m korytarz ma 22 m. |
| PK1 → PK2 | Kotlina do 82 m, filar wysokości 48 m, ciaśniejsza linia po lewej | Spróbować przejść szeroko po prawej. Następnie ustawić się po lewej jeszcze przed filarem i porównać prędkość przy jaskini. |
| PK2 → PK3 | Nawrotka pod sklepieniem, bursztynowe i turkusowe skupiska kryształów | Sprawdzić czytelność łuku z kokpitu i powrót do bramki wewnątrz jaskini. |
| PK3 → PK4 | Wyjście na jasny płaskowyż, próg i poszerzone lądowanie | Wycelować w środek między turkusowymi światłami. |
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

- [Generator Blendera](../../scripts/blender/build_dustveil.py) tworzy cztery rodzaje brył w trzech poziomach szczegółowości. Paczka Meshopt z teksturami WebP zajmuje 1 786 996 bajtów. Współrzędne UV, albedo i normalne piasku i piaskowca mają wspólną podstawę proceduralną. Przyjęto rozmiar 1024 × 1024, stałą szorstkość materiałów oraz przyciemnienie wnęk w kolorach wierzchołków.
- [Geometria terenu](../../src/world/track/dustveil/terrain.ts) powstaje w Three.js z przekrojów trasy. Dzięki temu zmiany szerokości i nachylenia zachowują ciągłość. Podłoże i sufit używają tych samych trójkątów do kolizji i rysowania. Ściany mają uproszczoną granicę przy krawędzi korytarza. Filar ma trzy zwężające się ku górze bryły. Gruz przy krawędziach jest dekoracyjny.
- [Ładowanie](../../src/world/track/dustveil/kit.ts) następuje przy wyborze mapy. Po błędzie lub przekroczeniu 6,5 s pobierania wchodzą zastępcze modele proceduralne. Model pozostaje stały w trakcie lotu. [Poziomy jakości](../../src/world/track/dustveil/quality.ts) ograniczają szczegóły i cienie, później rozdzielczość oraz poświatę. Próg uwzględnia tempo odświeżania zmierzone w menu.

## Wyniki automatycznych prób

Zastosowano sterowanie silnikami w symulacji 120 Hz. Od PK1 do PK2 prędkość początkowa wynosiła 95 m/s. W obu wariantach ten sam sterownik wybierał punkt docelowy około 0,55 s przed pojazdem. Wyniki opisują konkretne przeloty testowe. Czasy medali i rekordy pozostały bez zmian.

| Przelot | Długość | Czas | Najmniejszy zapas przy filarze |
| --- | ---: | ---: | ---: |
| Szeroko | 561,06 m | 5,392 s | 5,37 m |
| Skrót | 544,85 m | 4,917 s | 3,87 m |
| Szeroko z nitro | 559,63 m | 4,592 s | 3,72 m |
| Skrót z nitro | 543,77 m | 4,233 s | 4,32 m |

- Po uwzględnieniu promienia kolizji 2,1 m szerokość dostępna dla środka pojazdu w przekroju filaru wyniosła 13,51 m. Promienie poprowadzone od PK1 na wysokości lotu dochodzą do obu przejść. Bezpośrednio w kierunku filaru wykrywają skałę. Sprawdzono orientację trójkątów podłoża, prześwit i położenia po wznowieniu lotu.
- Warianty podstawowy, Nitro, Cooled i Flying ukończyły po dwa pełne przeloty i po pięć przelotów od kolejnych bramek. Łącznie 28 ukończeń. Ta część testów działa bez przeglądarki i bez tekstur.
- Siedmiu rywali z ziarnem 7 ukończyło wyścig bez rozbicia. W trakcie testów wykryto błąd zaokrąglania dystansu w [AiRoute](../../src/race/AiRoute.ts). Ostatnia próbka zapisana w 32 bitach wypadała o 0,053 mm przed końcem trasy. Wspólna tablica dystansów używa teraz precyzji 64-bitowej.

## Próby w przeglądarce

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
