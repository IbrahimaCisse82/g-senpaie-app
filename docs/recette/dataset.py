import json
NOMS=["Diop","Ndiaye","Fall","Sow","Ba","Sarr","Gueye","Cissé","Faye","Diallo","Mbaye","Sy","Thiam","Kane","Seck"]
PRENOMS_H=["Mamadou","Ibrahima","Cheikh","Moussa","Ousmane","Abdoulaye","Modou","Pape","Serigne","Babacar","Alioune","Omar","Samba","Lamine"]
PRENOMS_F=["Awa","Fatou","Aminata","Khady","Mariama","Seynabou","Ndeye","Rokhaya","Coumba","Astou","Dior","Bineta"]
rows=[]; cnt=[0]
def add(i,sexe="H",sit="Célibataire",fem=0,enf=0,csr=False,base=250000,suv=0,statut="employés",contrat="CDI",conv="COMMERCE",cat="",entree="2025-06-01",**var):
    n=cnt[0]; cnt[0]+=1
    pr=(PRENOMS_H if sexe=="H" else PRENOMS_F)[n%12]
    r=dict(id=i,matricule="REC-"+i,prenom=pr,nom=NOMS[n%len(NOMS)],sexe="M" if sexe=="H" else "F",
      situation=sit,femmes=fem,enfants=enf,csr=csr,base=base,sursalaire=suv,statut=statut,contrat=contrat,convention=conv,categorie=cat,
      entree=entree,iban="SN08"+str(1000000000000000000000+n*7919)[:24].ljust(24,"0"),
      hs115=0,hs140=0,hs160=0,hs200=0,abs=0,mal=0,tauxMal=0,paniers=0,km=0,grat=0,regul=0)
    r.update(var); rows.append(r)
# BLOC A
add("A01","H","Marié(e)",1,0,False,250000)
add("A02","H","Marié(e)",1,0,True,250000)
add("A03","H","Marié(e)",2,0,False,250000)
add("A04","H","Marié(e)",2,0,True,250000)
add("A05","H","Marié(e)",2,3,False,400000)
add("A06","H","Marié(e)",3,0,False,300000)
add("A07","H","Marié(e)",3,4,True,600000)
add("A08","H","Marié(e)",4,0,False,300000)
add("A09","H","Marié(e)",4,6,True,800000)
add("A10","H","Marié(e)",2,15,False,500000)
add("A11","H","Marié(e)",1,1,True,350000)
add("A12","F","Marié(e)",0,2,False,350000)
add("A13","H","Veuf(ve)",0,0,False,250000)
add("A14","F","Veuf(ve)",0,2,False,250000)
add("A15","H","Divorcé(e)",0,3,False,300000)
add("A16","F","Célibataire",0,0,False,250000)
add("A17","H","Célibataire",0,4,False,300000)
add("A18","H","Divorcé(e)",0,0,True,250000)
add("A19","H","Marié(e)",5,0,False,250000)
add("A20","H","Marié(e)",4,12,True,1500000,statut="cadres")
# BLOC B
for i,b,st in [("B01",45000,"employés"),("B02",60000,"employés"),("B03",90000,"employés"),("B04",140000,"employés"),("B05",250000,"employés"),
  ("B06",432000,"employés"),("B07",450000,"employés"),("B08",600000,"employés"),("B09",1000000,"employés"),("B10",1296000,"cadres"),
  ("B11",2000000,"cadres"),("B12",3500000,"cadres"),("B13",5000000,"cadres"),("B14a",62999,"employés"),("B14b",63000,"employés"),("B14c",63001,"employés")]:
    add(i,"H" if len(rows)%2==0 else "F","Célibataire",0,0,False,b,statut=st)
# BLOC C
add("C01","H",statut="ouvriers",conv="BTP",cat="H1",base=72085,entree="2022-03-01")
add("C02","F",conv="COMMERCE",cat="1_er A",base=60000,entree="2022-03-01")
add("C03","H",statut="agents de maîtrise",conv="INDUSTRIES_HOTELIERES",base=180000,entree="2020-02-01")
add("C04","F",statut="cadres",conv="PETROLE_ET_GAZ",base=900000,entree="2019-09-01")
add("C05","H",contrat="CDD",base=200000,entree="2026-01-01")
add("C06","F",contrat="CDD",base=200000,entree="2023-12-01")
add("C07","H",contrat="CDD",base=200000,entree="2021-06-01")
add("C08","F",contrat="Stage",base=75000,entree="2026-11-01")
add("C09","H",contrat="Prestation",base=500000,entree="2026-01-01")
# BLOC D
for i,d in [("D01","2025-01-01"),("D02","2024-12-31"),("D03","2016-12-15"),("D04","2011-12-20"),("D05","2006-12-31"),("D06","2001-01-01"),("D07","1996-01-02")]:
    add(i,"H" if int(i[1:])%2 else "F",base=300000,entree=d)
# BLOC E
add("E01","H",base=300000,hs115=10)
add("E02","F",base=300000,hs115=8,hs140=6,hs160=4,hs200=2)
add("E03","H",base=300000,abs=16,tmode="entiere")
add("E04","F",base=300000,abs=16,tmode="jour")
add("E05","H",base=300000,abs=16,tmode="jour_ouvre")
add("E06","F",base=300000,mal=24,tauxMal=0.5)
add("E07","H",base=300000,paniers=10,km=15000)
add("E08","F",base=300000,grat=300000)
add("E09","H",base=300000,regul=25000)
json.dump(rows,open("dataset.json","w"),ensure_ascii=False,indent=1)
print(len(rows))
