"""Data for the viewer's page «Auswertung» (site/auswertung.html): static shards the browser combines.

After thodel/ssrq_print (ssrq_print/analysis.py, corpus.py), for the letters of this series. Run by build_site.py at
the end of the build, from what it has just written (site/data/index.json, letters/, correspondence.json):

    python scripts/analysis.py            # -> site/data/analysis/

Text parts: «Brieftext» (the edition's transcription, else the joint reading of the machine readings) and «Regest»
(the edition's regest, else the draft regest). The finest unit, called a group here (SSRQ: a volume), is a partner
place and whether the letter is edited («Zürich · ediert»); its «region» (SSRQ: canton) is the partner's region from
the page «Korrespondenz», «ohne Ort» where a letter has no placed partner.

  meta.json     parts, decades, groups [id, label, region, status, letters], tokens per group × part × decade,
                letters per decade
  docs.json     letter number -> [group index, year or 0, letter id]
  ix/<k>.json   normalised word -> {"f": {form: count}, "n": letters, "p": letters (delta-coded)}
  tf/<k>.json   normalised word -> [[group, part, decade, count], …] (words with at least MIN_TF occurrences)
  sf/<k>.json   normalised word -> {form: [[group, part, decade, count], …]} (spelling forms, MIN_SF occurrences)
  top/<g>.json  per group and part the most frequent normalised words, [word, [[decade, count], …]];
                top/_<region>_<status>.json the same summed
"""

from __future__ import annotations

import json
import re
import shutil
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "site" / "data"
OUT = DATA / "analysis"
PARTS = ["source", "regest"]
PART_DE = {"source": "Brieftext", "regest": "Regest"}
MIN_IX, MIN_TF, MIN_SF = 2, 20, 100
SF_FORMS, SF_SHARE = 8, 0.01
TOP_N = {"source": 2000, "regest": 1000}
DEC0, DEC1 = 1400, 1690           # decades 1400 … 1690; letters without a year: index -1 («ohne Jahr»)
NOPLACE = "ohne Ort"

LETTERS = "A-Za-zÀ-ÖØ-öø-ÿĀ-žſƀ-ɏ̀-ͯ"
TOKEN = re.compile(rf"[{LETTERS}]+(?:['’][{LETTERS}]+)?")
BREAK = re.compile(rf"([{LETTERS}])[-‑¬=⸗]\s*\n\s*(?=[a-zäöüſß])")   # «zuoge=\nfallen», «erbe-\nren»
NORM_RULES = [(r"[àáâ]", "a"), (r"[èéê]", "e"), (r"[ìíî]", "i"), (r"[òóô]", "o"), (r"[ùúûůʋ]", "u"), (r"^i(?=[aeouäöü])", "j"),
              (r"[æ]", "ae"), (r"[œ]", "oe"), (r"ÿ", "y"), (r"(?<=[aeiouäöü])h(?=[^aeiouäöü]|$)", ""),
              (r"^v(?=[^aeiouäöüy])", "u"), (r"(?<=[^aeiouäöü])v(?=[^aeiouäöüy]|$)", "u"),
              (r"(?<=[aeiouäöü])u(?=[aeiouäöü])", "v"), (r"y", "i"), (r"^j(?=[^aeiouäöü])", "i"),
              (r"(?<=[^aeiouäöü])j(?=[^aeiouäöü]|$)", "i"), (r"th", "t"), (r"dt$", "t"), (r"([bdfgklmnprtsz])\1+", r"\1"),
              (r"ů|uo", "u")]
_NORM = [(re.compile(a), b) for a, b in NORM_RULES]
_cache: dict[str, str] = {}


def clean(text: str) -> str:
    t = BREAK.sub(lambda m: m.group(1), (text or "").replace("\r", ""))
    return re.sub(r"\s+", " ", t).strip()


def form(tok: str) -> str:
    import unicodedata
    # combining marks (u with a small o above, written u + U+0366) fold into the letter: ů-like forms compare
    t = unicodedata.normalize("NFC", tok.replace("ſ", "s").lower())
    return t.replace("uͦ", "ů").replace("ͤ", "e")


def norm(f: str) -> str:
    """Gentle normalised spelling (switchable in the page): u/v, i/j/y by position, accents, ů/uo, doubled consonants,
    th, silent h after a vowel; the same rules as site/analysis.js."""
    n = _cache.get(f)
    if n is None:
        n = f
        for rx, rep in _NORM:
            n = rx.sub(rep, n)
        _cache[f] = n
    return n


