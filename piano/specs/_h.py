H={"id":"b01","visual":"hook","say":"Cose sul lavoro che il tuo capo spera che tu non scopra mai.","text":"COSE SUL LAVORO CHE IL TUO CAPO SPERA CHE TU [r]NON SCOPRA MAI[/r]"}
def W(i): return {"id":i,"visual":"wrong","say":"Peccato che non funzioni così.","text":"PECCATO CHE [g]NON FUNZIONI COSÌ[/g]"}
def CTA(i1,i2,say,text): return [{"id":i1,"visual":"cta","say":say,"text":text},{"id":i2,"visual":"cta","say":"Scrivici: verifichiamo il tuo caso, e non anticipi un euro.","text":"[i]SCRIVICI[/i]: VERIFICHIAMO IL TUO CASO E [g]NON ANTICIPI UN EURO[/g]"}]
# Nuova serie (stipendi, fatture, TFR non pagati): chiusura con Pagamee e gancio per chi lavora in proprio
H2={"id":"b01","visual":"hook","say":"Cose che chi non ti paga spera che tu non scopra mai.","text":"COSE CHE CHI NON TI PAGA SPERA CHE TU [r]NON SCOPRA MAI[/r]"}
def CTA2(i1,i2,say,text): return [{"id":i1,"visual":"cta","say":say,"text":text},{"id":i2,"visual":"cta","say":"Noi di Pagamì recuperiamo i tuoi crediti, senza spese anticipate. Scrivici.","text":"NOI DI [i]PAGAMEE[/i] RECUPERIAMO I TUOI CREDITI, [g]SENZA SPESE ANTICIPATE[/g]. [i]SCRIVICI[/i]"}]
