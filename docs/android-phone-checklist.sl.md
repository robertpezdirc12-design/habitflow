# HabitFlow: varen preizkus na Androidovem telefonu

To je kontrolni seznam za **testni APK**, ne potrdilo za končno izdajo. Preverjanje
na fizičnem telefonu še ni opravljeno. Najprej uporabljaj izmišljene podatke.

## 1. Namestitev

1. Odpri [preverjeni zagon 50661622776](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50661622776).
2. Pod **Artifacts** prenesi `habitflow-debug-ed234bf…`. Prenos lahko zahteva prijavo
   v GitHub. Datoteke se hranijo sedem dni; če so potekle, potrebuješ nov uspešen zagon.
3. Razširi ZIP, prenesi APK na telefon in ga odpri. Dovoljenje za namestitev iz tega
   vira vključi samo, če zaupaš datoteki iz navedenega zagona, nato ga spet izključi.
4. Če telefon zavrne nadgradnjo zaradi podpisa, **ne odstranjuj stare aplikacije brez
   izvožene varnostne kopije**. Testni podpis se lahko med CI-zagoni spremeni.

Spletna aplikacija in APK imata ločena lokalna podatkovna prostora. Namestitev APK-ja
ne prenese navad iz brskalnika. Ni samodejne sinhronizacije, računa ali cloud backupa.

## 2. Osnovno delovanje

- [ ] Ustvari navado »Test – kozarec vode« in jo označi kot opravljeno.
- [ ] Ustvari količinsko navado ter shrani delni napredek.
- [ ] Preveri tipkovnico, gumbe ob spodnjem robu zaslona in sistemski gumb Nazaj.
- [ ] Obrni telefon; preveri, da je shranjen napredek še prisoten.
- [ ] Odpri mesečni zemljevid in izberi navado z zvezdico.

## 3. Izvoz in obnova — samo s testnimi podatki

- [ ] Izvozi JSON v Downloads. Preveri, da datoteka obstaja.
- [ ] Izvozi CSV in PNG ter ju odpri z ustrezno aplikacijo.
- [ ] Začni nov izvoz in pritisni Nazaj. HabitFlow mora sporočiti preklic, ne uspeha.
- [ ] Ponovi izvoz in preveri, da ni blokiran zaradi prejšnjega preklica.
- [ ] Uvozi izvoženi JSON: najprej se mora prikazati predogled, brez spremembe navad.
- [ ] Prekliči predogled in preveri, da podatki ostanejo nespremenjeni.
- [ ] Ponovi uvoz ter potrdi zamenjavo; preveri navade in njihove vnose.

Če izbereš zunanji ali oblačni ponudnik datotek, lahko ta ponudnik datoteko prenese
v svoj oblak. Ta pot še ni pokrita z našim emulatorjem. Za prvo preverjanje uporabi
lokalno mapo Downloads. Svojih pravih podatkov ne briši zaradi tega preizkusa.

## 4. Zapiranje in ponovni zagon

- [ ] Zaženi Pomodoro, počakaj nekaj sekund in aplikacijo zapri.
- [ ] V Androidovih nastavitvah izberi HabitFlow → Prisilna ustavitev. Ne izberi
  brisanja podatkov ali odstranitve aplikacije.
- [ ] Znova odpri aplikacijo; navade in shranjeni vnosi morajo ostati.
- [ ] Preostali čas Pomodora mora odražati pretečeni čas, ne začeti znova od 25 minut.
- [ ] Preveri odpiranje APK-ja brez internetne povezave.

Pomodoro uporablja shranjeni rok; **ob zaprti aplikaciji ne sproži alarma**.
Sprememba sistemske ure lahko vpliva na prikaz časa. Prisilna ustavitev med odprtim
sistemskim izbirnikom datotek ni del potrjenega preizkusa in lahko prekine izvoz.

## 5. Kako sporočiti težavo

Zapiši model telefona, različico Androida, različico Android System WebView,
ime APK-artifakta, korake, pričakovani rezultat in dejanski rezultat. Pošlji sliko
napake, če pomaga, vendar prej prekrij osebne podatke. Ne pošiljaj svoje celotne
varnostne kopije z osebnimi opombami; za ponovitev uporabi izmišljene podatke.

## Kaj je že avtomatizirano

API 35 emulator: osnovni zagon, obnova zaslona, JSON/CSV/PNG zapis v Downloads,
JSON uvoz, preklic izbirnika in ponovni poskus ter prisilna ustavitev med tekočim
Pomodorom. To ne nadomesti fizičnega telefona, API 24, zunanjih ponudnikov datotek,
polnega pomnilnika ali prekinitve med samim izvozom.
