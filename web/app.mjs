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
import {
  index,
  exact,
  find,
  byCompany,
  byFile,
  questions,
  previewTitle,
} from './model.mjs';
import { createQuiz } from './quiz.mjs';

start((data, cfg) => {
  const rows = index(data.rows);
  const companies = byCompany(rows);
  const rounds = questions(rows, cfg.quiz || []);
  const q = $('q'),
    list = $('list'),
    field = $('field');
  const step = cfg.pageSize;
  options(list, [
    ['', 'Both lists'],
    ...data.sources.map((x, i) => [i, x.period]),
  ]);
  let company, page, prior, fromQuiz, period;
  const quiz = createQuiz(rounds, { sourceLink, companyLink, browse });
  $('play').hidden = !rounds.length;

  function mode(playing) {
    $('quiz').hidden = !playing;
    $('lookup').hidden = playing;
    $('browse').setAttribute('aria-pressed', !playing);
    $('play').setAttribute('aria-pressed', playing);
  }

  function filters(open) {
    $('filters').classList.toggle('expanded', open);
    $('toggle').setAttribute('aria-expanded', open);
    const active = field.value !== 'both' || list.value !== '';
    $('toggle').textContent =
      'Filters' + (active ? ' on' : '') + (open ? ' −' : ' +');
  }

  function restore(focus = false) {
    fromQuiz = false;
    const p = params();
    q.value = p.get('q') ?? cfg.searches[0] ?? '';
    field.value = ['title', 'company'].includes(p.get('in'))
      ? p.get('in')
      : 'both';
    list.value = data.sources.some((_, i) => String(i) === p.get('list'))
      ? p.get('list')
      : '';
    filters(field.value !== 'both' || list.value !== '');
    period = p.get('period') || '';
    company = p.get('company')?.trim() || '';
    page = Number.parseInt(p.get('page'), 10) || 1;
    prior = Number.parseInt(p.get('from'), 10) || 1;
    const round = p.get('round');
    const playing = rounds.some((r) => r.id === round);
    mode(playing);
    if (playing) {
      quiz.reset(round);
      quiz.render(focus);
    } else draw(focus);
  }

  function sourceLink(r) {
    const source = data.sources[r.file];
    return link(source.url, source.period + ' CSV · row ' + count(r.num));
  }

  function companyLink(c, prefix = '') {
    const n = companies.get(exact(c)).length;
    const button = action(
      '',
      () => {
        if (!$('quiz').hidden) fromQuiz = true;
        if (!company) prior = page;
        company = c;
        period = '';
        page = 1;
        mode(false);
        draw(true);
      },
      'company-link',
    );
    const badge = el(
      'span',
      'badge',
      count(n) + (n === 1 ? ' row' : ' rows') + ' →',
    );
    button.append(el('span', '', prefix + c), badge);
    return button;
  }

  function result(r, previewed) {
    const article = el('article'),
      info = el('div'),
      details = el('details');
    details.append(
      el('summary', '', r.title),
      el('small', '', 'Canadian Heritage · Part A certification'),
      sourceLink(r),
    );
    info.append(
      details,
      el(
        'small',
        '',
        data.sources[r.file].period + ' · CSV row ' + count(r.num),
      ),
    );
    const names = el('div');
    for (const c of r.companies) {
      if (company && exact(c) === exact(company)) {
        names.append(el('b', '', c));
        continue;
      }
      names.append(companyLink(c));
      // A whole page of seasons can share a name. Offer the preview once.
      const key = exact(c);
      if (!previewed.has(key)) {
        const other = previewTitle(r, companies.get(key));
        if (other) names.append(el('small', 'also', 'Also listed on ' + other));
        previewed.add(key);
      }
    }
    const arrow = el('i', '', '→');
    arrow.setAttribute('aria-hidden', 'true');
    article.append(info, arrow, names);
    return article;
  }

  function companyRows(matches) {
    const groups = byFile(matches, data.sources);
    const selected = groups.find((group) => group.file === period);
    if (groups.length < 2 || !selected) period = '';
    $('breakdown').hidden = groups.length < 2;
    if (groups.length < 2) return matches;

    const buttons = [
      { period: 'Both lists', file: '', rows: matches },
      ...groups,
    ];
    $('periods').replaceChildren(
      ...buttons.map((group, i) => {
        const button = action('', () => {
          period = group.file;
          page = 1;
          draw();
          $('periods').children[i].focus({ preventScroll: true });
        });
        const bar = el('span', 'bar');
        bar.style.setProperty(
          '--share',
          (100 * group.rows.length) / matches.length + '%',
        );
        button.append(
          el('span', '', group.period),
          el('b', '', count(group.rows.length)),
          bar,
        );
        button.setAttribute('aria-pressed', group.file === period);
        return button;
      }),
    );
    return selected ? selected.rows : matches;
  }

  function draw(focus = false) {
    $('breakdown').hidden = true;
    const all = company
      ? companyRows(companies.get(exact(company)) || [])
      : find(rows, { q: q.value, field: field.value, list: list.value });
    const pages = Math.max(1, Math.ceil(all.length / step));
    page = Math.max(1, Math.min(pages, page));
    if (!company) fromQuiz = false;
    $('back').textContent = fromQuiz ? '← Back to quiz' : '← Back to results';
    $('controls').hidden = !!company;
    $('context').hidden = !company;
    const scope =
      period && company ? data.sources[period].period : 'Both lists';
    $('company').textContent = scope + ' · ' + company;
    $('summary').textContent =
      count(all.length) +
      (company
        ? all.length === 1
          ? ' row naming this company'
          : ' rows naming this company'
        : all.length === 1
          ? ' matching entry'
          : ' matching entries');
    $('limits').textContent = company
      ? period
        ? 'Exact name in the selected file. Open a title for its source.'
        : all.length === 1
          ? 'This name appears only once. Other seasons can list different companies.'
          : 'Exact company name across both lists. Open a title for its source.'
      : 'Open a title for its CSV. Row counts cover both lists.';
    const previewed = new Set();
    $('roll').replaceChildren(
      ...all
        .slice((page - 1) * step, page * step)
        .map((row) => result(row, previewed)),
    );
    if (!all.length)
      $('roll').append(
        el(
          'p',
          'bad',
          company
            ? 'No record lists that exact name. Go back to search by a few words instead.'
            : 'No match. Try fewer words or clear the search to see both lists.',
        ),
      );
    $('pages').hidden = pages === 1;
    $('number').textContent = 'Page ' + count(page) + ' of ' + count(pages);
    $('next').disabled = page >= pages;
    $('prev').disabled = page === 1;
    for (const chip of $('samples').querySelectorAll('.sample'))
      chip.setAttribute(
        'aria-pressed',
        !company && q.value === chip.textContent,
      );
    route({
      ...(fromQuiz ? {} : { q: q.value, in: field.value, list: list.value }),
      page,
      ...(company ? { company } : {}),
      ...(company && !fromQuiz ? { from: prior } : {}),
      ...(company && period ? { period } : {}),
    });
    if (focus) {
      (company ? $('company') : $('summary')).focus({ preventScroll: true });
      (company ? $('context') : $('summary')).scrollIntoView({
        block: 'start',
      });
    }
  }

  function search() {
    filters($('filters').classList.contains('expanded'));
    page = 1;
    company = '';
    draw();
  }

  function browse() {
    mode(false);
    if (company) page = prior;
    company = '';
    draw();
    q.focus({ preventScroll: true });
    q.select();
    $('app').scrollIntoView({ block: 'start' });
  }

  function preset(t, focus) {
    q.value = t;
    field.value = 'both';
    list.value = '';
    filters(false);
    page = 1;
    company = '';
    draw(focus);
  }

  for (const t of cfg.searches)
    $('samples').append(action(t, () => preset(t, true), 'sample'));
  if (cfg.searches.length > 2) {
    const more = action(
      'More +',
      () => {
        const expanded = $('samples').classList.toggle('expanded');
        more.setAttribute('aria-expanded', expanded);
        more.textContent = expanded ? 'Less −' : 'More +';
        if (expanded) {
          const firstExtra = matchMedia('(max-width: 370px)').matches ? 1 : 2;
          $('samples').children[firstExtra].focus();
        }
      },
      'more',
    );
    more.setAttribute('aria-expanded', 'false');
    $('samples').append(more);
  }
  $('toggle').onclick = () =>
    filters(!$('filters').classList.contains('expanded'));
  $('browse').onclick = browse;
  $('play').onclick = () => {
    mode(true);
    quiz.render();
  };
  $('back').onclick = () => {
    if (fromQuiz) {
      $('play').click();
      return;
    }
    company = '';
    page = prior;
    draw(true);
  };
  $('reset').onclick = () => {
    preset('', false);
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
  $('search').onsubmit = (event) => {
    event.preventDefault();
    draw(true);
  };
  q.oninput = field.onchange = list.onchange = search;
  document.querySelector('.skip').onclick = (ev) => {
    ev.preventDefault();
    $('main').focus({ preventScroll: true });
    $('main').scrollIntoView();
  };
  share($('copy'));
  restore();
  window.addEventListener('hashchange', () => {
    if (!location.hash || location.hash.includes('=')) restore(true);
  });
});
