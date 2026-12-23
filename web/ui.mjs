export const $ = (id) => document.getElementById(id);
export const count = (n) => n.toLocaleString('en-CA');
export const cash = (n) =>
  n == null ? 'Not reported' : (n < 0 ? '−' : '') + '$' + count(Math.abs(n));
export function el(tag, cls = '', label) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (label != null) e.textContent = label;
  return e;
}
export function link(url, label) {
  const a = el('a', '', label + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
export function action(text, handler, cls = '') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = handler;
  return b;
}
export function options(select, items) {
  select.replaceChildren(
    ...items.map(([value, label]) => new Option(label, value)),
  );
}
export const params = () => new URLSearchParams(location.hash.slice(1));
export function route(obj) {
  history.replaceState(
    null,
    '',
    location.pathname + '#' + new URLSearchParams(obj),
  );
}
export function share(button) {
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = 'Link copied';
    } catch {
      window.prompt('Copy this link', location.href);
    }
    setTimeout(() => (button.textContent = button.dataset.text), 1800);
  };
  button.dataset.text = button.textContent;
}
export function showMethod() {
  $('method').open = true;
  $('method').scrollIntoView();
  $('method').querySelector('summary').focus({ preventScroll: true });
}
$('how').onclick = (ev) => {
  ev.preventDefault();
  showMethod();
};

export async function getFile(name) {
  const r = await fetch('./' + name, { referrerPolicy: 'no-referrer' });
  if (!r.ok) throw Error('Could not load ' + name);
  return r.json();
}
export async function start(render) {
  try {
    const [data, presets] = await Promise.all(
      ['records.json', 'presets.json'].map(getFile),
    );
    $('date').textContent = data.edition;
    const show = location.hash === '#method';
    render(data, presets);
    $('app').hidden = false;
    $('loading').hidden = true;
    if (show) showMethod();
  } catch (error) {
    console.error(error);
    $('loading').textContent =
      'These saved records could not load. Reload to try again or open Sources & method.';
  }
}
