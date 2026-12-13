"""Gradi public/podaci/namirnice.json iz francuske tablice CIQUAL 2020 i domacih jela.
Nakon svake promjene podigni VERZIJA u public/sw.js, jer servisni radnik bazu cuva dok se verzija ne promijeni.

Izvor: ANSES, Ciqual French food composition table 2020, CC BY 4.0,
https://doi.org/10.5281/zenodo.4770202 (datoteka "Table Ciqual 2020_ENG_2020 07 07.xls").

Pokretanje:
    python3 scripts/namirnice.py /putanja/do/Table_Ciqual_2020_ENG.xls

Vrijednosti su na 100 g jestivog dijela. "traces" i "< x" (ispod granice mjerenja) postaju 0,
a crtica znaci da vrijednost nije izmjerena i izostavlja se. Vitamin A je retinol
plus beta karoten podijeljen sa 6, vitamin K je K1 plus K2. Sol, ako je nema,
racuna se iz natrija.
"""

import json
import re
import sys
from pathlib import Path

import xlrd

# Stupac CIQUAL tablice -> kod nutrijenta iz src/domain/nutrients.ts
STUPCI = {
    'Protein (g/100g)': 'protein_g',
    'Carbohydrate (g/100g)': 'carbs_g',
    'Fat (g/100g)': 'fat_g',
    'FA saturated (g/100g)': 'satfat_g',
    'Sugars (g/100g)': 'sugar_g',
    'Fibres (g/100g)': 'fiber_g',
    'Salt (g/100g)': 'salt_g',
    'Vitamin D (µg/100g)': 'vitamin_d_ug',
    'Vitamin E (mg/100g)': 'vitamin_e_mg',
    'Vitamin C (mg/100g)': 'vitamin_c_mg',
    'Vitamin B1 or Thiamin (mg/100g)': 'thiamin_mg',
    'Vitamin B2 or Riboflavin (mg/100g)': 'riboflavin_mg',
    'Vitamin B3 or Niacin (mg/100g)': 'niacin_mg',
    'Vitamin B5 or Pantothenic acid (mg/100g)': 'pantothenic_mg',
    'Vitamin B6 (mg/100g)': 'vitamin_b6_mg',
    'Vitamin B9 or Folate (µg/100g)': 'folate_ug',
    'Vitamin B12 (µg/100g)': 'vitamin_b12_ug',
    'Potassium (mg/100g)': 'potassium_mg',
    'Chloride (mg/100g)': 'chloride_mg',
    'Calcium (mg/100g)': 'calcium_mg',
    'Phosphorus (mg/100g)': 'phosphorus_mg',
    'Magnesium (mg/100g)': 'magnesium_mg',
    'Iron (mg/100g)': 'iron_mg',
    'Zinc (mg/100g)': 'zinc_mg',
    'Copper (mg/100g)': 'copper_mg',
    'Manganese (mg/100g)': 'manganese_mg',
    'Selenium (µg/100g)': 'selenium_ug',
    'Iodine (µg/100g)': 'iodine_ug',
    'Sodium (mg/100g)': 'sodium_mg',
}

