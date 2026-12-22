export type Company = {
  number: string;
  name: string;
  oldName: string;
  state: string;
  /** DD-MM-YYYY, as supplied */
  incorporated: string;
  status: string;
  capital: number;
};

/** Minimal CSV reader that also handles quoted fields. */
function rows(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

export function parseCsv(text: string): Company[] {
  const [header, ...body] = rows(text.replace(/^\uFEFF/, ''));
  const at = (key: string) => {
    const i = header?.indexOf(key) ?? -1;
    if (i < 0) throw new Error(`Company list is missing the "${key}" column`);
    return i;
  };
  const cols = {
    number: at('company_number'), name: at('name'), oldName: at('old_name'), state: at('state'),
    incorporated: at('incorporated'), status: at('status'), capital: at('paid_up_capital_inr'),
  };
  return body.filter((r) => r.length > 1).map((r) => ({
    number: r[cols.number],
    name: r[cols.name],
    oldName: r[cols.oldName],
    state: r[cols.state],
    incorporated: r[cols.incorporated],
    status: r[cols.status],
    capital: Number(r[cols.capital]),
  }));
}