def slug(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", s).strip("_") or "x"


def key(word: str) -> str:
    k = re.sub(r"[^a-z0-9]", "_", word[:2].lower())
    return k if len(k) == 2 else (k + "_")


def dec(year) -> int:
    if not year or not DEC0 <= int(year) < DEC1 + 10:
        return -1
    return (int(year) - DEC0) // 10


def letters() -> list[dict]:
    """Every letter with its text parts, year and group."""
    ix = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    corr = json.loads((DATA / "correspondence.json").read_text(encoding="utf-8")) if (DATA / "correspondence.json").exists() else {}
    partner = {lid: corr["partners"][i] for lid, i in (corr.get("letters") or {}).items()}
    out = []
    for l in ix:
        d = json.loads((DATA / "letters" / f"{l['id']}.json").read_text(encoding="utf-8"))
        src = "\n".join((p.get("text") or ((p.get("readings") or {}).get("joint") or {}).get("text") or "") for p in d["pages"])
        reg = d.get("regest") or ((d.get("auto_regest") or {}).get("regest") or "")
        m = re.match(r"(\d{4})", l.get("date") or "")
        year = int(m.group(1)) if m else (l.get("year") if isinstance(l.get("year"), int) else None)
        p = partner.get(l["id"])
        out.append({"id": l["id"], "year": year, "edited": l.get("edited") is not False,
                    "place": p["name"] if p else NOPLACE, "region": p["region"] if p else NOPLACE,
                    "parts": {k: clean(v) for k, v in (("source", src), ("regest", reg)) if v and v.strip()}})
    return out


def build(out: Path = OUT) -> dict:
    if out.exists():
        shutil.rmtree(out)
    for sub in ("ix", "tf", "sf", "top"):
        (out / sub).mkdir(parents=True, exist_ok=True)
    w = lambda path, obj: path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    ndec = (DEC1 - DEC0) // 10 + 1
    ls = letters()
    gidx: dict[tuple, int] = {}
    groups: list = []
    for l in sorted(ls, key=lambda l: (l["region"] == NOPLACE, l["region"], l["place"], not l["edited"])):
        g = (l["place"], l["edited"])
        if g not in gidx:
            gidx[g] = len(groups)
            status = "ed" if l["edited"] else "un"
            groups.append([f"{slug(l['place'])}_{status}",
                           f"{l['place']} · {'ediert' if l['edited'] else 'nicht ediert'}", slug(l["region"]), status, 0])
    tok = [[[0] * (ndec + 1) for _ in PARTS] for _ in groups]
    docs, nd = [], Counter()
    freq, forms, post = Counter(), defaultdict(Counter), defaultdict(list)
    cells = Counter()        # (word, group, part, decade)
    fcells = Counter()       # (word, form, group, part, decade)
    for i, l in enumerate(ls):
        g = gidx[(l["place"], l["edited"])]
        groups[g][4] += 1
        d = dec(l["year"])
        docs.append([g, int(l["year"] or 0), l["id"]])
        nd[d] += 1
        seen = set()
        for part, txt in l["parts"].items():
            pi = PARTS.index(part)
            toks = [m.group(0) for m in TOKEN.finditer(txt)]
            tok[g][pi][d] += len(toks)
            for f, n in Counter(form(t) for t in toks).items():
                wd = norm(f)
                freq[wd] += n
                forms[wd][f] += n
                cells[(wd, g, pi, d)] += n
                fcells[(wd, f, g, pi, d)] += n
                if wd not in seen:
                    seen.add(wd)
                    post[wd].append(i)
    regions = {slug(l["region"]): l["region"] for l in ls}
    w(out / "meta.json", {"parts": PARTS, "part_de": PART_DE, "dec0": DEC0, "ndec": ndec, "vols": groups, "regions": regions,
                          "tokens": tok, "pieces_per_dec": [nd.get(k, 0) for k in range(ndec)] + [nd.get(-1, 0)],
                          "min_ix": MIN_IX, "min_tf": MIN_TF, "min_sf": MIN_SF})
    w(out / "docs.json", docs)
    shards = defaultdict(dict)
    for wd, n in freq.items():
        if n < MIN_IX:
            continue
        prev, delta = 0, []
        for x in post[wd]:
            delta.append(x - prev)
            prev = x
        shards[key(wd)][wd] = {"f": dict(forms[wd].most_common(12)), "n": len(post[wd]), "p": delta}
    for k, obj in shards.items():
        w(out / "ix" / f"{k}.json", obj)
    n_ix = sum(len(x) for x in shards.values())
    tf = defaultdict(lambda: defaultdict(list))
    for (wd, g, pi, d), c in cells.items():
        if freq[wd] >= MIN_TF:
            tf[key(wd)][wd].append([g, pi, d, c])
    for k, obj in tf.items():
        w(out / "tf" / f"{k}.json", obj)
    keep = {}
    for wd, c in forms.items():
        if freq[wd] >= MIN_SF and len(c) > 1:
            fs = [f for f, n in c.most_common(SF_FORMS) if n >= SF_SHARE * freq[wd]]
            if len(fs) > 1:
                keep[wd] = set(fs)
    sf = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for (wd, f, g, pi, d), c in fcells.items():
        if f in keep.get(wd, ()):
            sf[key(wd)][wd][f].append([g, pi, d, c])
    for k, obj in sf.items():
        w(out / "sf" / f"{k}.json", obj)
    # top lists per group and per region × status
    per = defaultdict(lambda: defaultdict(lambda: defaultdict(Counter)))   # group -> part -> word -> decade -> n
    for (wd, g, pi, d), c in cells.items():
        per[g][PARTS[pi]][wd][d] += c
    def top(acc):
        return {part: [[wd, sorted(ds.items())] for wd, ds in sorted(words.items(), key=lambda x: -sum(x[1].values()))[:TOP_N[part]]]
                for part, words in acc.items()}
    agg = defaultdict(lambda: defaultdict(lambda: defaultdict(Counter)))
    for g, acc in per.items():
        w(out / "top" / f"{groups[g][0]}.json", top(acc))
        a = agg[f"_{groups[g][2]}_{groups[g][3]}"]
        for part, words in acc.items():
            for wd, ds in words.items():
                a[part][wd].update(ds)
    for name, acc in agg.items():
        w(out / "top" / f"{name}.json", top(acc))
    mb = round(sum(f.stat().st_size for f in out.rglob("*.json")) / 1e6, 1)
    return {"letters": len(docs), "groups": len(groups), "words": len(freq), "indexed": n_ix, "with_tf": sum(len(x) for x in tf.values()),
            "with_sf": len(keep), "mb": mb}


def main() -> None:
    print(f"analysis: {build()} -> {OUT}")


if __name__ == "__main__":
    main()
