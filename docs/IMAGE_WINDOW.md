# Showing images of unpublished letters

**State since 04.12.2026: open, with no end date.** The images were first shown
from 29.11. to 01.12.2026; Tobias Hodel then decided that they may stay online.

This concerns the letters the Stadtarchiv St. Gallen has **not** published
(Dropbox folder `12_in-process`). The viewer takes the archive's own IIIF image
(`media.sources-online.org` held all 80 of a random sample of 80 unedited pages
on 12.11.2026, mostly with a lower-case `.jpg`) and falls back to our working
copy on tei.dh.unibe.ch for pages the IIIF server lacks. Edited letters are not
affected by any of this.

Two places decide whether the images show:

- **Viewer:** `site/config.json` holds `image_window: {base, from, until}`.
  `until: null` means no end. With an `until`, the viewer stops on its own after
  that day (the visitor's date); with `image_window: null` it neither requests
  nor links any image of an unedited letter. It revalidates `config.json` on every
  load, so a change reaches visitors as soon as Pages has deployed it.
- **Server:** the nginx snippet serves our working copies. With an end date it
  allows only the window's calendar days (server time) and answers `410 Gone` on
  every other day; without one it always serves them.

## Where the images are

| What | Where |
|---|---|
| Originals from Dropbox | `/mnt/wbkolleg_dh_1/Data_SG-Missiven/12_in-process/` (research share) |
| 1500 px working copies (`<stem>.jpg`) | `/mnt/wbkolleg_dh_1/tei/datasets/sg-missiven-images/pages/` |

The working copies are also what the readers read: the gateway runs take them as
`datasets:sg-missiven-images/pages`. The share is mounted world-readable on tei
(dirs 0775, files 0664), so nginx serves them from there, and nothing is copied
onto tei's own disk.

## Opening

1. Agree the dates with the Stadtarchiv St. Gallen.
2. In this repository:

   ```bash
   python3 scripts/image_window.py open --from 2026-11-29                      # no end date
   python3 scripts/image_window.py open --from 2026-11-29 --until 2026-12-01   # only these days
   ```

   This writes `site/config.json` and `deploy/nginx/sg-missiven-images.conf`.
   Commit both and merge to `main`; the Pages workflow publishes the viewer
   change.
3. On tei, as root (`dh` has no passwordless sudo for nginx):

   ```bash
   curl -fsS https://raw.githubusercontent.com/DHBern/sg-missiven-data/main/deploy/nginx/sg-missiven-images.conf | sudo tee /etc/nginx/snippets/sg-missiven-images.conf >/dev/null
   sudo grep -q 'snippets/sg-missiven-images.conf' /etc/nginx/sites-enabled/tei.dh.unibe.ch || echo 'add: include snippets/sg-missiven-images.conf;  to the TLS server block'
   sudo nginx -t && sudo systemctl reload nginx
   ```

   The `include` line goes into the TLS `server` block of
   `/etc/nginx/sites-enabled/tei.dh.unibe.ch`, next to
   `include snippets/live-translate.conf;`. It only needs adding once; later
   changes just replace the snippet file.
4. Check:

   ```bash
   curl -sI https://tei.dh.unibe.ch/sg-missiven-images/StadtASG_Missive_5_9.jpg | head -1
   ```

   While open this answers `200`, otherwise `410`.

## Closing

```bash
python3 scripts/image_window.py close      # config.json: image_window null; snippet: always 410
```

Commit and merge, fetch the snippet onto tei and reload nginx as above. A window
with an end date also ends on its last day without these steps; one without an
end date closes only this way.

## What the snippet does

- `alias` to the working copies, with no directory listing.
- `X-Robots-Tag: noindex, nofollow, noarchive`: the images are meant for the
  viewer, not for search engines.
- `Access-Control-Allow-Origin: https://dhbern.github.io`.
- `Cache-Control: private, max-age=3600`, so a browser does not keep an image
  long after closing.

The tests behind the snippet: on nginx 1.27, `nginx -t` passes. Inside the
window a present file answers 200 and a missing one 404; on a day outside the
window, and with the closed snippet, both answer 410.
