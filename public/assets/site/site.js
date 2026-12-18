/*
  Learning in the Open: the two enhancements the kit does not carry. Both pages work fully without
  this file: the comparisons stand side by side and every lesson shows.

  1. Comparison sliders ([data-cmp]): stack the two images, clip the after image at the range's value
     (drag anywhere on the frame or use the arrow keys), size the frame from data-ratio.
  2. The lessons filter ([data-filter]): by kind, project and tool, with the count read out, and the
     choice kept in the address (?kind=failed&project=..&tool=..) so a filtered view can be shared.

  Styles are set through the CSSOM (element.style), which the Content-Security-Policy allows.
*/

function sliders() {
  document.querySelectorAll('[data-cmp]').forEach((fig) => {
    const range = fig.querySelector('.cmp__range');
    const hint = fig.querySelector('.cmp__hint');
    const stage = fig.querySelector('.cmp__stage');
    if (!range || !stage) return;
    const [w, h] = String(fig.dataset.ratio || '').split('x').map(Number);
    if (w > 0 && h > 0) stage.style.setProperty('--ratio', `${w} / ${h}`);
    const set = () => {
      const v = Number(range.value);
      stage.style.setProperty('--cut', `${v}%`);
      range.setAttribute('aria-valuetext', v <= 2 ? 'All of the after image' : v >= 98 ? 'All of the before image' : `${v}% before, ${100 - v}% after`);
    };
    range.hidden = false;
    if (hint) hint.hidden = false;
    range.addEventListener('input', set);
    set();
    fig.classList.add('is-live');
  });
}

function lessonsFilter() {
  const form = document.querySelector('[data-filter]');
  if (!form) return;
  const list = document.querySelector('[data-filter-list]');
  const status = form.querySelector('[data-filter-status]');
  const groups = [...list.querySelectorAll('[data-group]')];
  const items = [...list.querySelectorAll('.lesson')];
  const kinds = [...form.querySelectorAll('input[name="kind"]')];
  const project = form.querySelector('select[name="project"]');
  const tool = form.querySelector('select[name="tool"]');
  const query = form.querySelector('input[name="q"]');
  const normal = s => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const texts = items.map(li => normal(li.textContent));
  const reset = form.querySelector('[data-filter-reset]');

  const read = () => ({
    kinds: kinds.filter((k) => k.checked).map((k) => k.value),
    project: project.value,
    tool: tool.value,
  });

  const apply = (push) => {
    const f = read();
    const terms = normal(query.value.trim()).split(/\s+/);
    let shown = 0;
    items.forEach((li, i) => {
      const ok = f.kinds.includes(li.dataset.kind)
        && terms.every(t => texts[i].includes(t))
        && (!f.project || li.dataset.project === f.project)
        && (!f.tool || (li.dataset.tools || '').split(' ').includes(f.tool));
      li.hidden = !ok;
      if (ok) shown += 1;
    });
    groups.forEach((g) => {
      const n = g.querySelectorAll('.lesson:not([hidden])').length;
      g.hidden = n === 0;
      const c = g.querySelector('[data-group-count]');
      if (c) c.textContent = `${n}`;
    });
    status.textContent = shown === items.length
      ? `Showing all ${items.length} lessons.`
      : shown === 0 ? 'No lessons match. Clear the filter to see them all.' : `Showing ${shown} of ${items.length} lessons.`;
    if (push) {
      const q = new URLSearchParams();
      if (f.kinds.length !== kinds.length) q.set('kind', f.kinds.join(','));
      if (query.value.trim()) q.set('q', query.value.trim());
      if (f.project) q.set('project', f.project);
      if (f.tool) q.set('tool', f.tool);
      const url = `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`;
      history.replaceState(null, '', url);
    }
  };

  // start from the address
  const q = new URLSearchParams(location.search);
  query.value = q.get('q') || '';
  query.addEventListener('input', () => apply(true));
  if (q.has('kind')) { const want = q.get('kind').split(','); kinds.forEach((k) => { k.checked = want.includes(k.value); }); }
  if (q.has('project') && [...project.options].some((o) => o.value === q.get('project'))) project.value = q.get('project');
  if (q.has('tool') && [...tool.options].some((o) => o.value === q.get('tool'))) tool.value = q.get('tool');

  form.addEventListener('change', () => apply(true));
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(true); });
  reset.addEventListener('click', () => {
    kinds.forEach((k) => { k.checked = true; });
    query.value = '';
    project.value = '';
    tool.value = '';
    apply(true);
  });
  form.hidden = false;
  apply(false);
}

function init() {
  try { sliders(); } catch (e) { console.warn('site.js: sliders', e); }
  try { lessonsFilter(); } catch (e) { console.warn('site.js: lessons filter', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
