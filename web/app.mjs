import {
  $,
  el,
  link,
  action,
  options,
  params,
  route,
  start,
  share,
  count,
} from './ui.mjs';
import { index, find } from './model.mjs';
start((data, cfg) => {
  const rows = index(data.rows),
    p = params(),
    q = $('q'),
    list = $('list'),
    field = $('field');
  const step = cfg.pageSize;
  options(list, [
    ['', 'Both lists'],
    ...data.sources.map((x, i) => [i, x.period]),
  ]);
  q.value = p.get('q') ?? cfg.searches[0];
  if (['title', 'company'].includes(p.get('in'))) field.value = p.get('in');
  if (data.sources[p.get('list')]) list.value = p.get('list');
  let company = p.get('company') || '',
    page = Number.parseInt(p.get('page'), 10) || 1,
    prior = +p.get('from') || 1;
  function result(r) {
    const article = el('article'),
      info = el('div'),
      details = el('details'),
      source = data.sources[r.file];
    details.append(
      el('summary', '', r.title),
      el('small', '', 'Canadian Heritage · Part A certification'),
      link(source.url, 'Open ' + source.period + ' CSV'),
    );
    info.append(
      details,
      el('small', '', source.period + ' · CSV row ' + count(r.num)),
    );
    const names = el('div');
    for (const c of r.companies) {
      if (company && c.toLowerCase() === company.toLowerCase()) {
        names.append(el('b', '', c));
        continue;
      }
      const b = action(c + ' ↗', () => {
        if (!company) prior = page;
        company = c;
        page = 1;
        draw(true);
      });
      b.setAttribute('aria-label', 'See other rows naming ' + c);
      names.append(b);
    }
    const arrow = el('i', '', '→');
    arrow.setAttribute('aria-hidden', 'true');
    article.append(info, arrow, names);
    return article;
  }
  function draw(focus = false) {
    const all = find(rows, {
      q: q.value,
      field: field.value,
      list: list.value,
      company,
    });
    const pages = Math.max(1, Math.ceil(all.length / step));
    page = Math.max(1, Math.min(pages, page));
    $('context').hidden = !company;
    $('company').textContent = 'Both lists · ' + company;
    $('summary').textContent =
      count(all.length) +
      (company
        ? all.length === 1
          ? ' row naming this company'
          : ' rows naming this company'
        : all.length === 1
          ? ' matching entry'
          : ' matching entries');
    $('roll').replaceChildren(
      ...all.slice((page - 1) * step, page * step).map(result),
    );
    if (!all.length)
      $('roll').append(
        el(
          'p',
          'bad',
          'No match. Try fewer words or clear the search to see both lists.',
        ),
      );
    $('pages').hidden = pages === 1;
    $('number').textContent = 'Page ' + count(page) + ' of ' + count(pages);
    $('next').disabled = page >= pages;
    $('prev').disabled = page === 1;
    for (const chip of $('samples').children)
      chip.setAttribute(
        'aria-pressed',
        !company && q.value === chip.textContent,
      );
    route({
      q: q.value,
      in: field.value,
      list: list.value,
      page,
      ...(company ? { company, from: prior } : {}),
    });
    if (focus) {
      $('summary').tabIndex = -1;
      $('summary').focus({ preventScroll: true });
      $('summary').scrollIntoView({ block: 'start' });
    }
  }
  function search() {
    page = 1;
    company = '';
    draw();
  }
  function preset(t) {
    q.value = t;
    field.value = 'both';
    list.value = '';
    search();
  }
  for (const t of cfg.searches) $('samples').append(action(t, () => preset(t)));
  $('back').onclick = () => {
    company = '';
    page = prior;
    draw(true);
  };
  $('reset').onclick = () => {
    preset('');
    q.focus();
  };
  $('next').onclick = () => {
    page++;
    draw(true);
  };
  $('prev').onclick = () => {
    page--;
    draw(true);
  };
  q.oninput = field.onchange = list.onchange = search;
  share($('copy'));
  draw();
});
