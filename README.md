# Company search

Search 600 made-up Indian companies by name, former name or company number, even with a spelling mistake.

## Run it

```bash
npm install
npm run dev      # local development
npm test         # search tests
npm run build    # production build in dist/
```

## What it does

- Ignores case, punctuation, "&" versus "and", and "Private / Pvt / Limited / Ltd".
- Forgives one or two wrong, missing, extra or swapped letters, and half-typed words.
- Matches former names and labels them.
- Accepts a full or partial company number (CIN), including small typos.
- Filters by state and status, with live counts. The address bar keeps the search, so it can be shared.
- Handles empty, too short, very long, no-match, hidden-by-filters and failed-load states.

## Decisions

- **Telling companies apart.** 308 of the 600 rows share their exact name with another row, so every result shows
  number, state, status, incorporation date and paid-up capital, and says how many companies share the name.
- **Ranking.** Exact name, then starts-with, all words, contains, then spelling-tolerant matches. A current name
  ranks above the same match on a former name. Ties go to Active companies.
- **No server.** The list is about 60 KB, so search runs in the browser and is instant.
- **Native dropdowns** for filters: accessible, and phones show their own picker.
- **Style.** Geist type and purple, navy and near-black colours taken from FileSure's careers site.

## Limits

- The ranking scans every row on each keystroke. That suits hundreds of rows, not millions; at FileSure's scale
  this belongs on a server, for example PostgreSQL trigram indexes or a search engine such as Typesense.
- Spelling tolerance is by letters, not sound, and words of three letters or fewer must be typed correctly.

## How AI was used and checked

Built with Claude Code: data profiling, the plan, code, tests and browser checks.

- Search behaviour was written as tests against the real CSV before the code.
- One test was wrong, not the code: it expected "Harbourly Electricals" to be only a former name, but other
  companies currently hold that name. 30 rows have a former name that is another company's current name.
- Each page state was checked in a real browser at 1440, 390 and 320 px wide for sideways scrolling and errors.
- Screenshots showed the phone heading pushing results down, so it was tightened.
