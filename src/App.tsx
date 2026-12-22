import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { parseCsv, type Company } from './data';
import { ResultCard } from './ResultCard';
import { MAX_QUERY, buildIndex, hasSearchableText, looksLikeNumber, search, suggest, type Result } from './search';

const PAGE = 20;
const EXAMPLES = [
  { label: 'By name', query: 'Manthan Logistics' },
  { label: 'With a spelling mistake', query: 'mantan logistcs' },
  { label: 'By former name', query: 'Everline Foods' },
  { label: 'By company number', query: 'U63241UP2023PTC100000' },
];

const fromUrl = (key: string) => new URLSearchParams(location.search).get(key)?.slice(0, MAX_QUERY) ?? '';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; companies: Company[] };

export default function App() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });

  const fetchList = useCallback(() => {
    setLoad({ status: 'loading' });
    fetch(`${import.meta.env.BASE_URL}companies.csv`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((text) => {
        const companies = parseCsv(text);
        if (!companies.length) throw new Error('Empty company list');
        setLoad({ status: 'ready', companies });
      })
      .catch(() => setLoad({ status: 'error' }));
  }, []);

  useEffect(fetchList, [fetchList]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap">
          <a className="wordmark" href={import.meta.env.BASE_URL}>FILESURE</a>
          <span className="section">Company search</span>
          <a className="out" href="https://www.filesure.in">filesure.in ↗</a>
        </div>
      </header>

      <main id="main">
        {load.status === 'ready' ? (
          <Search companies={load.companies} />
        ) : (
          <div className="column notice" role="status">
            {load.status === 'loading' ? (
              <p>Loading the company list…</p>
            ) : (
              <>
                <h2>We couldn’t load the company list</h2>
                <p>Check your internet connection, then try again.</p>
                <button type="button" className="button" onClick={fetchList}>Try again</button>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <p className="wordmark">FILESURE</p>
          <p>Instant access to business intelligence</p>
          <a href="https://www.filesure.in">filesure.in</a>
        </div>
      </footer>
    </>
  );
}

function Search({ companies }: { companies: Company[] }) {
  const index = useMemo(() => buildIndex(companies), [companies]);
  const states = useMemo(() => [...new Set(companies.map((c) => c.state))].sort(), [companies]);
  const statuses = useMemo(() => [...new Set(companies.map((c) => c.status))].sort(), [companies]);
  const nameCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of companies) counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
    return counts;
  }, [companies]);

  const [query, setQuery] = useState(() => fromUrl('q'));
  const [state, setState] = useState(() => (states.includes(fromUrl('state')) ? fromUrl('state') : ''));
  const [status, setStatus] = useState(() => (statuses.includes(fromUrl('status')) ? fromUrl('status') : ''));
  const [shown, setShown] = useState(PAGE);
  const input = useRef<HTMLInputElement>(null);

  // Keep the address bar shareable.
  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query);
    if (state) params.set('state', state);
    if (status) params.set('status', status);
    const qs = params.toString();
    const id = setTimeout(() => history.replaceState(null, '', qs ? `?${qs}` : location.pathname), 250);
    return () => clearTimeout(id);
  }, [query, state, status]);

  useEffect(() => setShown(PAGE), [query, state, status]);

  const deferred = useDeferredValue(query);
  const trimmed = deferred.trim();
  const all = useMemo(() => search(index, deferred), [index, deferred]);
  const inState = (r: Result) => !state || r.company.state === state;
  const inStatus = (r: Result) => !status || r.company.status === status;
  const results = all.filter((r) => inState(r) && inStatus(r));
  const filtered = Boolean(state || status);
  const idle = !trimmed && !filtered;

  const run = (value: string) => {
    setQuery(value);
    input.current?.focus();
  };
  const clearFilters = () => {
    setState('');
    setStatus('');
  };

  return (
    <>
      <div className="intro column">
        <h1>Find a company</h1>
        <p>Search by name, former name or company number (CIN). Small spelling mistakes are fine.</p>
      </div>

      <div className="controls">
        <form className="column" role="search" onSubmit={(e) => { e.preventDefault(); input.current?.blur(); }}>
          <div className="searchbox">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <label htmlFor="q" className="sr-only">Company name, former name or company number</label>
            <input
              id="q"
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={MAX_QUERY}
              placeholder="Company name or number"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              autoFocus={window.matchMedia('(pointer: fine)').matches}
            />
            {query && (
              <button type="button" className="clear" onClick={() => run('')} aria-label="Clear search">×</button>
            )}
          </div>
          {query.length >= MAX_QUERY && (
            <p className="hint">Search is limited to {MAX_QUERY} characters. The main words of the name are enough.</p>
          )}

          <div className="filters">
            <Select label="State" all="All states" value={state} onChange={setState} options={states}
              count={(v) => all.filter((r) => inStatus(r) && r.company.state === v).length} />
            <Select label="Status" all="Any status" value={status} onChange={setStatus} options={statuses}
              count={(v) => all.filter((r) => inState(r) && r.company.status === v).length} />
            {filtered && (
              <button type="button" className="link" onClick={clearFilters}>Clear filters</button>
            )}
          </div>
        </form>
      </div>

      <div className="column results">
        {idle ? (
          <section className="start" aria-labelledby="try">
            <h2 id="try">Try a search</h2>
            <ul>
              {EXAMPLES.map((e) => (
                <li key={e.query}>
                  <button type="button" onClick={() => run(e.query)}>
                    <span>{e.label}</span>
                    <strong>{e.query}</strong>
                  </button>
                </li>
              ))}
            </ul>
            <p>Or choose a state or status above to browse all {companies.length} companies.</p>
          </section>
        ) : results.length ? (
          <>
            <Summary results={results} query={trimmed} shown={shown} />
            <ol className="list">
              {results.slice(0, shown).map((r) => (
                <ResultCard key={r.company.number} result={r} sameName={nameCounts.get(r.company.name) ?? 1} />
              ))}
            </ol>
            {results.length > shown && (
              <button type="button" className="button secondary" onClick={() => setShown(shown + PAGE)}>
                Show {Math.min(PAGE, results.length - shown)} more
              </button>
            )}
          </>
        ) : (
          <Nothing
            query={trimmed}
            hidden={all.length}
            suggestions={all.length ? [] : suggest(index, trimmed)}
            onPick={run}
            onClearFilters={clearFilters}
          />
        )}
      </div>
    </>
  );
}

