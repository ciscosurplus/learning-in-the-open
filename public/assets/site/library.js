// Save only addresses on this device. Labels always come from the current
// build's index so a public build cannot surface a private bookmark.
const select = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const key = 'lito-saved-' + document.documentElement.dataset.build;
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch {}
function paint() {
  for (const button of all('[data-save]')) {
    const active = saved.has(button.dataset.save);
    button.hidden = false;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', (active ? 'Unsave ' : 'Save ') + button.dataset.title);
    const label = button.querySelector('span');
    if (label) label.textContent = active ? 'Saved' : 'Save';
  }
  select('[data-open="saved"]').classList.toggle('marked', saved.size > 0);
}
function toggle(href) {
  if (saved.has(href)) saved.delete(href);
  else saved.add(href);
  try { localStorage.setItem(key, JSON.stringify([...saved])); } catch {}
  paint();
}
paint();
all('[data-save]').forEach(b => b.onclick = () => toggle(b.dataset.save));

const finder = select('#finder');
const query = finder.querySelector('input');
const list = finder.querySelector('ul');
const status = finder.querySelector('p');
let index;
const normal = text => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
function results() {
  if (!index) return;
  const terms = normal(query.value).split(/\s+/).filter(Boolean);
  const bookmarks = query.hidden;
  const hits = bookmarks ? [...saved].reverse().map(href => index.find(i => i.href === href)).filter(Boolean)
    : index.filter(i => terms.length ? terms.every(t => i.text.includes(t)) : i.group === 'Project')
      .sort((a,b) => b.name.includes(terms[0]) - a.name.includes(terms[0]));
  status.textContent = bookmarks
    ? hits.length ? 'Saved in this browser' : 'Use the bookmark on a project or lesson to save it here.'
    : !terms.length ? 'Browse projects' : hits.length ? hits.length + (hits.length === 1 ? ' result' : ' results') : 'No matches. Try a project or tool name.';
  list.replaceChildren();
  for (const row of hits) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = row.href;
    const group = document.createElement('small');
    group.textContent = row.group;
    link.append(group, row.title);
    link.onclick = () => finder.close();
    li.append(link);
    if (bookmarks) {
      const remove = document.createElement('button');
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + row.title);
      remove.onclick = () => { toggle(row.href); results(); };
      li.append(remove);
    }
    list.append(li);
  }
}
async function openLibrary(mode) {
  query.value = '';
  query.hidden = mode === 'saved';
  select('#finder-title').textContent = query.hidden ? 'Saved' : 'Search the library';
  list.replaceChildren();
  status.textContent = 'Loading…';
  finder.showModal();
  if (!query.hidden) query.focus();
  try {
    if (!index) {
      const rows = await (await fetch('/library.json')).json();
      index = rows.map(row => ({ ...row, name: normal(row.title), text: normal([row.title,row.group,row.keywords].join(' ')) }));
    }
    results();
  } catch { status.textContent = 'Could not load the library. Close and reopen to try again.'; }
}
select('.library-actions').hidden = false;
all('[data-open]').forEach(button => button.onclick = () => openLibrary(button.dataset.open));
query.oninput = results;
query.onkeydown = event => {
  if (event.key === 'Enter') list.querySelector('a')?.click();
  if (event.key === 'ArrowDown') list.querySelector('a')?.focus();
};
document.addEventListener('keydown', e => {
  if (select('dialog[open]') || e.target.matches('input, textarea, select, [contenteditable]')) return;
  if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) {
    e.preventDefault();
    openLibrary('search');
  }
});
for (const dialog of all('dialog')) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    const rect = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) dialog.close();
  });
}
const cinema = select('#cinema');
const video = cinema.querySelector('video');
all('a[data-play], a.thumb--video').forEach(a => a.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  video.src = a.href;
  video.replaceChildren();
  if (a.dataset.captions) {
    const track = document.createElement("track");
    Object.assign(track, { src: a.dataset.captions, kind: "captions", srclang: "en", label: "English" });
    video.append(track);
  }
  video.setAttribute('aria-label', a.getAttribute('aria-label') || a.textContent.trim());
  cinema.showModal();
  video.play().catch(() => {});
}));
cinema.onclose = () => { video.pause(); video.removeAttribute('src'); video.load(); };
all('video').forEach(v => v.addEventListener('play', () => {
  const group = v.closest('[data-sync-player]');
  all('video').forEach(other => {
    if (v !== other && !group?.contains(other)) other.pause();
  });
}));

if (select('.library')) {
  select('[data-topics]').hidden = select('.views').hidden = false;
  const categories = all('[data-category]');
  const views = all('[data-view]');
  function showProjects() {
    const params = new URLSearchParams(location.search);
    const subject = categories.find(b => b.dataset.category === params.get('topic')) ?? categories[0];
    const view = params.get('view') === 'list' ? 'list' : 'grid';
    categories.forEach(b => b.setAttribute('aria-pressed', String(b === subject)));
    views.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    select('.library').classList.toggle('as-list', view === 'list');
    all('[data-topic]').forEach(item => item.hidden = subject !== categories[0] && item.dataset.topic !== subject.dataset.category);
    select('[data-project-status]').textContent = all('[data-topic]:not([hidden])').length + ' projects shown';
  }
  [...categories, ...views].forEach(b => b.onclick = () => {
    const url = new URL(location.href);
    const name = b.dataset.view ? 'view' : 'topic';
    const value = b.dataset.view || b.dataset.category;
    if (value === 'All' || value === 'grid') url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    history.replaceState(null, '', url);
    showProjects();
  });
  showProjects();
}

