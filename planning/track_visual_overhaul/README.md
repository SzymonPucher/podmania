# Nowa oprawa tras w Podmanii

**Pierwszym wzorcem będzie cała Dustveil Gorge, od startu po metę.** O powodzeniu zmian zdecydują jakość krajobrazu i frajda z lotu. Gracz ma poczuć prędkość w ciasnym kanionie i swobodę po wylocie na otwartą przestrzeń.

[Przebudowa tras w Podmanii krok po kroku](plan-techniczny.md) · [Pozostałe 69 tras. Krajobrazy i próby w grze](pozostale-trasy.md)

[Dustveil Gorge po przebudowie. Modele, komendy i wyniki testów](dustveil-weryfikacja.md)

## Zakres

- **Gruntownie przebudować wygląd tras.** Zachować charakter poszczególnych map i dopracować kształty terenu, materiały oraz oświetlenie.
- **Dopuścić duże lokalne poszerzenia i zwężenia.** Zmiany mogą wpływać na dostępną przestrzeń i linię lotu. Konkretne miejsca i szerokości dobierzemy do każdej trasy.
- **Dać graczowi swobodę lotu i naturalne skróty.** Otwarta przestrzeń ma pozwalać na szeroki, łatwiejszy manewr oraz krótszy, wymagający większej precyzji przelot między skałami.
- **Dobrać narzędzia graficzne.** Określić rolę Blendera i opisać, jak przenieść gotowe modele oraz materiały do gry.
- **Automatycznie dopasowywać jakość grafiki.** Na komputerach celem jest 60 klatek na sekundę, na słabszych telefonach co najmniej 30. Mocniejszy sprzęt ma pokazać więcej detali.
- **Najpierw ukończyć Dustveil Gorge, potem pozostałe 69 tras.** Po sprawdzeniu wzorca przenieść rozwiązania na 59 pozostałych [tras czasowych](../../src/maps/mapRegistry.ts) i 10 [tras wyścigowych](../../src/maps/campaign/campaignMaps.ts).

## Wybrany styl

**Wzorem jest lewy kadr.** Skały mają naturalne proporcje, wyraziste sylwetki i szerokie, płynne podcięcia. W pustynnym kanionie ciepłe, złote krawędzie kontrastują z chłodnym cieniem. Drobne szczegóły pozostają przy krawędziach toru, żeby przy dużej prędkości było widać kierunek lotu.

![Porównanie stylów kanionu w Podmanii. Wybrano lewy kadr.](assets/dustveil-style.png)

*Porównanie koncepcyjne przygotowane w ImageGen. Lewy wariant określa kierunek graficzny krajobrazu. Wygląd pojazdu i dokładny układ zakrętu są przykładowe. Efekt w grze wymaga sprawdzenia podczas lotu.*

## Inspiracje wizualne

- **Zdjęcia 1–2.** Wygładzone, podcięte ściany piaskowca, wąski pas nieba, ciepłe krawędzie skał i chłodny cień przy dnie.
- **Zdjęcia 3–4.** Pionowe kolumny bazaltu o różnej wysokości, odłamki przy brzegu i rzeka wijąca się między klifami.
- **Ilustracja 5 i zdjęcie 6.** Rozległe płaskowyże, formacje widoczne z daleka i kontrast między otwartą przestrzenią a głębokim wąwozem.

## Co zachęci do kolejnego przelotu