# Hrvatski naziv -> uzorak engleskog naziva u CIQUAL-u. Prvi pogodak pobjedjuje.
HRVATSKI = [
    ('Jaje, sirovo', r'^Egg, raw$'),
    ('Jaje, kuhano tvrdo', r'^Egg, hard-boiled'),
    ('Jaje, kuhano meko', r'^Egg, soft-boiled'),
    ('Jaje, prženo bez masnoće', r'^Egg, fried without added fat'),
    ('Jaje, kajgana', r'^Egg, scrambled'),
    ('Bjelanjak, kuhani', r'^Egg white, cooked'),
    ('Žumanjak, kuhani', r'^Egg yolk, cooked'),
    ('Pileća prsa, sirova', r'^Chicken, breast, without skin, raw$'),
    ('Pileća prsa, pečena', r'^Chicken, breast, without skin, cooked$'),
    ('Pileći batak, sirovi', r'^Chicken, (leg|thigh|drumstick).*raw'),
    ('Pileći batak, pečeni', r'^Chicken, (leg|thigh|drumstick).*(roasted|baked|cooked)'),
    ('Puretina, prsa, sirova', r'^Turkey, (breast|escalope|cutlet|fillet).*raw'),
    ('Puretina, prsa, pečena', r'^Turkey, (breast|escalope|cutlet|fillet).*(cooked|grilled|roasted|pan)'),
    ('Junetina, mljevena 5 %, sirova', r'^Beef, minced steak, 5% fat, raw'),
    ('Junetina, mljevena 15 %, sirova', r'^Beef, minced steak, 15% fat, raw'),
    ('Junetina, mljevena 15 %, pečena', r'^Beef, minced steak, 15% fat, cooked'),
    ('Junetina, odrezak, pečeni', r'^Beef, steak or beef steak, grilled'),
    ('Junetina, odrezak, sirovi', r'^Beef, steak.*raw'),
    ('Junetina, kuhana', r'^Beef, braised'),
    ('Svinjetina, kotlet, pečeni', r'^Pork, chop.*(grilled|pan|cooked)'),
    ('Svinjetina, lungić, sirovi', 'c28302'),
    ('Svinjetina, lungić, pečeni', 'c28451'),
    ('Teletina, odrezak, sirovi', r'^Veal, escalope, raw'),
    ('Teletina, odrezak, pečeni', r'^Veal, escalope.*(cooked|pan|grilled)'),
    ('Janjetina, but, pečena', r'^Lamb, leg.*(roasted|baked)'),
    ('Šunka, kuhana', r'^(Cooked ham|Ham, cooked)'),
    ('Pršut', r'^(Raw|Dry|Cured).*ham|^Ham, (dry|raw|cured)'),
    ('Slanina, dimljena', r'^(Bacon|Smoked bacon|Lardoons, smoked)'),
    ('Hrenovka', r'^(Frankfurter|Strasbourg sausage|Sausage, Strasbourg)'),
    ('Salama', r'^Salami'),
    ('Losos, sirovi', r'^Salmon, raw'),
    ('Losos, pečeni', r'^Salmon, (roasted|baked|steamed|cooked)'),
    ('Losos, dimljeni', r'^Salmon, smoked'),
    ('Tuna u vlastitom soku, ocijeđena', 'c26039'),
    ('Tuna u ulju, ocijeđena', 'c26180'),
    ('Bakalar, sirovi', r'^Cod, raw'),
    ('Bakalar, pečeni', r'^Cod, roasted/baked'),
    ('Oslić, sirovi', 'c26048'),
    ('Srdela, sirova', 'c26065'),
    ('Srdela, na žaru', 'c26136'),
    ('Srdele u maslinovom ulju, ocijeđene', 'c26040'),
    ('Skuša, pečena', r'^Mackerel, roasted/baked'),
    ('Pastrva, pečena', r'^Trout.*(baked|cooked|roasted|steamed)'),
    ('Brancin, sirovi', 'c26206'),
    ('Brancin, pečeni', 'c27030'),
    ('Orada, sirova', 'c26088'),
    ('Orada, pečena', 'c27031'),
    ('Kozice, kuhane', r'^(Shrimp|Prawn).*cooked'),
    ('Lignje, sirove', r'^Squid, raw'),
    ('Dagnje, kuhane', r'^Mussel.*(cooked|boiled)'),
    ('Mlijeko, punomasno', r'^Milk, whole, UHT'),
    ('Mlijeko, polumasno', r'^Milk, semi-skimmed, UHT'),
    ('Mlijeko, obrano', r'^Milk, skimmed, UHT'),
    ('Mlijeko bez laktoze', r'^Milk, semi-skimmed, reduced lactose'),
    ('Zobeni napitak', r'^Oat-based drink'),
    ('Sojin napitak', r'^Soy(a|bean)?-based drink, plain|^Soy drink'),
    ('Jogurt, prirodni', 'c19593'),
    ('Jogurt, prirodni, nemasni', 'c19594'),
    ('Grčki jogurt', 'c19860'),
    ('Svježi sir, nemasni', 'c19639'),
    ('Svježi sir, 6 % masti', 'c19641'),
    ('Kvark', 'c19501'),
    ('Mozzarella', 'c19590'),
    ('Feta', r'Feta'),
    ('Gauda', r'Gouda'),
    ('Ementaler', r'^Emmental'),
    ('Parmezan', r'Parmesan'),
    ('Edamer', r'Edam'),
    ('Sir za mazanje', r'(cream cheese|Fresh cheese, spreadable|spreadable cheese)'),
    ('Vrhnje, 15 do 20 % masti', 'c19436'),
    ('Vrhnje, lagano, 4 do 8 % masti', 'c19433'),
    ('Maslac', r'^Butter, (unsalted|82)'),
    ('Zobene pahuljice', r'^Oatmeal flakes'),
    ('Zobene mekinje', r'^Oat bran'),
    ('Riža, bijela, sirova', r'^Rice, raw'),
    ('Riža, bijela, kuhana', r'^Rice, cooked, unsalted'),
    ('Riža, smeđa, kuhana', r'^Rice, brown, cooked'),
    ('Riža, basmati, kuhana', r'^Rice, basmati, cooked'),
    ('Tjestenina, suha', r'^Dried pasta, raw'),
    ('Tjestenina, kuhana', 'c9811'),
    ('Tjestenina, integralna, kuhana', r'^Dried pasta, wholemeal.*cooked|^Dried wholemeal pasta.*cooked'),
    ('Kruh, bijeli', r'^Bread, French bread, baguette$'),
    ('Kruh, integralni', r'^Bread, wholemeal'),
    ('Kruh, raženi', r'^(Rye bread|Bread, rye)'),
    ('Tost kruh', 'c7200'),
    ('Tost kruh, integralni', 'c7111'),
    ('Brašno, pšenično', r'^(Wheat flour|Flour, wheat)'),
    ('Kuskus, kuhani', r'^(Couscous|Semolina).*(cooked|boiled)'),
    ('Bulgur, kuhani', 'c9691'),
    ('Kvinoja, kuhana', r'^Quinoa.*(cooked|boiled)'),
    ('Heljda, sirova', 'c9380'),
    ('Kukuruzne pahuljice', 'c32014'),
    ('Musli', r'^Muesli'),
    ('Palenta, kuhana', r'^(Polenta|Maize semolina|Corn semolina).*(cooked|boiled)'),
    ('Tortilja, pšenična', 'c7815'),
    ('Krumpir, kuhani', r'^Potato, boiled/cooked in water|^Potato, boiled'),
    ('Krumpir, pečeni', r'^Potato.*(roasted|baked)'),
    ('Krumpir, pire s mlijekom i maslacem', 'c4018'),
    ('Pomfrit', r'^(French fries|Fries)'),
    ('Batat, pečeni', r'^Sweet potato.*(baked|cooked|roasted)'),
    ('Leća, kuhana', r'^Lentil.*(cooked|boiled)'),
    ('Slanutak, kuhani', r'^Chick ?pea.*(cooked|boiled)'),
    ('Grah, crveni, kuhani', r'^(Red kidney bean|Kidney bean).*(cooked|boiled)'),
    ('Grah, bijeli, kuhani', r'^(White bean|Haricot bean|Navy bean).*(cooked|boiled)'),
    ('Grašak, kuhani', r'^(Pea|Green pea|Garden pea)s?, (cooked|boiled)'),
    ('Mahune, kuhane', r'^(Green bean|French bean)s?.*(cooked|boiled)'),
    ('Tofu', r'^Tofu'),
    ('Rajčica', r'^Tomato, raw'),
    ('Krastavac', r'^Cucumber, pulp and peel, raw'),
    ('Mrkva, sirova', r'^Carrot, raw'),
    ('Mrkva, kuhana', r'^Carrot, (cooked|boiled)'),
    ('Luk', r'^Onion, raw'),
    ('Češnjak', r'^Garlic, (fresh|raw)'),
    ('Brokula, sirova', r'^Broccoli, raw'),
    ('Brokula, kuhana', r'^Broccoli, (cooked|boiled)'),
    ('Špinat, sirovi', r'^Spinach, raw'),
    ('Špinat, kuhani', r'^Spinach, (cooked|boiled)'),
    ('Zelena salata', r'^Lettuce, raw'),
    ('Tikvica', r'^Courgette or zucchini, pulp and peel, raw'),
    ('Paprika, crvena', r'^(Sweet pepper|Pepper), red, raw'),
    ('Paprika, zelena', r'^(Sweet pepper|Pepper), green, raw'),
    ('Kupus, sirovi', r'^(White cabbage|Cabbage).*raw'),
    ('Kiseli kupus, kuhani', 'c25220'),
    ('Cvjetača, kuhana', r'^Cauliflower, (cooked|boiled)'),
    ('Šampinjoni', r'^Mushroom, all types, raw'),
    ('Patlidžan', r'^Eggplant, raw'),
    ('Kukuruz šećerac, iz konzerve', 'c20066'),
    ('Avokado', r'^Avocado'),
    ('Cikla, kuhana', r'^Beetroot.*(cooked|boiled)'),
    ('Poriluk', r'^Leek, raw'),
    ('Bundeva, sirova', 'c20166'),
    ('Bundeva, pečena', 'c20332'),
    ('Rikula', 'c20217'),
    ('Masline, zelene', 'c13033'),
    ('Masline, crne', 'c13032'),
    ('Jabuka', r'^Apple, pulp and peel, raw'),
    ('Banana', r'^Banana, pulp, raw'),
    ('Naranča', r'^Orange, pulp, raw'),
    ('Kruška', r'^Pear, pulp and peel, raw'),
    ('Jagode', r'^Strawberry, raw'),
    ('Grožđe', 'c13112'),
    ('Kivi', r'^Kiwi fruit'),
    ('Limun', r'^Lemon, pulp, raw'),
    ('Breskva', r'^Peach.*raw'),
    ('Šljiva', r'^Plum.*raw'),
    ('Trešnje', r'^Cherry, pitted, raw'),
    ('Marelica', r'^Apricot, pitted, raw'),
    ('Lubenica', r'^Watermelon'),
    ('Dinja', r'^Melon, cantaloupe'),
    ('Borovnice', r'^Blueberry, raw'),
    ('Maline', r'^Raspberry, raw'),
    ('Smokva, svježa', r'^Fig, raw'),
    ('Smokva, suha', r'^Fig, dried'),
    ('Mandarina', 'c13024'),
    ('Ananas', r'^Pineapple.*raw'),
    ('Mango', r'^Mango.*raw'),
    ('Datulje, suhe', r'^Date.*dried'),
    ('Grožđice', r'^Raisin'),
    ('Bademi', 'c15000'),
    ('Orasi', 'c15005'),
    ('Lješnjaci', 'c15004'),
    ('Kikiriki, pečeni, nesoljeni', 'c15053'),
    ('Kikiriki maslac', 'c15202'),
    ('Indijski oraščići', r'^Cashew'),
    ('Sjemenke suncokreta', r'^(Seeds, sunflower|Sunflower seed)'),
    ('Chia sjemenke', 'c15047'),
    ('Laneno sjeme', 'c15034'),
    ('Maslinovo ulje', r'^Olive oil'),
    ('Suncokretovo ulje', r'^Sunflower oil'),
    ('Repičino ulje', r'^(Rapeseed oil|Canola)'),
    ('Kokosovo ulje', 'c16040'),
    ('Med', r'^Honey'),
    ('Šećer, bijeli', r'^(Sugar, white|White sugar)'),
    ('Čokolada, tamna, više od 70 %', 'c31074'),
    ('Čokolada, tamna, manje od 70 %', 'c31005'),
    ('Čokolada, mliječna', r'^(Chocolate, milk|Milk chocolate)'),
    ('Namaz od lješnjaka i kakaa', r'^(Chocolate spread|Spread, chocolate|Hazelnut.*spread)'),
    ('Džem', r'^(Jam|Fruit jam)'),
    ('Sladoled', 'c39527'),
    ('Kava s mlijekom, bez šećera', 'c18151'),
    ('Čaj, nezaslađen', r'^Tea.*(brewed|infusion|ready)'),
    ('Sok od naranče, 100 %', 'c2070'),
    ('Kola, gazirana', r'^Cola'),
    ('Pivo', 'c5001'),
    ('Pivo, bezalkoholno', 'c5030'),
    ('Vino, crno', r'^Wine, red'),
    ('Vino, bijelo', 'c5215'),
    ('Majoneza', r'^Mayonnaise'),
    ('Kečap', r'^Ketchup'),
    ('Senf', r'^Mustard'),
    ('Pesto', 'c11179'),
    ('Pasirana rajčica', 'c20260'),
    ('Umak od rajčice s lukom', 'c11107'),
    ('Pizza Margherita', r'^Pizza.*(margherita|cheese|tomato)'),
    ('Hamburger', r'^Hamburger'),
    ('Lazanje', r'^Lasagna'),
    ('Kroasan', 'c7615'),
]

