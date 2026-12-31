# Przebudowa tras w Podmanii krok po kroku

[Plan główny](README.md) · [Pozostałe 69 tras](pozostale-trasy.md)

**Cel pierwszego etapu** to kompletna Dustveil Gorge, która daje frajdę już przy pierwszej próbie i zachęca do poprawiania linii przy kolejnych. Na początku sprawdzimy jeden zakręt od projektu po przelot na telefonie. Dopiero po odbiorze wszystkich sześciu sektorów zaczyna się praca nad pozostałymi mapami.

Plan opiera się na stanie projektu [8d4dacb](https://github.com/SzymonPucher/podmania/tree/8d4dacb0d231faaca2a5af2e783bb1a4958394df/). Nazwy nowych plików, liczby modeli, wymiary, czasy widoczności i progi regulacji poniżej są propozycjami do sprawdzenia. Wydajność trzeba zmierzyć podczas realizacji.

## 1. Ustalić, czego gracz uczy się na tej trasie

**Motyw Dustveil** to utrzymanie prędkości między ciasnymi i otwartymi odcinkami dzięki wczesnemu ustawieniu pojazdu. Najpierw gracz poznaje szeroki łuk. Potem odkrywa ciaśniejszą linię przy filarze. Na wylocie z jaskini odpowiednie ustawienie pomaga trafić w miejsce lądowania.

Przekładamy na projekt wnioski z [analizy ryzyka i rytmu](../review_1.md#L21-L52), [analizy powtarzalności prób](../review_2.md#L50-L103), [przeglądu czytelności i testów z graczami](../review_3.md#L180-L215) i [późniejszego planu tras](../new_implementation_plan.md#L15-L32). Dawne numery odnosiły się do innego zestawu map. Dla każdej trasy punktem odniesienia jest jej obecna definicja.

| Wniosek z analiz | Jak zastosować go w Dustveil | Co obserwować |
| --- | --- | --- |
| Krótka, angażująca próba | Zachować charakter krótkiego sprintu. Pierwsze ustawienie do łuku zaproponować w ciągu 3–5 s od ruszenia. | Czy po restarcie od razu jest co robić? Czy krajobraz nie wymusił dłuższej prostej? |
| Trudność rośnie razem z ambicją | Dać początkującemu szeroką linię. Precyzyjny wlot w szczelinę ma nagradzać utrzymanie prędkości. | Czy umiarkowany błąd można skorygować? Czy skrót wymaga powtarzalnej precyzji? |
| Dobra widoczność przy dużej prędkości | Użyć światła, krawędzi i sylwetek skał. Cel próbny to około 1,5 s widoczności przed ważnym wyborem. | Przy 360 km/h odpowiada to 150 m, a przy 400 km/h około 167 m. Oceniać z obu kamer przy rzeczywistej prędkości. |
| Kilka okazji do poprawy | Sprawdzić po jednej decyzji w każdym sektorze. Poprawa wejścia powinna pomagać na wyjściu. | Czy gracz po przelocie potrafi wskazać, gdzie spróbuje inaczej? |
| Szybki powrót do gry | Zachować układ przeszkód i gotowe zasoby między próbami. Zapewnić możliwość wznowienia z każdej bramki. | Czy restart za każdym razem działa bez ponownego pobierania modeli i daje taki sam prześwit? |

**Warunek przejścia dalej.** Da się opisać trasę jednym zdaniem i wskazać miejsce, w którym każda forma terenu pomaga podjąć decyzję. Nowe elementy, które mylą kierunek albo zasłaniają lądowanie, przesunąć poza pole manewru.

## 2. Zmierzyć stan obecny i zaplanować porównanie

Przygotować powtarzalny przelot testowy od startu do mety. Zachować ślad pozycji i kierunku pojazdu oraz próbki sterowania według kroków fizyki. [Podmania symuluje lot w 120 Hz](../../src/pod/PodConfig.ts#L209). Ślad pozycji służy do porównania obrazu, a wejścia do sprawdzania kolizji w tej samej wersji trasy i przeglądarki. Po zmianie geometrii nagrać poprawną nową linię i porównywać odpowiadające sobie odcinki.

- Wybrać komputer i słabszy telefon do testów. Zapisać model, przeglądarkę, rozdzielczość, skalę obrazu, tryb zasilania i odświeżanie. Użyć tych samych ustawień w kolejnych próbach.
- Dla widoku zza pojazdu i z kokpitu zapisać po jednym ujęciu w każdym sektorze oraz nagrania z dopalaczem. Osobno zmierzyć pierwszy start, powrót na mapę i restart.
- Porównać co najmniej trzy pełne przeloty po rozgrzaniu. Mierzyć odstępy między klatkami, najdłuższe przycięcia, liczbę wywołań rysowania w całej klatce, trójkąty oraz liczbę aktywnych tekstur i modeli. Zanotować rozmiar pobieranych plików.

**Wynik.** Zestaw ujęć i tabela pomiarów z podziałem na sektory. Wykorzystać [surowy odstęp między klatkami](../../src/main.ts#L1495-L1512) przed ograniczeniem kroku czasu. Pominąć pauzę, ładowanie i powrót z nieaktywnej karty w statystyce lotu. Rejestrować je osobno.

## 3. Zbudować próbny układ kotliny z prostych brył

W [map1_dustveil.ts](../../src/maps/map1_dustveil.ts#L17-L60) zachować rytm zakrętów i zmieniać szerokość oraz wysokość ścian lokalnie. Zakres próby wyznaczają dwie pierwsze bramki. Dystans odczytać z wygenerowanej trasy, ponieważ komentarze w pliku podają przybliżone metry.

**Pierwszy wariant do testu.** Przejść od korytarza o szerokości około 22 m przez kotlinę szeroką na 70–90 m do około 21–24 m przed jaskinią. Wewnątrz zostawić szeroki łuk i szczelinę o użytkowej szerokości 12–16 m obok filaru. Sprawdzić, czy skrót rzeczywiście skraca tor lotu, gdy gracz ustawi się wcześniej. Poszerzyć go lub przesunąć filar, jeśli zasłania wybór.

- W [definicji mapy](../../src/types.ts#L131-L174) zapisać położenie filaru względem odcinka między bramkami, przesunięcie w bok, obrót, rozmiar i bryły kolizji. Przykładowo filar stoi w połowie sektora, po wewnętrznej stronie zakrętu. Opis położenia powinien działać także po zmianie liczby przekrojów.
- W [TrackBuilder](../../src/world/TrackBuilder.ts#L255-L278) po ustaleniu profilu i podłoża wyznaczyć pozycję obiektu w świecie. Do fizyki i grafiki przekazać tę samą pozycję. Sprawdzić przekroje na obu brzegach zakrętu i wygładzić miejsca, w których ściany nachodzą na siebie.
- Dla krótkiego skrótu przy filarze wykorzystać jeden korytarz i kilka dopasowanych brył kolizji. [Istniejące rozwidlenia](../../src/world/track/forkBuilder.ts) zachować dla tras z osobnymi odnogami. Sprawdzić fizyczne przejście przy [promieniu kolizji pojazdu 2,1 m](../../src/pod/PodConfig.ts#L87).

**Próba.** Przelecieć szeroką linię bez dopalacza oraz obie linie z dopalaczem. Zmierzyć od pierwszego czytelnego widoku przejścia do chwili, w której trzeba się zdecydować. Oceniać różnicę w ustawieniu i prędkości na wspólnej bramce. Jeśli kotlina zachęca do lotu idealnie prosto przez środek, skorygować przesunięcie wlotu i wylotu.

## 4. Przygotować zestaw skał w Blenderze

Użyć dostępnego Blendera 5.3. Zaimportować pomocnicze przekroje kotliny z pozycjami kamer, granicami lotu i obrysem pojazdu. Przyjąć metr jako jednostkę, ustawić punkt odniesienia u podstawy każdego modułu i sprawdzić kierunek po eksporcie jednym modelem o znanym rozmiarze.

| Modele do pierwszej próby | Po co je wykonać | Jak sprawdzić |
| --- | --- | --- |
| Ściana wklęsła, wypukła i z podcięciem | Zbudować duże falujące warstwy widoczne w lewym kadrze. | Z poziomu lotu krawędź ma zmienny obrys. Łączenia znikają w załamaniach skały. |
| Filar i dwa warianty iglic | Wskazać skrót i rozróżnić kolejne zakręty. | Filar rozpoznaje się po sylwetce nawet w cieniu i z daleka. |
| Dwie półki, kilka odłamków i skupiska gruzu | Pokazać skalę ściany oraz jej połączenie z piaskiem. | Przy samej ścianie brak lewitujących kamieni i niewidocznych przeszkód. |
| Portal jaskini, fragment stropu i skupisko kryształów | Pokazać ciągłość skały na granicy światła. | Z obu kamer widać nawrotkę i zachowany prześwit. |
| Dwa płaskowyże i dalekie grzbiety | Zbudować panoramę po wyjściu z jaskini i nad przepaścią. | Widać różne plany przestrzeni, a lądowanie odcina się od tła. |

**Kolejność modelowania.** Zacząć od ściany i filaru. Najpierw dopracować bryłę na tle nieba, następnie warstwy i podcięcia, na końcu drobne spękania. Przygotować trzy wersje szczegółowości, od bliskiej do dalekiej, i prosty model rzucający cień. W [Geometry Nodes](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/instances.html) rozmieścić warianty odłamków z powtarzalnym układem.

**Wynik.** Edytowalna scena źródłowa i zestaw nazwanych obiektów. Na odcinku próbnym sprawdzić wielkość, sylwetkę i prześwit, zanim powstaną odmiany dla reszty trasy.

## 5. Wypiec materiały i sprawdzić eksport

W Blenderze rozłożyć współrzędne tekstur na prostszej siatce bez rozciągania na pionowych ścianach. W [Cycles](https://docs.blender.org/manual/en/latest/render/cycles/baking.html) przenieść detale rzeźby na mapę normalnych i zapisać osobno zacienienie wnęk. Rozdzielić materiał piasku, piaskowca i osypiska. Kierunkowe światło słoneczne pozostawić grze, żeby po obróceniu modułu cień padał we właściwą stronę.

- Zacząć od współdzielonych zestawów tekstur 2048 × 2048 dla bliskich skał i 1024 × 1024 dla lżejszego wariantu. Zmieniać rozmiary według ujęć oraz pamięci urządzenia. Kolor bazowy zapisać w sRGB. Normalne, zacienienie i szorstkość traktować jako dane. [Zarządzanie kolorem w Three.js](https://threejs.org/manual/pages/color-management.html)
- Przy eksporcie sprawdzić kanały wspólnej tekstury. Czerwony odpowiada za zacienienie, zielony za szorstkość, niebieski za metaliczność. Dla kamienia metaliczność powinna być zerowa. Zweryfikować przypisanie zacienienia również po odczycie modelu. [Materiały glTF w Blenderze](https://docs.blender.org/manual/en/5.1/addons/import_export/scene_gltf2.html)
- Utworzyć osobny skrypt eksportu środowiska w `scripts/blender/`, wzorowany na [eksporterze pojazdów](../../scripts/blender/podkit.py#L617-L626). Na kopii eksportowej zastosować potrzebne modyfikatory i utrwalić wynik węzłów. Zachować edytowalne źródło.

**Przykład nazewnictwa.** Zestaw `sandstone` zawiera obiekty `pillar_a_lod0`, `pillar_a_lod1`, `pillar_a_lod2` oraz `pillar_a_shadow`. Eksport GLB z kompresją Meshopt i teksturami WebP trafi do proponowanego katalogu `src/assets/models/environment/`. Wspólne modele przechowywać w jednym zestawie na środowisko, a wyjątkowe obiekty w osobnym pliku trasy.

**Próba.** Po wczytaniu do gry porównać kierunek warstw, wielkość, orientację normalnych, cienie i obrys z Blenderem. Odrzucić zestaw z brakującymi wymaganymi obiektami, błędną skalą lub materiałem. Sprawdzić model również przy niskim słońcu i podczas szybkiego mijania.

## 6. Oddzielić wygląd krajobrazu od symulacji

**Źródło danych.** Definicja mapy ustala szerokość, położenie filaru, kształt prześwitu i bramki. [TrackBuilder](../../src/world/TrackBuilder.ts#L273-L279) nadal buduje synchronicznie przejezdny teren i kolizje. Proponowana warstwa krajobrazu w `src/world/track/` pobiera już wyznaczone położenia. Dobiera do nich obiekty i materiały odpowiedniej jakości.

| Przypadek | Co robi symulacja | Co widzi gracz |
| --- | --- | --- |
| Komplet modeli jest dostępny | Wyznacza granice na podstawie danych mapy. | Rzeźbiony filar i szczegółowe ściany. |
| Telefon zmniejsza szczegółowość | Zachowuje te same granice, prześwit i położenie przeszkód. | Prostsze skały z tym samym obrysem przy skrócie. |
| Zabrakło pliku z filarem | Zachowuje kolizję i dwie linie lotu. | W tym samym miejscu pojawia się zastępcza bryła o pasującym obrysie. |
| Symulacja rywali bez obrazu | Buduje tę samą trasę bez pobierania modeli. | Powstaje raport z przebiegu wyścigu. |

**Pułapka w obecnym kodzie.** [Generowanie terenu](../../src/world/track/terrainMesh.ts#L48-L66) dobiera 32 albo 96 podziałów w poprzek dla całej mapy. [Te same pozycje wierzchołków](../../src/world/track/terrainMesh.ts#L853-L908) współtworzą fizykę. W pierwszej próbie zmieniać szerokość zwykłych przekrojów. Szczegóły rzeźby dostarczać oddzielnymi modelami. Przy wymianie dekoracji zachować wszystkie rejestracje przeszkód.

**Próba.** Te same wejścia odtwarzane krok po kroku w jednej przeglądarce muszą dawać taki sam przebieg lotu, punkty kontrolne i kolizje we wszystkich profilach oraz bez pliku GLB. Na skrócie sprawdzić skrajne wysokości i lot nad górną krawędzią. Dla przejścia pod łukiem uwzględnić [kolizję spodu sklepienia](../../src/world/track/elements/caves.ts#L473-L486).

## 7. Załadować zestaw mapy i kontrolować pamięć

1. W [ekranie ładowania](../../src/main.ts#L547-L575) pobrać wyłącznie zestaw bieżącego środowiska i dodatki mapy. Wykorzystać wzorzec [GLTFLoader z dekoderem Meshopt](../../src/pod/PlayerPodModel.ts#L51-L55). Przed startem wybrać gotowe modele albo widoczne odpowiedniki zastępcze, następnie skompilować materiały i wyrenderować klatkę próbną.
2. Przypisać każde żądanie do wybranej sceny. Wynik opóźnionego pobrania wykorzystać najwcześniej przy kolejnym bezpiecznym załadowaniu. Podczas manewru filar nie może nagle zmieniać kształtu.
3. Przechowywać zasoby współdzielone osobno od obiektów odcinka. Przy [zmianie mapy](../../src/main.ts#L457-L497) zwolnić bufory instancji, materiały i tekstury, których już nic nie wykorzystuje. Na restarcie i po powrocie do bramki od razu przywrócić właściwe fragmenty krajobrazu.
4. Zastosować wersjonowane adresy zasobów względem katalogu gry. Sprawdzić [produkcyjny mechanizm pamięci podręcznej](../../public/sw.js#L39-L76) przy aktualizacji, ograniczonym miejscu i bez sieci. Ograniczyć bufor krajobrazów do używanych zestawów i usuwać wyłącznie własne przestarzałe wpisy.

**Próba.** Powtórzyć cykl Dustveil → inny krajobraz → Dustveil pięć razy. Po rozgrzaniu pamięć i liczba zasobów powinny się stabilizować. Zasymulować niedostępny plik, wolne pobieranie, szybki powrót do menu i restart wewnątrz jaskini. Sprawdzić, czy nie ma podwójnych dekoracji, znikających przeszkód ani ponownego ładowania przy restarcie.

## 8. Zbudować oświetlenie i głębię lewego kadru

**Bliski plan.** Na brzegu ścieżki połączyć jaśniejszy piasek z ciemniejszym gruzem. Prowadzić warstwy według wysokości skały. Na modelach z szarym materiałem sprawdzić, czy krawędzie prowadzą wzrok. Po nałożeniu barw ograniczyć drobny kontrast na środku toru.

**Kanion.** [Główna siatka](../../src/world/track/terrainMesh.ts#L932-L986) przyjmuje cień. [Obszar cieni słonecznych](../../src/world/EnvironmentSetup.ts#L324-L339) obejmuje około 64 × 64 m wokół gracza. Połączyć zacienienie wnęk i przybliżone zacienienie dna na podstawie otwarcia wąwozu z dynamicznymi cieniami uproszczonych brył blisko gracza. Usunąć widoczne przeskoki na granicy tego obszaru.

**Widok w dal.** Zastąpić widoczne [proste bryły płaskowyżów i iglic](../../src/world/track/elements/featureProps.ts#L1398-L1403) rzeźbionymi sylwetkami. Zmniejszać kontrast kolejnych planów wraz z odległością. Przejście w jaskinię oprzeć na [istniejącej zmianie oświetlenia i mgły](../../src/world/EnvironmentSetup.ts#L370-L382), sprawdzając, czy tempo zmiany jest podobne przy 30 i 60 FPS.

**Próba.** Zestawić ujęcia przed zmianą i po niej, przy tej samej kamerze i pozycji. Na zatrzymanym obrazie rozpoznawalne są warstwy skał. W locie gracz odczytuje skrót, wlot do jaskini i lądowanie. Jeżeli światło, pył lub kryształy zasłaniają którykolwiek z tych punktów, zmniejszyć ich intensywność lub przesunąć źródło.

## 9. Dobrać szczegółowość i automatyczną regulację jakości

**Najpierw ograniczyć pracę poza kadrem.** Grupować powtarzające się skały według modelu, materiału i fragmentu trasy. Jako punkt startowy wykorzystać [podział terenu na 48 przekrojów](../../src/world/track/trackMath.ts#L8). [Bieżąca funkcja instancjonowania](../../src/world/TrackBuilder.ts#L1313-L1338) wyłącza pomijanie grup poza kadrem. Dla nowych grup policzyć granice po rozmieszczeniu skał i zezwolić na odrzucanie całych grup. [InstancedMesh w Three.js](https://threejs.org/docs/pages/InstancedMesh.html)

**Następnie dobrać wariant modelu.** Kształt widoczny na dużej części ekranu otrzymuje pełny detal, dalsze formacje uproszczoną bryłę. Stosować różne progi przy zbliżaniu i oddalaniu. Przy nagłym nawrocie, skoku i restarcie sprawdzić, czy skały nie pojawiają się z opóźnieniem.

| Moment | Proponowana regulacja | Co pozostaje stałe |
| --- | --- | --- |
| Ładowanie | Wybrać rozmiary tekstur, jakość cieni i liczbę świateł po wstępnej ocenie wydajności i poprzednim pomiarze. | Układ trasy, duże bryły i oznaczenia. |
| Dłuższy spadek płynności | Po około 2 s przekraczania budżetu ograniczyć odległe dekoracje i dynamiczne cienie. Dopiero potem zmniejszać skalę obrazu małymi krokami. | Czytelność skrótu, krawędzi i bramek. |
| Płynny lot z zapasem | Po około 8 s stabilnej pracy przywracać jeden poziom naraz. Nie reagować na jedną wolną klatkę. | Rytm lotu i zachowanie kamery. |
| Obrót telefonu | Zachować dobraną skalę i wspólnie przeliczyć rozmiary renderera, buforów efektów i poświaty. | Wybrany profil oraz pole manewru. |

**Pomiar.** Cel na komputerze to 60 FPS, czyli około 16,7 ms na klatkę, na słabszym telefonie minimum 30 FPS, czyli około 33,3 ms. Mocniejsze telefony mogą celować w 60 FPS. Porównać wynik całego lotu i każdego sektora. Raportować medianę, 95. percentyl odstępów i klatki powyżej 50 ms. Sprawdzić [obsługę zmiany rozmiaru ekranu](../../src/main.ts#L1933-L1948) i powtórzyć pomiar po rozgrzaniu telefonu.

**Warunek przejścia dalej.** Wskazać rzeczywiste urządzenia i osiągnięte wyniki, także dla najsłabszego sektora. Jeśli cel jest nieosiągnięty, znaleźć dominujący koszt i powtórzyć test. Wynik z emulacji rozmiaru ekranu nie potwierdza płynności na fizycznym telefonie.

## 10. Ukończyć sześć sektorów Dustveil Gorge

Najpierw ukończyć kotlinę w sektorze 2 wraz z działającą regulacją jakości. Dopasować poprzedzający ją start i następującą po niej jaskinię. Potem połączyć wyjście z jaskini z obydwoma zeskokami i przeprowadzić gracza do mety. Po każdej zmianie przelecieć także sąsiednie sektory.

| Sektor | Decyzja dla gracza | Jak sprawdzić płynność manewru |
| --- | --- | --- |
| 1. Start | Kiedy wejść w pierwszy prawy łuk? | Zbyt szerokie wejście nadal pozwala wrócić na dobrą linię. |
| 2. Serpentyny | Szeroki łuk czy szczelina przy filarze? | Szeroka linia pozwala spokojnie skończyć próbę. Skrót wymaga precyzji i ułatwia wejście do jaskini. |
| 3. Jaskinia | Jak wcześnie ustawić się do nawrotu? | Kryształy na zewnętrznej stronie wskazują zmianę kierunku. Obie linie z kotliny pozwalają rozpocząć skręt. |
| 4. Płaskowyż | Jak skierować pojazd na próg po wyjściu z cienia? | Sprawdzić naturalny rozbieg po nawrocie i po restarcie. Łagodne lądowanie działa również bez perfekcyjnej techniki. |
| 5. Klif | Gdzie celować podczas drugiego zeskoku? | Gracz widzi dolny odcinek. Dobre lądowanie pozwala utrzymać prędkość do szykany. |
| 6. Meta | Jak ciasno minąć iglice? | Zachować szybkie wyjście i miejsce na korektę. Unikać nowej przeszkody kończącej próbę tuż przed metą. |

**Wynik.** Ukończona mapa z widoczną ciągłością ścian, czytelnym przebiegiem trasy i powtarzalną fizyką. Nie dodawać obowiązkowej szczeliny do każdego sektora. Tu motyw powraca w ustawieniu do zakrętu i skoku.

## 11. Sprawdzić jakość oraz chęć powtórzenia lotu

1. Przeprowadzić próbę z 2–3 osobami, które nie znają nowego układu. Za pierwszym razem niczego nie podpowiadać o skrócie. Obserwować wybór drogi, nagłe hamowanie i miejsca pomyłek. Po ukończeniu zapytać, co chciałyby poprawić w następnym locie.
2. Pozwolić na kilka kolejnych prób. Porównać linię wejścia, korekty, prędkość wyjściową i miejsce lądowania. Jeżeli ten sam słabo widoczny element przerywa kolejne próby, najpierw poprawić widoczność i margines na korektę.
3. Przelecieć obie linie w obu kamerach, bez modyfikacji i z wariantami Nitro, Cooled oraz Flying. Sprawdzić zaliczenie każdej bramki i ukończenie po starcie z każdej z nich. Powtórzyć test z obniżoną jakością i przy niedostępnym modelu.
4. Zbudować wersję produkcyjną przez `npm run build`. Na podglądzie wersji produkcyjnej sprawdzić pierwszy start, ponowny wybór trasy i dostępność pobranych modeli po utracie sieci. Po zmianach kodu lub konfiguracji sprawdzić kompilację przed każdym commitem. Używać Conventional Commits i wysyłać zmiany do zdalnego repozytorium zgodnie z instrukcją projektu.

**Decyzja o przejściu na kolejne mapy.** Zebrać nagrania obu linii, sześć par ujęć, wyniki wydajności i notatki z prób. Sprawdzić, czy nowy gracz odczytuje trasę, a kolejne próby pozwalają poprawiać realne manewry. Jeżeli wizualnie najlepsze ujęcie przeszkadza w locie, poprawić ten fragment przed powieleniem zestawu.

## 12. Przenieść sprawdzone rozwiązania na 69 tras

Korzystać z dokumentu [Pozostałe 69 tras. Krajobrazy i próby w grze](pozostale-trasy.md). Dla każdej grupy najpierw zrobić jedną mapę, następnie pozostałe z danego środowiska. Współdzielić skały, materiały i mechanizm jakości. Indywidualnie dobierać sylwetki, szerokości, miejsca wyboru linii i punkty orientacyjne.

- **Trasy czasowe.** Na krótkich sprintach zachować szybki powrót do pierwszej decyzji. Na pętlach porównać pierwsze okrążenie i kolejne okrążenia z rozpędu. Na długich trasach zapewnić czytelne wznowienia. Na [Cloudleap Chasm](../../src/maps/map50_cloudleap_chasm.ts) i [Helix Drop Sanctuary](../../src/maps/map53_helix_drop_sanctuary.ts) sprawdzić również istniejące zeskoki na dolne pomosty.
- **Wyścigi.** Uruchomić [symulator rywali](../../src/race/AiHarness.ts#L42-L87) z tym samym składem i ziarnem dla obu wariantów. Sprawdzić finisze, miejsca wypadków, zatory i wybór odnogi. Następnie wykonać lot z pełną stawką i obrazem. Próba czasowa w Dustveil nie mierzy obciążenia wyścigu.
- **Cały zestaw.** Zbudować wszystkie 70 definicji, skontrolować prawidłowe współrzędne siatek, bramki, odnogi, prześwity i pamięć. Dla każdej trasy odnotować wynik próby z zestawienia. Usterkę wspólnego materiału poprawiać u źródła i ponownie sprawdzić korzystające z niego mapy.

**Na końcu.** Wrócić do rekordów po ustaleniu geometrii i wrażeń z gry. Oddzielnie ocenić porównywalność czasów. Testy projektowe można przeprowadzić bez zmiany zapisanych wyników.
