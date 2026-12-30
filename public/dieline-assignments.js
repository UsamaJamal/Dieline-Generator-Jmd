// Work tracking is separate from the measured material results and team approvals.
window.createAssignmentBoard = function (request, bindComment, drawComment) {
  'use strict';
  const el = id => document.getElementById(id);
  const nav = el('task-nav'), work = el('work-list'), checks = el('comparison-checks');
  const tbody = el('task-rows'), message = el('task-message');
  const search = el('task-search'), owner = el('task-owner'), group = el('task-group');
  const owners = ['Sarim','Hassan','Faruk','Abdullah','Asad','Usama',''];
  const statuses = ['Pending','In progress','Done'];
  const rows = new Map([...checks.querySelectorAll('[data-review-slug]')].map(r => [r.dataset.reviewSlug, r.closest('tr')]));
  const pageSize = 50;
  let tasks = [], changes = {}, online = false, saving = false, page = 0, mode = 'All';
  let lastError = '', lastView = '';
  const node = (tag, text) => {
    const n = document.createElement(tag);
    n.textContent = text;
    return n;
  };
  const value = (t, field) => changes[t.slug]?.[field] ?? t[field];
  const notify = (text, error = false) => {
    message.textContent = text;
    message.classList.toggle('error', error);
  };
  const countButtons = ['All', ...statuses, 'Unassigned'].map(label => {
    const button = node('button', label);
    button.type = 'button';
    button.dataset.mode = label;
    button.append(node('span', ''));
    button.onclick = () => {
      mode = label;
      if (label === 'Unassigned') owner.value = 'all';
      history.replaceState(null, '', label === 'Pending' ? '#work-pending' : '#work');
      page = 0;
      render();
    };
    el('task-counts').append(button);
    return button;
  });
  for (const name of owners) owner.add(new Option(name || 'Unassigned', name));

  function select(t, field) {
    const control = document.createElement('select');
    const choices = field === 'status' ? statuses : owners;
    for (const v of choices) control.add(new Option(v || 'Unassigned', v));
    control.dataset.field = field;
    control.setAttribute('aria-label', (field === 'status' ? 'Work status' : 'Assigned to') + ' · ' + t.name + ' · ' + t.model);
    control.value = value(t, field);
    control.dataset.value = control.value;
    control.disabled = !online || saving;
    control.onchange = async () => {
      const previous = value(t, field), next = control.value;
      if (previous === next) return;
      saving = true;
      notify('Saving…');
      for (const c of document.querySelectorAll('select[data-field]')) c.disabled = true;
      const ok = await request({ op: 'task', slug: t.slug, field, value: next, previous });
      saving = false;
      if (ok) {
        notify('Saved · #' + t.number + ' · ' + (next || 'Unassigned'));
      } else {
        const reason = lastError || 'Sheet busy. Please retry.';
        await request();
        notify('Not saved. ' + reason, true);
      }
      render();
    };
    return control;
  }

  function view() {
    const hash = location.hash;
    const isWork = ['', '#work', '#work-pending'].includes(hash);
    if (isWork) {
      mode = hash === '#work-pending' ? 'Pending' : 'All';
      page = 0;
      if (mode === 'Pending') {
        group.value = owner.value = 'all';
        search.value = '';
      }
    }
    work.hidden = !isWork;
    checks.hidden = isWork;
    el('checks-tab').setAttribute('aria-current', String(!isWork));
    render();
    if (hash === '#remaining-boxes') el('remaining-boxes').scrollIntoView();
  }

  function showCheck(t) {
    location.hash = 'verified';
    view();
    el('review-filter').value = 'verified';
    el('review-filter').dispatchEvent(new Event('change'));
    checks.querySelector('.task-highlight')?.classList.remove('task-highlight');
    t.row.classList.add('task-highlight');
    t.row.scrollIntoView({block:'start'});
  }

  function render() {
    if (!tasks.length) return;
    const query = search.value.trim().toLowerCase();
    const selected = tasks.filter(t =>
      (owner.value === 'all' || owner.value === value(t, 'owner')) &&
      (group.value === 'all' || group.value === t.group) &&
      (!query || (query.startsWith('#') ? String(t.number) === query.slice(1) : t.search.includes(query))));
    const matches = (t, m) => m === 'All' || (m === 'Unassigned' ? !value(t,'owner') : value(t,'status') === m);
    const filtered = selected.filter(t => matches(t, mode));
    el('work-tab').querySelector('span').textContent = tasks.length;
    el('pending-tab').querySelector('span').textContent = tasks.filter(t => matches(t, 'Pending')).length;
    el('checks-tab').querySelector('span').textContent = rows.size;
    el('work-tab').setAttribute('aria-current', String(!work.hidden && mode !== 'Pending'));
    el('pending-tab').setAttribute('aria-current', String(!work.hidden && mode === 'Pending'));
    for (const button of countButtons) {
      const m = button.dataset.mode;
      button.querySelector('span').textContent = selected.filter(t => matches(t,m)).length;
      button.setAttribute('aria-pressed', String(mode === m));
    }
    for (const opt of [...owner.options].slice(1)) {
      const count = tasks.filter(t => value(t,'owner') === opt.value && matches(t,mode) && (group.value === 'all' || group.value === t.group)).length;
      opt.textContent = (opt.value || 'Unassigned') + ' (' + count + ')';
    }
    for (const t of tasks) {
      if (!t.row) continue;
      for (const control of t.panel.querySelectorAll('select')) {
        control.value = value(t,control.dataset.field);
        control.dataset.value = control.value;
        control.disabled = !online || saving;
      }
    }
    page = Math.max(0, Math.min(page, Math.ceil(filtered.length / pageSize) - 1));
    const start = page * pageSize;
    el('task-range').textContent = filtered.length ? (start+1) + '–' + Math.min(start+pageSize, filtered.length) + ' of ' + filtered.length : '0 boxes';
    el('task-prev').disabled = !page;
    el('task-next').disabled = start + pageSize >= filtered.length;
    el('task-empty').hidden = !!filtered.length;
    tbody.replaceChildren();
    for (const t of filtered.slice(start, start + pageSize)) {
      const row = tbody.insertRow();
      row.dataset.task = t.slug;
      row.insertCell().textContent = t.number;
      const name = row.insertCell();
      name.append(node('strong', t.name), node('small', 'Model ' + t.model));
      row.insertCell().textContent = t.group + ' ' + t.position;
      row.insertCell().append(select(t, 'owner'));
      row.insertCell().append(select(t, 'status'));
      const ref = row.insertCell();
      if (t.row) {
        const link = node('button','Checks ↗');
        link.type = 'button';
        link.onclick = () => showCheck(t);
        ref.append(link);
      } else {
        const link = node('a','Gift catalogue ↗');
        link.href = 'https://www.pacdora.com/dielines/gift-box-dielines';
        link.target = 'dieline-pacdora';
        ref.append(link, node('small', t.sources.map(([n,p]) => 'Word #' + n + ' · Page.Box ' + p).join(' / ')));
      }
      // Keep unsent text and open threads when a filter or status changes.
      if (!t.thread) {
        t.thread = el('task-comments').content.firstElementChild.cloneNode(true);
        t.thread.dataset.commentSlug = t.slug;
        t.thread.querySelector('textarea').setAttribute('aria-label', 'New comment · ' + t.name + ' · ' + t.model);
        bindComment(t.thread);
      }
      drawComment(t.thread);
      row.insertCell().append(t.thread);
    }
  }

  function reset() {
    search.value = '';
    owner.value = group.value = 'all';
    location.hash = 'work';
    view();
  }
  el('task-reset').onclick = reset;
  el('work-tab').onclick = e => {e.preventDefault(); reset();};
  el('pending-tab').onclick = e => {e.preventDefault(); location.hash = 'work-pending'; view();};
  el('task-prev').onclick = () => {page--; render();};
  el('task-next').onclick = () => {page++; render();};
  for (const filter of [owner, group, search]) filter.oninput = () => {
    if (filter === owner && mode === 'Unassigned') mode = 'All';
    page = 0;
    render();
  };

  fetch('/dieline-assignments.json', {cache:'no-store'}).then(res => {
    if (!res.ok) throw Error();
    return res.json();
  }).then(data => {
    tasks = Object.entries(data).map(([slug, info], index) => {
      const row = rows.get(slug);
      const name = info.name || row.cells[1].firstChild.textContent.trim();
      const number = index + 1;
      const t = { ...info, slug, row, name, number, search: (name + ' ' + info.model + ' ' + number).toLowerCase() };
      if (row) {
        t.panel = document.createElement('div');
        t.panel.className = 'task-inline';
        t.panel.append(node('small', info.group + ' ' + info.position), select(t,'owner'), select(t,'status'));
        row.cells[1].append(t.panel);
      }
      return t;
    });
    nav.hidden = false;
    if (!online && !lastError) notify('Connecting…');
    window.addEventListener('hashchange', view);
    view();
  }).catch(() => {
    nav.hidden = false;
    checks.hidden = false;
    notify('Assignments could not load. Refresh to retry.', true);
  });

  return {
    update(state) {
      if (!state) return;
      const next = state.tasks || {};
      const key = JSON.stringify(next);
      if (!online || key !== lastView) {
        if (!online) notify('Shared on Wi-Fi');
        online = true;
        lastError = '';
        changes = next;
        lastView = key;
        render();
      } else {
        for (const thread of tbody.querySelectorAll('[data-comment-slug]')) drawComment(thread);
      }
    },
    offline(reason) {
      lastError = reason;
      online = false;
      notify('Offline · Changes unavailable', true);
      render();
    }
  };
};