W [pierwszej analizie](../review_1.md#L20-L52) najważniejszy jest płynny wzrost ryzyka, w [drugiej](../review_2.md#L53-L104) krótka próba i swoboda wyboru linii, a w [trzeciej](../review_3.md#L180-L215) widoczność oraz próby z nowymi graczami. [Późniejszy projekt tras](../new_implementation_plan.md#L15-L32) przenosi te wnioski do Podmanii. Wykorzystujemy je przy obecnym układzie map.

**Motyw przewodni Dustveil to utrzymanie prędkości między ciasnym kanionem a otwartym terenem.** Najpierw gracz uczy się ustawić do łuku. Później może wykorzystać tę umiejętność przy filarze i na wylocie z jaskini. Większość drobnych błędów powinna kosztować prędkość i dawać szansę na korektę.

**Proponowane kryteria.** Pierwsza decyzja w 3–5 sekund od ruszenia. Około 1,5 sekundy widoczności przed ważnym wyborem, co przy 360 km/h daje 150 m. Gracz ma odnaleźć drogę bez podpowiedzi i móc ukończyć trasę od każdej bramki. Ponowna próba zachowuje ułożenie przeszkód i nie wymaga ponownego pobrania modeli.

## Dustveil Gorge od startu do mety

Poniższa propozycja zachowuje [sześć istniejących sektorów](../../src/maps/map1_dustveil.ts#L17-L60). Każdy z nich ma wyróżniać się krajobrazem i pomóc graczowi przewidzieć kolejny manewr.

| Odcinek | Proponowany wygląd | Co sprawdzić w locie |
| --- | --- | --- |
| 1. Start | Szeroka niecka z płaskowyżami na horyzoncie. Warstwy piaskowca skręcają ku wlotowi do kanionu. | Czy gracz od razu widzi pierwszy zakręt? |
| 2. Serpentyny | Zacieniona szczelina otwiera się na słoneczną kotlinę. Filar wskazuje kolejne zwężenie. | Czy wyjście widać z obu skrajów kotliny? |
| 3. Jaskinia | Podcięty strop i kryształy na zewnętrznej stronie nawrotu. Światło dzienne stopniowo zanika. | Czy po wlocie w cień widać wewnętrzną krawędź zakrętu? |
| 4. Skok z płaskowyżu | Za wylotem z jaskini odsłaniają się warstwy odległych skał. Jasna krawędź odcina się od tła. | Czy gracz widzi próg i miejsce lądowania bez oślepienia? |
| 5. Zeskok z klifu | Cofnięte półki i delikatna mgiełka podkreślają głębokość niecki. | Czy dno pozostaje widoczne w trakcie opadania? |
| 6. Finisz | Dwie asymetryczne iglice obramowują szykanę. Za nimi teren otwiera się wokół mety. | Czy brama wyróżnia się na tle skał z obu stron szykany? |

### Serpentyny jako pierwsza próba w ramach mapy

> **Aktualizacja, 1 stycznia 2027.** Propozycja kotliny z filarem nie jest już używana. Serpentyny mają układ z oryginalnej trasy.

**Dustveil Gorge, między pierwszym a drugim punktem kontrolnym.** Na serpentynach przed jaskinią szerokość zapisana w projekcie wynosi obecnie 21–24 m, a wysokość ścian rośnie z 30 do 40 m. Ten odcinek pozwoli ocenić skały z bliska, a następnie sprawdzić, czy gracz widzi dalszą drogę po wyjściu z cienia. [Opis trasy w kodzie](../../src/maps/map1_dustveil.ts#L23-L33)

1. **Wlot w szczelinę.** Wygładzone, asymetryczne ściany zbliżają się do siebie. Górna krawędź łapie ciepłe światło, a przy dnie pozostaje chłodny cień.
2. **Otwarcie na kotlinę.** W proponowanym układzie oświetlony filar rozdziela linie lotu. Szeroki łuk daje miejsce na poprawienie kursu. Skrót między filarem a ścianą pozwala ściąć zakręt, jeśli gracz wcześnie ustawi pojazd.
3. **Powrót do kanionu.** Obie linie łączą się przed drugą bramką. Gracz ma czas wyprostować tor lotu i przygotować się do wejścia w jaskinię.

**Dwie linie w jednej kotlinie** · Proponowany układ z góry, bez skali.

![Kotlina przed jaskinią w Dustveil Gorge](assets/dustveil-kotlina.svg)

**Kolizje i bramka.** Jedna szeroka sekcja trasy wystarczy do ominięcia filaru z obu stron. Proponujemy dopasować do jego podstawy kilka prostych brył kolizji. Wspólną bramkę ustawić na odcinku o stałej szerokości, z wolnym środkiem na bezpieczny restart. [Przeszkody](../../src/world/TrackBuilder.ts#L777-L812) · [Punkty kontrolne i restart](../../src/world/CheckpointSystem.ts#L251-L312)

**Sprawdzenie w ruchu.** Przelecieć każdą linię z dopalaczem z widokiem z kokpitu i zza pojazdu. Sprawdzić, czy szczelina jest widoczna przed wyborem linii, kamera nie wchodzi w skałę, a gra w obu przypadkach zalicza tę samą bramkę. [Kamera pościgowa](../../src/world/ChaseCamera.ts#L43-L107)

**Skalne mosty na kolejnych odcinkach.** Jeśli skrót biegnie pod łukiem, jego spód wymaga osobnego sprawdzenia kolizji. [Obecny model stropu](../../src/world/TrackBuilder.ts#L511-L533) zakłada lot poniżej najniższego sklepienia. Na początek proponujemy boczną szczelinę przy filarze.

**Skala poszerzeń.** [Sandstone Funnel Rally](../../src/maps/map38_sandstone_funnel.ts#L22-L45) ma już odcinek o szerokości do 165 m. To dobry punkt odniesienia do oceny panoramy i widoczności. Dla łatwej trasy Dustveil Gorge proponujemy łagodniejszy powrót z kotliny do wąwozu.

## Proponowane narzędzia i podział pracy

**Blender na pierwszy odcinek.** Wyrzeźbić duże uskoki, przewieszenia i krawędzie na tle nieba. Drobne pory i spękania przenieść ze szczegółowej rzeźby na tekstury lżejszego modelu, razem z zacienieniem wnęk. Wyeksportować gotowe modele i materiały w formacie GLB. Projekt korzysta już z takiego eksportu dla pojazdu. [Wypiekanie tekstur w Cycles](https://docs.blender.org/manual/en/latest/render/cycles/baking.html) · [Eksport glTF](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html) · [Eksporter w projekcie](../../scripts/blender/podkit.py#L617-L626)

**Three.js w grze.** Rozmieścić skały wzdłuż trasy, dopasować kolizje do widocznych krawędzi i rozdzielić materiał ścian od podłoża. Dzisiaj teren przyjmuje cień, ale sam go nie rzuca. Warto sprawdzić, czy uproszczone modele w pobliżu gracza pozwolą rzucać wyraźne cienie przy akceptowalnym czasie renderowania klatki. [Obecny materiał i cienie](../../src/world/track/terrainMesh.ts#L932-L986)

**Kolejne krajobrazy.** Na zakręcie z brodem w [Ember Creek Run](../../src/maps/map32_ember_creek_run.ts#L28-L41) można przetestować grupy spękanych kolumn o różnych wysokościach przygotowane w [Geometry Nodes](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/instances.html). Przy wodzie dodać pas mokrego kamienia i nieregularny brzeg.

**Opcjonalne programy.** [Gaea](https://docs.gaea.app/reference/nodes/simulate/erosion) przyda się do erozji szerokich dolin i płaskowyżów. [Substance 3D Designer](https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/exporting-bitmaps) ułatwi tworzenie wielu odmian materiałów, np. suchego, mokrego i pokrytego osadem bazaltu. Potrzebę ich użycia można ocenić po pierwszej próbie w Blenderze.

## Jak dopasować grafikę do sprzętu

Proponujemy dobierać szczegółowość grafiki na podstawie płynności gry. [Obecny licznik](../../src/main.ts#L1495-L1512) pokazuje uśredniony wynik. Gra stosuje [wspólne ustawienia renderowania](../../src/main.ts#L207-L250) i wymaga dodania automatycznej regulacji.

- **Przed startem** dobrać wariant tekstur, jakość cieni i liczbę świateł w jaskini. Przygotować materiały podczas [ładowania trasy](../../src/main.ts#L547-L575), zanim gracz ruszy.
- **Podczas lotu** po utrzymującym się spadku płynności ograniczać najpierw drobne kamienie i odległe cienie. W razie potrzeby stopniowo zmniejszyć rozdzielczość obrazu. Przywracać detale po dłuższym okresie stabilności, żeby uniknąć migotania.
- **Na każdym urządzeniu** utrzymać te same granice lotu, duże sylwetki skał, widoczność wyjść i przeszkód. Zmiana jakości lub obrót telefonu nie mogą zmieniać sposobu pokonania zakrętu.

## Jak ocenić wzorzec przed kolejnymi mapami

**Wrażenia z lotu.** Zaprosić do prób 2–3 osoby nieznające nowego układu. Za pierwszym razem sprawdzić, czy rozpoznają szeroką linię i miejsca lądowania. Przy kolejnych przelotach obserwować, gdzie odkrywają skrót, próbują innej linii albo muszą hamować, bo zbyt późno zauważyły przeszkodę. Jeśli to samo miejsce przerywa kolejne próby, poprawić widoczność i przestrzeń na korektę.

**Obraz i kolizje.** Porównać nagrania z obu kamer przed zmianą i po niej, przy zwykłym locie i z dopalaczem. W sześciu sektorach sprawdzić widoczność, zgodność skał z kolizjami, działanie punktów kontrolnych, lądowania i poziom trudności.

**Płynność.** Porównać rzeczywiste odstępy między klatkami podczas powtarzalnego przelotu całej trasy. Cele odpowiadają około 16,7 ms na klatkę na komputerze i 33,3 ms na słabszym telefonie. Odnotować typowy czas klatki, czas, w którym mieści się 95% klatek, oraz zacięcia powyżej 50 ms.

**Najtrudniejsze ujęcia.** Powtórzyć wylot na kotlinę, wyjście z jaskini i skok nad klifem, także na rozgrzanym telefonie. Sprawdzić czas ładowania i zużycie pamięci. Wyniki pozostają do zmierzenia na konkretnych urządzeniach.

## Kolejność realizacji

[Pełny plan techniczny w 12 krokach](plan-techniczny.md) zawiera proponowane wymiary, zestaw modeli z Blendera, sposób integracji w Three.js i warunki odbioru.

| Kroki | Praca | Warunek przejścia dalej |
| --- | --- | --- |
| 1–3 | Nagrać stan obecny i zbudować kotlinę z prostych brył. | Dwie czytelne linie prowadzą do wspólnej bramki. |
| 4–5 | Wyrzeźbić piaskowiec i sprawdzić materiały po eksporcie. | W grze zachowują się skala, sylwetka i kierunek warstw. |
| 6–9 | Połączyć modele z trasą, dodać cienie, obsługę ładowania i regulację jakości. | Skrót i kolizje są stałe na każdym poziomie grafiki. Zmierzone wyniki potwierdzają płynność. |
| 10–11 | Wykończyć sześć sektorów i przeprowadzić próby z graczami. | Trasę da się ukończyć bez znajomości skrótu. Kolejne próby pozwalają poprawiać linię. |
| 12 | Przenieść sprawdzone rozwiązania na 69 pozostałych map. | Każda trasa przeszła indywidualną próbę. W wyścigach sprawdzono także zachowanie rywali. |

[Zestawienie pozostałych 69 tras](pozostale-trasy.md) opisuje charakterystyczny element i próbę dla każdej z nich. Proponowana kolejność obejmuje 8 tras pustynnych, 11 wulkanicznych, 10 z geodami, 11 na skalistych pustkowiach, 10 lodowcowych, 9 nad przepaściami i 10 kosmicznych.

## Odłożone na koniec

**Rekordy i porównywalność czasów.** Wrócić do nich po dopracowaniu wyglądu i frajdy z lotu, kiedy geometria tras będzie ustalona. Rozstrzygnięcie tej kwestii nie warunkuje oceny mapy wzorcowej.
