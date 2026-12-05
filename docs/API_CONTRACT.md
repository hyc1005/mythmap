# Data contract (static build)

> The site is a static bundle. The browser fetches world data and the basemap from the Pages base path. Presentation and evidence metadata ship in the JavaScript bundle.

## Frontend world data

`frontend/public/data/myth-world.json` contains `revision`, `coordinate_system`, `coordinate_note`, and ten required arrays: `stages`, `regions`, `terrain`, `places`, `relations`, `domains`, `beasts`, `natural_features`, `passages`, and `text_entities`. The current reader includes 480 passages across the five mountain books. Counts and source coverage are maintained in the generated [content inventory](content-coverage.md), rather than fixed to an early prototype dataset.

- `coordinate_system` is `diagram-units`. The OpenLayers `mythic-plane` uses a `[0, 0, 1200, 800]` layout extent. These x/y values are diagram positions, not WGS84 coordinates or measured distances.
- `atlas/catalog.json` separately holds source records, people, events and geographic candidates. Its `revision_id` is distinct from the world's `revision`; do not substitute one for the other. The current `events` array has 43 entries, including spatial records, and is not an animation count.
- `atlas/story-animations.json` and `atlas/kuafu-journey.json` describe animation assets and timing. Asset URLs may reference SVG, PNG or WebP. Preserve null geographic geometry and the distinction between source evidence and illustrative layout hints.
- The startup loader and `verify:data` share `world-validation.js`. It checks the required fields, chapter order, coordinates and references. The build supplies the expected world revision. A failed startup displays a reload action that preserves the current link.
- The world and Natural Earth requests include a `v` query parameter derived from the published file bytes. Each request has a 20-second deadline. If the basemap fails, the geography view retains its place records and provides a retry action.

## Compiled reader and geography metadata

- `frontend/src/overseas-south.json` contains a fixed Wikisource revision URL and four bilingual excerpts with stable IDs, original text, annotations and facsimile pages. `python data/build_overseas_south.py --check` checks the reviewed source slices and generated output.
- `frontend/src/geography-associations.json` adds local-tradition features and evidence updates keyed by catalog candidate ID. Reference IDs are unique across both datasets. The event and chapter of each reference must resolve in the catalog, and linked evidence uses HTTPS. `verify:data` checks these references and links.

## Bestiary presentation metadata

`frontend/src/bestiary-metadata.json` adds bilingual short names, independent namesake groups, body forms, features and quoted classification evidence. It does not rewrite source names, quotations, IDs or `kind`. The gallery combines 317 original beast records and 67 text deities, then presents 312 creature accounts and 72 deity accounts; 45 morphology classifications remain unresolved. Original names and aliases remain searchable.

`verify:bestiary` checks coverage and classification metadata. `python data/build_semantic_tags.py --check` checks the derived tags against current text and the review records in `data/bestiary-semantic-reviews.json`.

## Language and assets

Localization is performed in the frontend, using `locale-en.json` and `locale-content-en.json`. It preserves IDs and original Chinese names and quotations. `?lang=en` or `?lang=zh` overrides the saved `shanhai-language` preference. English quotations are project translations, not a separately cited English edition.

The Lora and Source Sans 3 font files and their licenses are shipped locally. Large runtime images use lossy WebP (quality 83); card and preview images use separate 320/480px WebP variants; original PNGs remain in `frontend/artwork-source/optimized-originals/`. Update runtime references and `atlas/artwork-manifest.json` together when changing formats. The navigation SVG and reading-notes bookplate are decorative branding.
