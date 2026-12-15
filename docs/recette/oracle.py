import json, math, datetime
rows=json.load(open("dataset.json")); eng={e["id"]:e for e in json.load(open("engine.json"))}
def r(x): return int(math.floor(x+0.5))
def bareme(b):
    if b>50e6: return 18959000+(b-50e6)*.43
    if b>13.5e6: return 4359000+(b-13.5e6)*.40
    if b>8e6: return 2324000+(b-8e6)*.37
    if b>4e6: return 924000+(b-4e6)*.35
    if b>1.5e6: return 174000+(b-1.5e6)*.30
    if b>630000: return (b-630000)*.20
    return 0
RED={1.5:(.10,100000,300000),2:(.15,200000,650000),2.5:(.20,300000,1100000),3:(.25,400000,1650000),3.5:(.30,500000,2030000),4:(.35,600000,2490000),4.5:(.40,700000,2755000),5:(.45,800000,3180000)}
def parts_ir(sit,enf,csr,literal=True):
    couple = (sit=="Marié(e)" and (enf>0 or not literal)) or (sit=="Veuf(ve)" and enf>0)
    p=(1.5 if couple else 1)+.5*enf+(.5 if csr and sit=="Marié(e)" else 0)
    return min(p,5)
def ir(brut,parts):
    a=brut*12; imp=a-min(a*.3,900000); imp=math.floor(imp/1000)*1000
    t=bareme(imp); red=0
    if parts in RED:
        tx,mn,mx=RED[parts]; red=min(mx,max(t*tx,mn))
    return max(0,t-red)/12
def trimf(brut,parts):
    ba=brut*12; t=900
    if ba>=12e6: t=parts*36000
    elif ba>=7e6: t=parts*18000
    elif ba>=2e6: t=parts*12000
    elif ba>=1e6: t=parts*4800
    elif ba>=600000: t=parts*3600
    return t/12
def anc(d,ref=datetime.date(2026,12,31)):
    y,m,dd=map(int,d.split("-")); a=ref.year-y
    if (ref.month,ref.day)<(m,dd): a-=1
    return max(0,a)
def calc(x):
    pres = x["contrat"]=="Prestation"; stage = x["contrat"]=="Stage"; sal = not pres
    a=anc(x["entree"]); taux = a/100 if (a>=2 and not stage and sal) else 0
    base=x["base"]; prime=r(base*taux)
    rem=base+x["sursalaire"]; th=rem/(40*52/12); tha=rem/173.33333333333334
    hs=th*(x["hs115"]*1.15+x["hs140"]*1.4+x["hs160"]*1.6+x["hs200"]*2)
    ret=(x["abs"]+x["mal"])*tha; indm=x["mal"]*tha*(x["tauxMal"] if x["tauxMal"]>0 else 1)
    brut_c=base+x["sursalaire"]+prime+hs-ret+indm; brut=brut_c+x["grat"]
    pi=parts_ir(x["situation"],x["enfants"],x["csr"]); pt=min(1+x["femmes"],5)
    i=0 if not sal else ir(brut_c,pi)
    if sal and x["grat"]>0:
        # supplément d'IR annuel dû à la gratification (méthode du moteur : IR annuel sur 12*brut+grat)
        a2=brut_c*12+x["grat"]; imp=a2-min(a2*.3,900000); imp=math.floor(imp/1000)*1000
        t=bareme(imp); red=0
        if pi in RED: tx,mn,mx=RED[pi]; red=min(mx,max(t*tx,mn))
        i+=max(0,max(0,t-red)-i*12)
    tr=trimf(brut_c,pt) if sal else 0
    cad = x["statut"]=="cadres" and sal
    rg=min(brut,432000) if sal else 0; rc=min(brut,1296000) if cad else 0; css=min(brut,63000) if sal else 0
    rg_s=rg*.14*.4; rg_p=rg*.14*.6; rc_s=rc*.06*.4; rc_p=rc*.06*.6
    af=css*.07; at=css*.01; cf=brut*.03 if sal else 0; brs=brut*.05 if pres else 0
    ret_tot=i+x["regul"]+tr+brs+rg_s+rc_s
    cp=sum(r(v) for v in [cf,rg_p,rc_p,af,at,0])
    # transport
    jours=(x["abs"]+x["mal"])/8; mode=x.get("tmode","entiere")
    if pres: tp=0
    elif mode=="entiere" or jours==0: tp=26000
    else:
        base_j=30 if mode=="jour" else sum(1 for d in range(1,32) if d<=31 and datetime.date(2026,12,d).weekday()<5)
        tp=r(26000*max(0,base_j-jours)/base_j)
    pan=x["paniers"]*3000; net=brut-ret_tot+tp+pan+x["km"]
    return dict(partsIR=pi,partsTRIMF=pt,brut=brut,primeAnc=prime,baseRG=rg,baseRC=rc,baseCSS=css,ipresRG_s=rg_s,ipresRC_s=rc_s,ipresRG_p=rg_p,ipresRC_p=rc_p,css_af=af,css_at=at,cfce=cf,brs=brs,ir=i,trimf=tr,transport=tp,chargesPat=cp,net=net)
out=[]; ecarts=[]
for x in rows:
    o=calc(x); e=eng[x["id"]]
    d={k:(e["partsTRIMF"]-o[k] if k=="partsTRIMF" else None) for k in []}
    diffs={}
    for k,v in o.items():
        ev=e[k if k!="partsTRIMF" else "partsTRIMF"]
        tol=0 if k.startswith("parts") else 2
        if abs(ev-v)>tol: diffs[k]=(round(v,2),round(ev,2))
    out.append(dict(id=x["id"],oracle=o,engine=e,ecarts=diffs))
json.dump(out,open("resultats.json","w"),ensure_ascii=False,indent=1)
bad=[o for o in out if o["ecarts"]]
print(len(out),"profils;",len(bad),"avec écart")
for o in bad: print(o["id"],o["ecarts"])
