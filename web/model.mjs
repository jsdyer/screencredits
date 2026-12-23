export const exact = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
export const norm = (s) =>
  exact(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export const index = (rows) =>
  rows.map(([file, num, title, companies]) => ({
    file,
    num,
    title,
    companies,
    t: norm(title),
    c: norm(companies.join(' ')),
  }));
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
        sequence(a.t).localeCompare(sequence(b.t), 'en'),
    );
  return out;
}