# Domaca jela i proizvodi kojih nema u CIQUAL-u. Samo makronutrijenti, s deklaracija i receptura.
# Engleski nazivi domacih jela: ime ostaje, opis kaze sto je.
DOMACE_EN = {
    'Ćevapi, pečeni': 'Ćevapi (grilled minced meat rolls)',
    'Pljeskavica': 'Pljeskavica (grilled meat patty)',
    'Skyr': 'Skyr',
    'Sir, topljeni, trokuti': 'Processed cheese triangles',
    'Whey protein': 'Whey protein',
    'Kukuruzni griz': 'Cornmeal (polenta)',
    'Blitva': 'Swiss chard (blitva)',
    'Humus': 'Hummus',
    'Ajvar': 'Ajvar (roasted pepper relish)',
    'Burek s mesom': 'Burek with meat (filo pie)',
    'Burek sa sirom': 'Burek with cheese (filo pie)',
    'Sarma': 'Sarma (stuffed cabbage rolls)',
    'Punjene paprike': 'Stuffed peppers',
    'Gulaš': 'Goulash',
    'Rižoto s piletinom': 'Chicken risotto',
    'Proteinska pločica': 'Protein bar',
    'Kakao, nezaslađeni': 'Cocoa powder, unsweetened',
    'Fritule': 'Fritule (small fried doughnuts)',
    'Štrukli, kuhani': 'Štrukli (cheese dumplings), boiled',
    'Pašticada': 'Pašticada (braised beef in sweet wine sauce)',
    'Čevapčići u lepinji': 'Ćevapi in flatbread (lepinja)',
}

