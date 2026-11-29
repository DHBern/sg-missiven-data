# Auswertung (word analysis)

The page `auswertung.html` (menu «Auswertung») counts, dates and shows in context the words of all letters, after
the [analysis tab of the SSRQ volumes](https://thodel.github.io/ssrq_print_pages/a/index.html) (`thodel/ssrq_print`,
`ssrq_print/analysis.py`, `site_assets/analysis.js`), ported on 29.11.2026.

- **Text parts:**
  - «Brieftext»: the edition's transcription, else the joint reading of the machine readings;
  - «Regest»: the edition's regest, else the draft regest.
- **Spelling:**
  - «normalisiert» evens out u/v, i/j/y, ů/uo, doubled consonants, th and a silent h after a vowel;
  - «wie geschrieben» keeps the forms as they stand.
  - The rules are the same in `scripts/analysis.py` and `site/analysis.js`.
- **Facets:**
  - Briefe: edited or not;
  - region of the partner and partner place, from the page «Korrespondenz»; letters without a placed partner count as «ohne Ort»;
  - years, text part, spelling, function words.
- **Views:**
  - Begriffe: list, cloud, key words by log-likelihood, and a comparison of two selections A/B;
  - Zeitverlauf: per 10,000 words per decade;
  - Kontexte: KWIC, read from `data/letters/<id>.json`, at most 150 letters, spread evenly over time;
  - Umfeld: words within ±5 and the register entries named in the same letters;
  - Schreibformen: for words with at least 100 occurrences.

## Data

`scripts/analysis.py`, run by `scripts/build_site.py` at the end of every build (also in CI), writes
`site/data/analysis/` (about 20 MB in shards). The unit is a group, a partner place × edited or not (171 groups):

- `meta.json`: tokens per group × part × decade;
- `docs.json`: letter → group, year, id;
- `ix/`: a word's letters and forms;
- `tf/`: counts over time;
- `sf/`: spelling forms;
- `top/`: frequency lists per group and per region × status.

## Limits

- The text of letters not yet edited is a machine reading. Misreadings show up as words of their own: compare «ediert» with
  «nicht ediert» and fragments such as «let», «unt» or «st» are typical of the machine side.
- The edition and the machines write differently (the edition's ů, the readers' uo/ü). «normalisiert» evens out much, not all.
- The page is in German only.
