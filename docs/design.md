# Company search: design

**Goal.** CAs, lawyers and business owners find the right company without knowing its registered spelling.

**Approaches.** (A) Static React app, search in the browser: instant and free, does not scale to millions.
(B) Next.js with a search API: more backend, more latency and loading states. (C) Plain HTML and JavaScript:
smallest, harder to test. **Chosen: A**, hosted on Vercel.

**Parts.** `src/data.ts` reads the CSV. `src/search.ts` ranks matches. `src/App.tsx` and `src/ResultCard.tsx`
draw the page. `src/styles.css` holds the colours, type and layout.

**Style.** Geist; purple #A860B9 (deeper #864D94 for text and buttons), navy #192839, footer #0A0D12.
No demo badge or disclaimer on the page. Search engines are asked not to list it.