function Select(props: {
  label: string; all: string; value: string; options: string[];
  onChange: (value: string) => void; count: (value: string) => number;
}) {
  return (
    <label className="select" data-active={Boolean(props.value)}>
      <span className="sr-only">{props.label}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        <option value="">{props.all}</option>
        {props.options.map((o) => (
          <option key={o} value={o}>{o} ({props.count(o)})</option>
        ))}
      </select>
    </label>
  );
}

function Summary({ results, query, shown }: { results: Result[]; query: string; shown: number }) {
  const n = results.length;
  const top = results[0];
  const approximate = Boolean(query) && top.score < (top.matchedOn === 'number' ? 700 : 600);
  const count = `${n} ${n === 1 ? 'company' : 'companies'}`;
  return (
    <div className="summary" role="status">
      {approximate ? (
        <p>
          <strong>No exact match.</strong>{' '}
          {top.matchedOn === 'number' ? 'These numbers are closest.' : 'Showing close spellings.'} {count}
        </p>
      ) : (
        <p>
          <strong>{count}</strong>
          {n > shown && `, showing the first ${shown}`}
        </p>
      )}
    </div>
  );
}

function Nothing(props: {
  query: string; hidden: number; suggestions: string[];
  onPick: (query: string) => void; onClearFilters: () => void;
}) {
  const { query, hidden, suggestions } = props;

  if (hidden) {
    return (
      <div className="notice" role="status">
        <h2>Nothing matches with these filters</h2>
        <p>
          {hidden} {hidden === 1 ? 'company matches' : 'companies match'} outside the state or status you chose.
        </p>
        <button type="button" className="button" onClick={props.onClearFilters}>Clear filters</button>
      </div>
    );
  }

  if (query && !looksLikeNumber(query) && !hasSearchableText(query)) {
    return (
      <div className="notice" role="status">
        <h2>Keep typing</h2>
        <p>Add at least two letters of the company’s own name. “Private” and “Limited” alone match almost everyone.</p>
      </div>
    );
  }

  return (
    <div className="notice" role="status">
      <h2>No company found</h2>
      {query && <p className="echo">Nothing matches “{query}”.</p>}
      {suggestions.length > 0 && (
        <div className="suggestions">
          <p>Did you mean:</p>
          {suggestions.map((s) => (
            <button type="button" key={s} onClick={() => props.onPick(s)}>{s}</button>
          ))}
        </div>
      )}
      <p>What to try next:</p>
      <ul>
        <li>Use fewer words, such as just the first part of the name.</li>
        <li>Try the company’s former name.</li>
        <li>Search by company number. The last six digits are enough.</li>
      </ul>
    </div>
  );
}