all('[data-copy]').forEach(button => {
  button.hidden = false;
  button.onclick = async () => {
    const pre = button.parentElement.querySelector('pre');
    const copy = pre.cloneNode(true);
    copy.querySelectorAll('.elide').forEach(gap => gap.replaceWith('[...]'));
    try {
      await navigator.clipboard.writeText(copy.textContent.trim());
      button.textContent = 'Copied';
    } catch {
      window.getSelection().selectAllChildren(pre);
      button.textContent = 'Text selected';
    }
    setTimeout(() => { button.textContent = 'Copy prompt'; }, 2200);
  };
});

const comparisonFilter = select('#compare-project');
if (comparisonFilter) {
  const bar = comparisonFilter.parentElement;
  const items = all('[data-compare-project]');
  const url = new URL(location.href);
  const project = url.searchParams.get('project');
  if ([...comparisonFilter.options].some(o => o.value === project)) comparisonFilter.value = project;
  function filterComparisons() {
    const value = comparisonFilter.value;
    items.forEach(item => item.hidden = value !== '' && item.dataset.compareProject !== value);
    const n = items.filter(item => !item.hidden).length;
    bar.querySelector('[role=status]').textContent = n + (n === 1 ? ' comparison' : ' comparisons');
  }
  bar.hidden = false;
  filterComparisons();
  comparisonFilter.onchange = () => {
    filterComparisons();
    url.hash = '';
    if (comparisonFilter.value) url.searchParams.set('project', comparisonFilter.value);
    else url.searchParams.delete('project');
    history.replaceState(null, '', url);
  };
}

const task = select('#tool-search');
if (task) {
  const tools = all('.toolrow').map(row => ({
    row,
    text: normal([row.querySelector('h4').textContent, row.querySelector('.toolrow__what').textContent].join(' ')),
  }));
  const jump = select('.tool-head .jump');
  const status = select('.tool-search [role=status]');
  function filterTools() {
    const q = task.value.trim();
    const words = normal(q).split(/\s+/);
    for (const {row, text} of tools) row.hidden = !words.every(word => text.includes(word));
    for (const group of all('#all .group-block')) {
      group.hidden = !group.querySelector('.toolrow:not([hidden])');
      const link = jump?.querySelector(`a[href="#${group.id}"]`);
      if (link) link.parentElement.hidden = group.hidden;
    }
    const hits = tools.filter(t => !t.row.hidden).length;
    status.textContent = !q ? '' : hits ? hits + (hits === 1 ? ' tool found' : ' tools found') : 'No tools match. Try a shorter description.';
    if (jump) jump.hidden = !hits;
  }
  task.parentElement.hidden = false;
  task.value = new URLSearchParams(location.search).get('q') || '';
  task.addEventListener('input', () => {
    const url = new URL(location.href);
    if (task.value.trim()) url.searchParams.set('q', task.value.trim());
    else url.searchParams.delete('q');
    url.hash = '';
    history.replaceState(null, '', url);
    filterTools();
  });
  filterTools();
}

const promptFilters = select('.prompt-filters');
if (promptFilters) {
  const params = new URLSearchParams(location.search);
  const fields = ['q', 'project', 'tool'].map(name => promptFilters.elements.namedItem(name));
  const entries = all('.prompt-index > li').map(item => ({
    item, text: normal(item.textContent), tools: item.dataset.tools.split(' '),
  }));
  for (const field of fields) field.value = params.get(field.name) || '';
  function showPrompts() {
    const [search, project, tool] = fields.map(f => f.value.trim());
    const words = normal(search).split(/\s+/);
    let count = 0;
    for (const {item, text, tools} of entries) {
      item.hidden = Boolean((project && item.dataset.project !== project) ||
        (tool && !tools.includes(tool)) || !words.every(word => text.includes(word)));
      if (!item.hidden) count++;
    }
    promptFilters.querySelector('[role=status]').textContent = count
      ? `Showing ${count} of ${entries.length} prompts`
      : 'No matching prompts. Try fewer words or clear the filters.';
    const url = new URL(location.href);
    for (const field of fields) {
      if (field.value.trim()) url.searchParams.set(field.name, field.value.trim());
      else url.searchParams.delete(field.name);
    }
    history.replaceState(null, '', url);
  }
  promptFilters.addEventListener('input', showPrompts);
  promptFilters.addEventListener('submit', e => e.preventDefault());
  promptFilters.addEventListener('reset', () => queueMicrotask(showPrompts));
  promptFilters.hidden = false;
  showPrompts();
}

const studyPicker = select('.study-picker');
if (studyPicker) {
  const buttons = [...studyPicker.querySelectorAll('[data-study]')];
  function chooseStudy(active) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button === active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = button !== active;
    }
  }
  const restoreStudy = () => {
    const active = buttons.find(b => '#' + b.getAttribute('aria-controls') === location.hash);
    chooseStudy(active || buttons[0]);
  };
  for (const button of buttons) button.onclick = () => {
    chooseStudy(button);
    history.replaceState(null, '', '#' + button.getAttribute('aria-controls'));
  };
  restoreStudy();
  studyPicker.hidden = false;
  window.addEventListener('hashchange', restoreStudy);
}