DOMACE = [
    ('Ćevapi, pečeni', 245, 17, 3, 18), ('Pljeskavica', 250, 18, 4, 18), ('Skyr', 63, 11, 4, 0.2),
('Sir, topljeni, trokuti', 280, 11, 5, 24), ('Whey protein', 380, 78, 8, 5),
    ('Kukuruzni griz', 360, 8, 76, 1.5), ('Blitva', 19, 1.8, 3.7, 0.2), ('Humus', 166, 8, 14, 10),
    ('Ajvar', 90, 1.5, 9, 5.5), ('Burek s mesom', 270, 10, 23, 15), ('Burek sa sirom', 290, 11, 24, 17),
    ('Sarma', 130, 7, 7, 8.5), ('Punjene paprike', 105, 6, 8, 5.5), ('Gulaš', 120, 11, 4, 7),
    ('Rižoto s piletinom', 150, 8, 20, 4), ('Proteinska pločica', 360, 33, 35, 11),
    ('Kakao, nezaslađeni', 228, 20, 12, 14), ('Fritule', 330, 6, 45, 14),
    ('Štrukli, kuhani', 220, 9, 22, 11), ('Pašticada', 160, 18, 5, 8), ('Čevapčići u lepinji', 260, 13, 28, 11),
]


def broj(v):
    t = str(v).strip().replace(',', '.')
    if t in ('', '-'):
        return None
    if t.lower().startswith('trace'):
        return 0.0
    if t.startswith('<'):
        # Ispod granice mjerenja. Nula je opreznija od polovice granice: ne
        # izmislja vitamine kojih u hrani prakticki nema.
        return 0.0
    try:
        return float(t)
    except ValueError:
        return None


