# Službeni zadatak diplomskog rada

## Naslov

**Razvoj i evaluacija modela strojnog učenja za procjenu pogodnosti konfiguracije plutajućih fotonaponskih panela**

*EN: Development and evaluation of a machine learning model for assessing the suitability of floating photovoltaic panel configurations*

## Opis zadatka

Plutajući fotonaponski sustavi (FPV) predstavljaju brzo rastuću tehnologiju obnovljive energije koja kombinira prednosti solarnih panela s ugradnjom na vodene površine, čime se smanjuje zauzimanje kopnenih površina i postiže bolja učinkovitost zbog rashlađujučeg učinka vode. Međutim, procjena pogodnosti određene konfiguracije FPV sustava zahtijeva analizu velikog broja tehničkih i okolišnih parametara, što je često vremenski zahtijevan i kompleksan zadatak. Primjena metoda strojnog učenja omogućuje automatizaciju i ubrzanje tog procesa, čime se projektantima i investitorima pruža učinkovit alat za donošenje odluka u ranoj fazi planiranja FPV projekata.

U ovom radu razvit će se model strojnog učenja za procjenu pogodnosti konfiguracije plutajućih fotonaponskih panela na temelju ulaznih tehničkih i okolišnih parametara. Model će biti formuliran kao klasifikacijski sustav koji za zadani skup ulaznih parametara vraća odluku o prikladnosti konfiguracije (da/ne).

U radu će se definirati i pripremiti skup podataka za razvoj modela, pri čemu će se podaci osigurati iz dostupnih izvora i/ili generirati u skladu s potrebama sustava i dostupnim ulaznim parametrima aplikacije. Provest će se predobrada podataka te priprema za treniranje, validaciju i testiranje modela.

Istražit će se i implementirati prikladni algoritmi strojnog učenja za klasifikaciju, uz usporedbu njihovih performansi primjenom standardnih metrika vrednovanja (točnost, preciznost, odziv, F1-mjera i ROC-AUC). U radu će se analizirati utjecaj odabira značajki i hiperparametara na kvalitetu predikcije te provesti interpretacija rezultata modela radi bolje razumljivosti odluka i praktične primjene.

## Obvezne stavke prema zadatku

1. Definirati i pripremiti skup podataka (dostupan i/ili generiran)
2. Provesti predobradu podataka i pripremu za trening / validaciju / testiranje
3. Istražiti i implementirati više klasifikacijskih algoritama
4. Usporediti performanse pomoću točnosti, preciznosti, odziva, F1-mjere i ROC-AUC
5. Analizirati utjecaj odabira značajki na kvalitetu predikcije
6. Analizirati utjecaj hiperparametara na kvalitetu predikcije
7. Interpretirati rezultate modela radi razumljivosti odluka i praktične primjene
