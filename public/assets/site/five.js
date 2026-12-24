// The common comparison window is frames 0 to 119. Keep the extra frame
// returned by four of the models for the original first/last stills.
function compareTakes(player) {
  const find = selector => player.querySelector(selector);
  const grid = find('.five-grid');
  const tiles = [...grid.children];
  const modes = find('[data-modes]');
  const pickers = find('.five-pickers');
  const selects = [...pickers.querySelectorAll('select')];
  const controls = find('.five-controls');
  const toggle = find('[data-toggle]');
  const seek = find('input');
  const clock = find('output');
  const status = find('[role=status]');
  const small = matchMedia('(max-width: 900px)');
  const fps = 24;
  const frames = Number(seek.max);
  const seconds = frame => Math.min(frame, frames - 1) / fps;
  let mode = 'all';
  let selected = [];
  let videos = [];
  let playing = false;
  let revision = 0;
  let raf;

  function display(frame) {
    seek.value = frame;
    clock.value = (frame / fps).toFixed(2) + ' s';
    seek.setAttribute('aria-valuetext', clock.value);
    toggle.textContent = playing ? 'Pause' : frame === frames ? 'Replay' : 'Play';
  }

  function pause() {
    playing = false;
    revision++;
    cancelAnimationFrame(raf);
    videos.forEach(video => video.pause());
    display(+seek.value);
  }

  function jump(frame) {
    pause();
    display(frame);
    for (const video of videos) {
      if (video.readyState || frame > 0) video.currentTime = seconds(frame);
      if (!video.readyState && frame > 0) video.preload = 'auto';
    }
  }

  function arrange() {
    pause();
    const paired = small.matches || mode === 'pair';
    modes.hidden = false;
    for (const button of modes.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    pickers.hidden = !paired;
    grid.classList.toggle('paired', paired);
    selected = selects.map(s => s.value);
    const order = paired ? selected : tiles.map(tile => tile.dataset.take);
    tiles.forEach(tile => { tile.hidden = !order.includes(tile.dataset.take); });
    videos = order.map(id => {
      const tile = tiles.find(item => item.dataset.take === id);
      grid.append(tile);
      return tile.querySelector('video');
    });
    status.textContent = '';
    jump(+seek.value);
  }

  function advance() {
    if (!playing) return;
    const leader = videos[0];
    const time = leader.currentTime;
    if (leader.ended || time >= frames / fps) {
      jump(frames);
      return;
    }
    display(Math.floor(time * fps));
    for (const v of videos.slice(1)) {
      if (!v.seeking && !v.ended && Math.abs(v.currentTime - time) > 2 / fps) v.currentTime = time;
    }
    raf = requestAnimationFrame(advance);
  }

  toggle.onclick = async () => {
    if (playing) return jump(+seek.value);
    if (+seek.value === frames) jump(0);
    status.textContent = '';
    const token = ++revision;
    playing = true;
    display(+seek.value);
    try {
      await Promise.all(videos.map(v => v.play()));
      if (revision === token) advance();
    } catch {
      if (revision !== token) return;
      pause();
      status.textContent = 'The clips could not play together. Try the combined film below.';
    }
  };
  find('[data-reset]').onclick = () => jump(0);
  seek.oninput = () => jump(+seek.value);
  for (const button of modes.querySelectorAll('button')) {
    button.onclick = () => { mode = button.dataset.mode; arrange(); };
  }
  selects.forEach((s,i) => {
    s.onchange = () => {
      const other = selects[1-i];
      if (s.value === other.value) other.value = selected[i];
      arrange();
    };
  });
  small.addEventListener('change', arrange);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('play', e => {
    if (playing && !player.contains(e.target)) pause();
  }, true);
  for (const video of player.querySelectorAll('video')) {
    video.muted = true;
    video.controls = false;
    video.addEventListener('loadedmetadata', () => {
      if (!playing && videos.includes(video)) video.currentTime = seconds(+seek.value);
    });
  }
  controls.hidden = false;
  arrange();
}

// Let readers explore another weighting while retaining the published marks.
function scorecard(panel) {
  const input = panel.querySelector('input');
  const rows = [...document.querySelectorAll('.five-table tbody tr')];
  const weight = panel.querySelector('output');
  const status = panel.querySelector('[role=status]');
  function rank() {
    const ratio = Number(input.value) / 100;
    weight.value = input.value + '%';
    const results = rows.map(row => ({
      row, score: (1-ratio) * Number(row.dataset.visual) + ratio * Number(row.dataset.price),
    })).sort((a,b) => b.score - a.score);
    for (const {row, score} of results) {
      row.lastElementChild.textContent = (Math.round(score*10) / 10).toFixed(1);
      row.parentElement.append(row);
    }
    const best = results[0].row.querySelector('th').textContent;
    status.textContent = `With picture quality weighted at ${100 - Number(input.value)}%, ${best} comes first.`;
  }
  input.oninput = rank;
  panel.querySelector('button').onclick = () => { input.value = input.defaultValue; rank(); };
  panel.hidden = false;
  rank();
}

compareTakes(document.querySelector('[data-sync-player]'));
scorecard(document.querySelector('.five-weight'));
