export const exact = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
export const norm = (s) =>
  exact(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export const index = (rows) =>
  rows.map(([file, num, title, companies]) => {
    const t = norm(title);
    return {
      file,
      num,
      title,
      companies,
      t,
      sortKey: sequence(t),
      c: norm(companies.join(' ')),
    };
  });
// Sort roman season endings without changing the actual source label.
const seasons =
  'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx'.split(
    ' ',
  );
export function sequence(text) {
  return text.replace(/ ([ivx]+)$/, (suffix, word) => {
    const rank = seasons.indexOf(word);
    return rank < 0 ? suffix : ' ' + String(rank + 1).padStart(2, '0');
  });
}
export function find(
  rows,
  { q = '', list = '', field = 'both', company = '' },
) {
  const text = norm(q),
    tokens = text.split(' '),
    who = exact(company),
    out = [];
  for (const row of rows) {
    if (who) {
      if (row.companies.some((c) => exact(c) === who)) out.push(row);
      continue;
    }
    if (list !== '' && row.file !== Number(list)) continue;
    const target =
      field === 'title'
        ? row.t
        : field === 'company'
          ? row.c
          : row.t + ' ' + row.c;
    if (tokens.every((t) => target.includes(t))) out.push(row);
  }
  if (text && !who)
    out.sort(
      (a, b) =>
        Number(b.t.startsWith(text)) - Number(a.t.startsWith(text)) ||
        a.sortKey.localeCompare(b.sortKey, 'en'),
    );
  return out;
}

// Build one lookup across the two files. A repeated name within a CSV row
// still counts once, while separate source rows always stay separate.
export function byCompany(rows) {
  const groups = new Map();
  for (const row of rows) {
    for (const key of new Set(row.companies.map(exact))) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
  }
  return groups;
}

// Resolve the curated titles against the snapshot. A missing/ambiguous title
// or multiple possible matches must never turn into a question with a guess
// for an answer. The data test requires every configured question to resolve.
export function questions(rows, selections) {
  const chosen = new Map();
  for (const { title, choices } of selections)
    for (const name of [title, ...choices]) chosen.set(exact(name), []);
  for (const row of rows) chosen.get(exact(row.title))?.push(row);

  const rounds = [];
  for (const { id, title, choices } of selections) {
    const titles = [title, ...choices].map(exact);
    if (
      new Set(titles).size !== titles.length ||
      choices.length < 2 ||
      titles.some((key) => chosen.get(key).length !== 1)
    )
      continue;
    const [clue, ...options] = titles.map((key) => chosen.get(key)[0]);
    const matches = options.filter((row) => sharedNames(clue, row).length > 0);
    if (matches.length === 1)
      rounds.push({ id, clue, options, answer: matches[0] });
  }
  return rounds;
}

export function sharedNames(a, b) {
  const keys = new Set(b.companies.map(exact));
  return a.companies.filter((name) => keys.has(exact(name)));
}

// Prefer a different first word when offering a second title, so another
// season doesn't crowd out a discovery. This only chooses a preview.
export function previewTitle(row, matches) {
  const first = row.t.split(' ')[0];
  return (
    matches.find((other) => other.t.split(' ')[0] !== first) ||
    matches.find((other) => other.t !== row.t)
  )?.title;
}

// Keep source rows separate even where the publishers' periods overlap.
export function byFile(matches, sources) {
  return sources
    .map(({ period }, file) => ({
      period,
      file: String(file),
      rows: matches.filter((row) => row.file === file),
    }))
    .filter((group) => group.rows.length);
}

// A CMF export has no certificate identifier. Keep the two name checks
// separate and retain every source row, including overlapping list years.
export function creditMatches(rows, { title = '', applicant = '' }) {
  const name = exact(title);
  const company = exact(applicant);
  const both = [], titles = [], companies = [];
  for (const [file, num, printedTitle, recipients] of rows) {
    const sameTitle = Boolean(name) && exact(printedTitle) === name;
    const sameApplicant = Boolean(company) && recipients.some((s) => exact(s) === company);
    if (!sameTitle && !sameApplicant) continue;
    const match = { file, num, printedTitle, recipients, sameTitle, sameApplicant };
    if (sameTitle && sameApplicant) both.push(match);
    else if (sameTitle) titles.push(match);
    else companies.push(match);
  }
  return [...both, ...titles, ...companies];
}
