# Lugha Yetu (proof of concept)

Stories, dictionary and lessons for a speaker community, usable offline. The demo content is Swahili.

## Run

    python3 -m http.server 8000 --bind 127.0.0.1 --directory app

Open http://localhost:8000. Offline saving needs `localhost` or an HTTPS address, so to try it on a phone, put the `app/` folder on any HTTPS static host.

## Layout

- `app/` the whole web app: plain HTML, CSS and JavaScript, no build step or server code
- `app/packs/swa/` the content pack: `pack.json` plus audio and pictures
- `tools/build_swahili_pack.py` makes the pack; `--cached` rebuilds from files already downloaded
- `tools/links_to_review.tsv` each story word and the entry it was linked to, for a speaker to check
- `tools/test_app.js` browser test, including switching the server off

## Another language

Write a script that produces the same `pack.json`, then change `packs/swa` in `app.js` and `sw.js`.

- `entries`: headword, glosses, plural, topics, recording (from FLEx/LIFT)
- `stories`: pages of words, each optionally linked to an entry, with translation, picture and recording (from ELAN)
- `lessons`: a word list and a linked story
- `sounds`: letter and example word

Glosses follow the interface language (`sw` or `en`), falling back to English when a Swahili one is missing.
The Swahili definitions in `tools/glosses_sw.txt` are drafts and need checking by a fluent speaker.

## Sources

Stories: Storybooks Tanzania / African Storybook, CC BY (credits on each story's last page).
Dictionary: English Wiktionary via kaikki.org, CC BY-SA 4.0. Word recordings: Wikimedia Commons, credited in the Offline tab.