def okrugli(n):
    if n is None:
        return None
    if n == 0:
        return 0
    if n >= 100:
        return round(n)
    if n >= 10:
        return round(n, 1)
    return round(n, 2)


def main():
    sh = xlrd.open_workbook(sys.argv[1]).sheet_by_index(0)
    zaglavlje = [str(sh.cell_value(0, c)) for c in range(sh.ncols)]
    stupac = {ime: i for i, ime in enumerate(zaglavlje)}

    redovi = []
    for r in range(1, sh.nrows):
        en = str(sh.cell_value(r, stupac['alim_nom_eng'])).strip().replace(' -> ARCHIVE', '')
        skupina = str(sh.cell_value(r, stupac['alim_ssgrp_nom_eng'])).lower()
        # Uzorci s Martiniquea i hrana za dojencad samo bi zagusili pretragu.
        if not en or 'Martinique' in en or 'baby' in skupina:
            continue
        kod = int(float(sh.cell_value(r, stupac['alim_code'])))
        kcal = broj(sh.cell_value(r, stupac['Energy, Regulation EU No 1169/2011 (kcal/100g)']))
        if kcal is None:
            kcal = broj(sh.cell_value(r, stupac["Energy, N x Jones' factor, with fibres (kcal/100g)"]))
        if kcal is None:
            # Energija nije izmjerena: racun po faktorima iz Uredbe EU 1169/2011, Prilog XIV.
            dio = lambda ime: broj(sh.cell_value(r, stupac[ime])) or 0.0
            makro = [broj(sh.cell_value(r, stupac[x])) for x in ('Protein (g/100g)', 'Carbohydrate (g/100g)', 'Fat (g/100g)')]
            if all(v is None for v in makro):
                continue
            kcal = (4 * dio('Protein (g/100g)') + 4 * dio('Carbohydrate (g/100g)') + 9 * dio('Fat (g/100g)')
                    + 2 * dio('Fibres (g/100g)') + 7 * dio('Alcohol (g/100g)') + 2.4 * dio('Polyols (g/100g)')
                    + 3 * dio('Organic acids (g/100g)'))
        n = {'kcal': round(kcal)}
        for ime, k in STUPCI.items():
            v = broj(sh.cell_value(r, stupac[ime]))
            if v is not None:
                n[k] = okrugli(v)
        retinol = broj(sh.cell_value(r, stupac['Retinol (µg/100g)']))
        karoten = broj(sh.cell_value(r, stupac['Beta-carotene (µg/100g)']))
        if retinol is not None or karoten is not None:
            n['vitamin_a_ug'] = okrugli((retinol or 0) + (karoten or 0) / 6)
        k1 = broj(sh.cell_value(r, stupac['Vitamin K1 (µg/100g)']))
        k2 = broj(sh.cell_value(r, stupac['Vitamin K2 (µg/100g)']))
        if k1 is not None or k2 is not None:
            n['vitamin_k_ug'] = okrugli((k1 or 0) + (k2 or 0))
        if 'salt_g' not in n and 'sodium_mg' in n:
            n['salt_g'] = okrugli(n['sodium_mg'] * 2.5 / 1000)
        redovi.append({'id': f'c{kod}', 'en': en, 'n': n})

    hr_po_id = {}
    promasaji = []
    for hr, uzorak in HRVATSKI:
        if re.fullmatch(r'c\d+', uzorak):
            pogodak = next((x for x in redovi if x['id'] == uzorak), None)
        else:
            rx = re.compile(uzorak, re.I)
            pogodak = next((x for x in redovi if rx.search(x['en']) and x['id'] not in hr_po_id), None)
        if pogodak:
            hr_po_id[pogodak['id']] = hr
        else:
            promasaji.append(hr)

    # Hrvatski nazivi ostalih namirnica, strojni prijevod s ljudskom provjerom uzorka.
    prijevodi = {}
    for red in (Path(__file__).resolve().parent / 'nazivi_hr.tsv').read_text(encoding='utf-8').splitlines():
        if red.strip():
            kod, naziv = red.split('\t')
            prijevodi[kod] = naziv.strip()

    izlaz = []
    bez_prijevoda = []
    for x in redovi:
        ime = hr_po_id.get(x['id']) or prijevodi.get(x['id'])
        if not ime:
            bez_prijevoda.append(x['en'])
            ime = x['en']
        stavka = {'id': x['id'], 'i': ime, 'en': x['en'], 'n': x['n']}
        # hr: 1 su rucno odabrane cesce namirnice i domaca jela; idu prve u pretrazi.
        if x['id'] in hr_po_id:
            stavka['hr'] = 1
        izlaz.append(stavka)
    for i, (ime, kcal, p, u, m) in enumerate(DOMACE):
        izlaz.append({'id': f'h{i}', 'i': ime, 'en': DOMACE_EN[ime], 'hr': 1,
                      'n': {'kcal': kcal, 'protein_g': p, 'carbs_g': u, 'fat_g': m}})
    if bez_prijevoda:
        print(f'Bez hrvatskog naziva ({len(bez_prijevoda)}):', ', '.join(bez_prijevoda[:20]))

    # Hrvatski nazivi prvi, pa abecedno; tako je i rangiranje u pretrazi stabilno.
    izlaz.sort(key=lambda s: (0 if s.get('hr') else 1, s['i'].lower()))
    cilj = Path(__file__).resolve().parent.parent / 'public' / 'podaci' / 'namirnice.json'
    cilj.parent.mkdir(parents=True, exist_ok=True)
    cilj.write_text(json.dumps({
        'izvor': 'ANSES-CIQUAL 2020 (CC BY 4.0) i domaca jela, vrijednosti na 100 g',
        'namirnice': izlaz,
    }, ensure_ascii=False, separators=(',', ':')))
    print(f'{len(izlaz)} namirnica, {len(hr_po_id)} s hrvatskim nazivom, {cilj.stat().st_size // 1024} kB')
    if promasaji:
        print('Bez pogotka:', ', '.join(promasaji))
    for i, hr in sorted(hr_po_id.items(), key=lambda kv: kv[1]):
        en = next(x['en'] for x in redovi if x['id'] == i)
        print(f'  {hr} <- {en}')


if __name__ == '__main__':
    main()
