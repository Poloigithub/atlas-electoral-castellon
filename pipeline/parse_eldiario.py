"""Generales del 29-N-2026 (provisional) a partir de los datos publicados por elDiario.es.

El Ministerio del Interior todavía no ha publicado el fichero oficial de 2026. Mientras
tanto se usa el escrutinio provisional al 100 % que publica elDiario.es, que se ha
validado con 2023: sus datos de 2023 coinciden al voto con los del Ministerio en los
135 municipios y en las 444 secciones de la provincia.

Entradas (pipeline/raw/eldiario/, no versionadas; ver la cabecera de cada URL abajo):
  2611_congreso_municipios.json   votos por municipio
  2611_congreso_partidos.json     códigos de candidatura -> siglas
  datos-censales-generales-2611.csv  votos por sección censal (seccionado vigente en 2026)
Salida: pipeline/out/elections/gen-202611.json con el mismo formato que parse_mir.py.

Cuando el Ministerio publique 02202611_MESA.zip: añadir (2026, 11) a GENERALES en
elections.py, ejecutar download.py y parse_mir.py (que sobrescribirá este fichero) y
después normalize.py.

Uso: python3 parse_eldiario.py && python3 normalize.py
"""
import csv
import json
from pathlib import Path

HERE = Path(__file__).parent
RAW = HERE / "raw" / "eldiario"
OUT = HERE / "out" / "elections"
PROV = "12"

URLS = {
    "2611_congreso_municipios.json": "https://elecciones-api.eldiario.es/data/2611/congreso_municipios.json?distritos=1&compressed=1",
    "2611_congreso_partidos.json": "https://elecciones-api.eldiario.es/data/2611/congreso_partidos.json?compressed=1",
    "datos-censales-generales-2611.csv": "https://datos.eldiario.es/elecciones/generales/2611/noche/datos/censales/datos-censales-generales-2611.csv",
}

# Denominaciones completas (elDiario.es solo da siglas); sirven para clasificar en parties.py
NOMBRES = {
    "PP": "PARTIDO POPULAR", "PSOE": "PARTIDO SOCIALISTA OBRERO ESPAÑOL", "Vox": "VOX",
    "Comp-FV": "COMPROMÍS: FRONT VALENCIÀ (COMPROMÍS-EUPV-PODEM-ERPV)", "SALF": "SE ACABÓ LA FIESTA",
    "PACMA": "PARTIDO ANIMALISTA CON EL MEDIO AMBIENTE", "PCTE": "PARTIDO COMUNISTA DE LOS TRABAJADORES DE ESPAÑA",
    "FE de las JONS": "FALANGE ESPAÑOLA DE LAS JONS", "F. Amplio": "FRENTE AMPLIO", "Podemos": "PODEMOS",
}


def main():
    for f, url in URLS.items():
        if not (RAW / f).exists():
            raise SystemExit(f"Falta {RAW / f}. Descárgalo de {url} (con cabecera Referer: https://www.eldiario.es/)")
    mun = json.load(open(RAW / "2611_congreso_municipios.json"))
    par = json.load(open(RAW / "2611_congreso_partidos.json"))
    ref = json.load(open(OUT / "gen-202307.json"))  # nombre, partido judicial, comarca y población

    parties = {}
    municipios = {}
    for k, v in mun.items():
        if not (k.startswith(PROV) and len(k) == 5):
            continue
        code = k[2:]; i = v["i"]; r = ref["municipios"].get(code, {})
        votes = {c: [x["v"], 0] for c, x in v["v"].items() if x["v"]}
        for c in votes:
            s = par.get(c, {}).get("sigla", c)
            parties[c] = {"sig": s, "name": NOMBRES.get(s, s.upper()), "nat": par.get(c, {}).get("group", "")}
        cand = sum(x[0] for x in votes.values())
        if cand + i["bl"] + i["nl"] != i["ok"]:
            raise SystemExit(f"Municipio {code}: votantes no cuadran")
        municipios[code] = {"name": r.get("name", code), "pj": r.get("pj", 0), "comarca": r.get("comarca", 0),
                            "pob": r.get("pob", 0), "censo": i["censo"], "blanco": i["bl"], "nulos": i["nl"],
                            "cand": cand, "seats": 0, "votes": votes}

    secciones = {}
    with open(RAW / "datos-censales-generales-2611.csv", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            if not r["cusec"].startswith(PROV):
                continue
            votes = {c: int(x) for c, x in r.items() if c not in ("cusec", "censo", "votantes", "blanco", "nulos") and x and int(x)}
            for c in votes:
                if c not in parties:
                    s = par.get(c, {}).get("sigla", c)
                    parties[c] = {"sig": s, "name": NOMBRES.get(s, s.upper()), "nat": par.get(c, {}).get("group", "")}
            cand = sum(votes.values())
            if cand + int(r["blanco"]) + int(r["nulos"]) != int(r["votantes"]):
                raise SystemExit(f"Sección {r['cusec']}: votantes no cuadran")
            secciones[r["cusec"][2:]] = {"censo": int(r["censo"]), "blanco": int(r["blanco"]), "nulos": int(r["nulos"]),
                                         "cand": cand, "votes": votes}

    # comprobación: las secciones suman el resultado municipal
    for code, m in municipios.items():
        ss = [s for k, s in secciones.items() if k[:3] == code]
        for f in ("censo", "blanco", "nulos", "cand"):
            if sum(s[f] for s in ss) != m[f]:
                raise SystemExit(f"Municipio {code}: la suma de secciones no cuadra en {f}")

    out = {"id": "gen-202611", "kind": "generales", "year": 2026, "month": 11,
           "fuente": "elDiario.es, escrutinio provisional al 100 % (pendiente de los datos oficiales del Ministerio del Interior)",
           "parties": parties, "municipios": municipios, "secciones": secciones}
    dest = OUT / "gen-202611.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"gen-202611: {len(municipios)} municipios, {len(secciones)} secciones, {len(parties)} candidaturas -> {dest.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
