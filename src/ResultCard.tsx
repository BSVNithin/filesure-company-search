import { useState } from 'react';
import { formatCapital, formatDate } from './format';
import { normalizeWords, type Result } from './search';

/** Bold-tints the words of `text` that the search matched. */
function Highlight({ text, hits }: { text: string; hits: string[] }) {
  if (!hits.length) return <>{text}</>;
  return (
    <>
      {text.split(/(\s+)/).map((part, i) =>
        normalizeWords(part).some((w) => hits.includes(w)) ? <mark key={i}>{part}</mark> : part,
      )}
    </>
  );
}

function CopyButton({ value }: { value: string }) {
  const [label, setLabel] = useState('Copy');
  const copy = () => {
    const done = (text: string) => {
      setLabel(text);
      setTimeout(() => setLabel('Copy'), 1600);
    };
    if (!navigator.clipboard) return done('Select to copy');
    navigator.clipboard.writeText(value).then(() => done('Copied'), () => done('Select to copy'));
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-label={`Copy company number ${value}`}>
      <span aria-live="polite">{label}</span>
    </button>
  );
}

export function ResultCard({ result, sameName }: { result: Result; sameName: number }) {
  const { company, matchedOn, hits } = result;
  return (
    <li className="card">
      <div className="card-head">
        <h3>
          <Highlight text={company.name} hits={matchedOn === 'name' ? hits : []} />
        </h3>
        <span className="status" data-status={company.status}>
          {company.status}
        </span>
      </div>

      {company.oldName && (
        <p className="former">
          Formerly <Highlight text={company.oldName} hits={matchedOn === 'oldName' ? hits : []} />
          {matchedOn === 'oldName' && <span className="tag">Matched former name</span>}
        </p>
      )}

      <p className="number">
        <span className="sr-only">Company number </span>
        <code>{company.number}</code>
        <CopyButton value={company.number} />
      </p>

      <dl>
        <div>
          <dt>State</dt>
          <dd>{company.state}</dd>
        </div>
        <div>
          <dt>Incorporated</dt>
          <dd>{formatDate(company.incorporated)}</dd>
        </div>
        <div>
          <dt>Paid-up capital</dt>
          <dd>{formatCapital(company.capital)}</dd>
        </div>
      </dl>

      {sameName > 1 && (
        <p className="same-name">
          {sameName} companies are registered with this name. Check the number, state and date.
        </p>
      )}
    </li>
  );
}
