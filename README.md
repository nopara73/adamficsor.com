# Adam Ficsor's personal website

Plain HTML and CSS, published with GitHub Pages at https://adamficsor.com/.

## Editing

- `site/index.html`: concise biography and selected work.
- `content/work.json`: selected work, source links, inspected evidence, and exclusions.
- `content/archive.json`: curated talks, guest interviews, hosted conversations, and writing.
- `tools/build_archives.py`: renders the work page and four archives using Python's standard library.
- `site/work.html`, `site/podcast.html`, `site/talks.html`, `site/interviews.html`, `site/writing.html`: generated pages.
- `site/style.css`: layout and typography.
- `site/CNAME`: the canonical domain.

After changing the archive data, run `python tools/build_archives.py` and include
the generated pages in the commit. Push to `master` to publish. The Pages workflow
also renders the archives before uploading. No third-party build or runtime
dependencies are required.
For a local preview, run `python -m http.server 8271 --bind 127.0.0.1 --directory site`.

## Longevity World Cup documentary

`site/longevity-world-cup/` is a standalone film page. Its poster and 21 chapter
stills load locally. The poster and chapter links go straight to the LWC YouTube
upload when JavaScript is off. With JavaScript on, choosing a link loads the
privacy-enhanced player at the requested time. The social preview uses the
YouTube cover. The homepage link lives in `site/index.html` and the Work entry
in `content/work.json`.

## Audio memoir

The homepage cover plays the film on demand via `site/memoir-preview.js`.
The title and the Memoar menu link to /memoir/. The memoir is a static
page, independent of the archive generator. Its MP3 is both the stream and the
MP3 download. The M4B is the audiobook download. The player waits for the
listener to press Play. Chapter links work with the browser's own player when
JavaScript is disabled.

Links such as /memoir/#t=2268.21 open at a time in seconds without playing.
The player remembers position and speed in this browser's local storage.
Keep the cue times, artwork, audio and waveform together when changing editions.
To test jumps locally, use an HTTP server that supports byte ranges.

## Hosting and domains

This project uses its own repository and custom domain. The account-level
`nopara73.github.io` repository retains no custom domain, so existing project
sites such as `/StreetWorkout/` retain their GitHub Pages origin and browser storage.

The two alternative domains, `nopara73.com` and `ficsoradam.com`, redirect to
`adamficsor.com`. Cloudflare handles DNS and those redirects on the Free plan.
The apex uses GitHub Pages directly with HTTPS enforced. Cloudflare redirects
`www.adamficsor.com` to the apex, preserving the path and query string.

## Content references

The design is inspired by the simplicity of https://www.ethanheilman.com/.
All copy is original; no biography or article content was copied from that site.

- https://github.com/nopara73
- https://github.com/nopara73/LongevityWorldCup
- https://github.com/nopara73/ZeroLink
- https://eprint.iacr.org/2021/206
- https://nopara73.medium.com/
- https://nopara73.medium.com/goodbye-wasabi-c8116c88fb8c
- https://github.com/nopara73/ScamouraiWallet/blob/master/POST_MORTEM.md
- https://github.com/ProgrammingBlockchain/ProgrammingBlockchain/blob/master/cover.md
- https://github.com/nopara73/LongevityWorldCup/blob/master/LongevityWorldCup.Documentation/About.md

Ádám created Wasabi Wallet and ZeroLink. Preserve that distinction when editing
the biography; a historical contributor list is not a list of co-creators.
He no longer identifies as a software developer. Street Workout is a minor side
project, not a main project alongside Wasabi and Longevity World Cup.

The site uses no analytics or remote fonts. Both film pages wait for the
viewer to start playback before loading YouTube.

The October 2026 update applies a curated primary-source audit. The work data
records what was inspected and why entries were selected or excluded; repository
existence and star counts alone do not establish a finished contribution.
Archive dates distinguish event dates from release or upload dates. Preserve
the Advancing Bitcoin excerpt label and do not invent missing slides or dates.
The fuller work page links the evidence for each contribution.

Keep Longevity World Cup and Immortal Combat prominent as current work. The
introduction explains what each project is for a reader encountering it for
the first time. Forbes recognition is the Hungary 2020 list. WabiSabi's
preprint and journal article are one work.
TumbleBit and ShareLock acknowledgments do not imply paper co-authorship.
P2EP followed group discussion; BIP78 is Nicolas Dorier's proposal. Do not
present the biological-age clock experiments as validated clinical results.
Keep unfinished EDD, LastWallet, the Lustgarten calculator, and Longevity
Specific Training out of the portfolio. Credit Block Digest podcast co-hosting;
do not infer a substantive role from its experimental Medium publication.
Annie Nosh is the first podcast recommendation. Keep the earlier Pursuit of
Value series and David Friedman conversation distinct from Immortal Combat.
Block Digest co-hosting spanned many episodes; a linked example does not describe
the extent of that role. The first YouTube upload is the Hungarian
"Ketogén diéta motiváció" (1 September 2013), a ten-day personal diet experiment.
This is a standalone video, not a podcast. Keep it on the work page and outside
the homepage podcast section.
