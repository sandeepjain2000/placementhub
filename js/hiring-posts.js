(function () {
  'use strict';

  var DATA_URL = '/data/hiring-posts.json?v=20270101b';
  var SNIPPET = 180;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    search: $('hp-search'),
    range: $('hp-range'),
    from: $('hp-from'),
    to: $('hp-to'),
    country: $('hp-country'),
    reset: $('hp-reset'),
    sort: $('hp-sort'),
    size: $('hp-size'),
    count: $('hp-count'),
    body: $('hp-body'),
    empty: $('hp-empty'),
    pager: $('hp-pager'),
    headers: document.querySelectorAll('.hp-table th button[data-sort]')
  };

  var state = { posts: [], sortKey: 'date', sortDir: 'desc', page: 1 };

  function isoDate(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function daysAgo(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return isoDate(d);
  }
  function formatDate(iso) {
    var p = iso.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function link(href, text, cls) {
    var a = el('a', cls, text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }

  function applyPreset() {
    var v = els.range.value;
    if (v === 'all') { els.from.value = ''; els.to.value = ''; }
    else if (v === 'custom') { els.from.focus(); }
    else { els.from.value = daysAgo(Number(v)); els.to.value = isoDate(new Date()); }
  }
  function onDateInput() {
    els.range.value = (els.from.value || els.to.value) ? 'custom' : 'all';
    update(true);
  }

  function filtered() {
    var q = els.search.value.trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var from = els.from.value, to = els.to.value, country = els.country.value;
    if (from && to && from > to) { var t = from; from = to; to = t; }
    return state.posts.filter(function (p) {
      if (from && p.date < from) return false;
      if (to && p.date > to) return false;
      if (country && p.country !== country) return false;
      for (var i = 0; i < terms.length; i++) {
        if (p._hay.indexOf(terms[i]) === -1) return false;
      }
      return true;
    });
  }

  function sorted(list) {
    var key = state.sortKey, dir = state.sortDir === 'asc' ? 1 : -1;
    return list.slice().sort(function (a, b) {
      var av = (a[key] || '').toLowerCase(), bv = (b[key] || '').toLowerCase();
      if (!av !== !bv) return av ? -1 : 1; // blanks always last
      if (av < bv) return -dir;
      if (av > bv) return dir;
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
  }

  function renderRow(p) {
    var tr = el('tr');

    var tdDate = el('td', 'hp-col-date');
    tdDate.setAttribute('data-label', 'Posted');
    var time = el('time', null, formatDate(p.date));
    time.dateTime = p.date;
    tdDate.appendChild(time);

    var tdCompany = el('td', 'hp-col-company');
    tdCompany.setAttribute('data-label', 'Company');
    tdCompany.appendChild(p.company ? el('strong', null, p.company) : el('span', 'hp-muted', 'Not specified'));

    var tdName = el('td', 'hp-col-name');
    tdName.setAttribute('data-label', 'Posted by');
    if (p.profileUrl) tdName.appendChild(link(p.profileUrl, p.name || 'Profile', 'hp-person'));
    else tdName.appendChild(el('span', 'hp-person', p.name || '—'));
    if (p.poster) tdName.appendChild(el('span', 'hp-poster', p.poster));

    var tdText = el('td', 'hp-col-text');
    tdText.setAttribute('data-label', 'Post');
    var long = p.text.length > SNIPPET;
    var textEl = el('p', 'hp-text', long ? p.text.slice(0, SNIPPET).replace(/\s+\S*$/, '') + '…' : p.text);
    tdText.appendChild(textEl);
    var actions = el('div', 'hp-post-actions');
    if (long) {
      var more = el('button', 'hp-more', 'Read more');
      more.type = 'button';
      more.setAttribute('aria-expanded', 'false');
      more.addEventListener('click', function () {
        var open = more.getAttribute('aria-expanded') === 'true';
        textEl.textContent = open ? p.text.slice(0, SNIPPET).replace(/\s+\S*$/, '') + '…' : p.text;
        more.textContent = open ? 'Read more' : 'Show less';
        more.setAttribute('aria-expanded', open ? 'false' : 'true');
      });
      actions.appendChild(more);
    }
    if (p.postUrl) actions.appendChild(link(p.postUrl, 'View on LinkedIn ↗', 'hp-view'));
    tdText.appendChild(actions);

    var tdCountry = el('td', 'hp-col-country');
    tdCountry.setAttribute('data-label', 'Country');
    tdCountry.textContent = p.country;

    tr.appendChild(tdDate);
    tr.appendChild(tdCompany);
    tr.appendChild(tdName);
    tr.appendChild(tdText);
    tr.appendChild(tdCountry);
    return tr;
  }

  function pageButton(label, page, opts) {
    opts = opts || {};
    var b = el('button', 'hp-page' + (opts.current ? ' is-current' : ''), label);
    b.type = 'button';
    if (opts.aria) b.setAttribute('aria-label', opts.aria);
    if (opts.current) b.setAttribute('aria-current', 'page');
    if (opts.disabled) b.disabled = true;
    else b.addEventListener('click', function () {
      state.page = page;
      render();
      document.querySelector('.hp-toolbar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return b;
  }

  function renderPager(pages) {
    els.pager.textContent = '';
    if (pages <= 1) return;
    var cur = state.page;
    els.pager.appendChild(pageButton('‹ Prev', cur - 1, { disabled: cur === 1, aria: 'Previous page' }));
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - cur) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== '…') nums.push('…');
    }
    nums.forEach(function (n) {
      if (n === '…') els.pager.appendChild(el('span', 'hp-gap', '…'));
      else els.pager.appendChild(pageButton(String(n), n, { current: n === cur, aria: 'Page ' + n }));
    });
    els.pager.appendChild(pageButton('Next ›', cur + 1, { disabled: cur === pages, aria: 'Next page' }));
  }

  function syncSortUi() {
    els.sort.value = state.sortKey + ':' + state.sortDir;
    if (els.sort.value !== state.sortKey + ':' + state.sortDir) els.sort.selectedIndex = -1;
    Array.prototype.forEach.call(els.headers, function (btn) {
      var th = btn.parentNode;
      var active = btn.getAttribute('data-sort') === state.sortKey;
      th.setAttribute('aria-sort', active ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      btn.querySelector('.hp-sort-ind').textContent = active ? (state.sortDir === 'asc' ? '▲' : '▼') : '';
    });
  }

  function render() {
    var list = sorted(filtered());
    var size = Number(els.size.value) || 25;
    var pages = Math.max(1, Math.ceil(list.length / size));
    if (state.page > pages) state.page = pages;
    var start = (state.page - 1) * size;
    var slice = list.slice(start, start + size);

    var frag = document.createDocumentFragment();
    slice.forEach(function (p) { frag.appendChild(renderRow(p)); });
    els.body.textContent = '';
    els.body.appendChild(frag);
    els.empty.hidden = list.length > 0;

    els.count.textContent = list.length
      ? 'Showing ' + (start + 1) + '–' + (start + slice.length) + ' of ' + list.length + ' posts' +
        (list.length !== state.posts.length ? ' (filtered from ' + state.posts.length + ')' : '')
      : '0 of ' + state.posts.length + ' posts';

    renderPager(pages);
    syncSortUi();
  }

  function update(resetPage) {
    if (resetPage) state.page = 1;
    render();
  }

  function bind() {
    var timer;
    els.search.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { update(true); }, 150);
    });
    els.range.addEventListener('change', function () { applyPreset(); update(true); });
    els.from.addEventListener('change', onDateInput);
    els.to.addEventListener('change', onDateInput);
    els.country.addEventListener('change', function () { update(true); });
    els.size.addEventListener('change', function () { update(true); });
    els.sort.addEventListener('change', function () {
      var parts = els.sort.value.split(':');
      state.sortKey = parts[0];
      state.sortDir = parts[1];
      update(true);
    });
    Array.prototype.forEach.call(els.headers, function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sort');
        if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortKey = key; state.sortDir = key === 'date' ? 'desc' : 'asc'; }
        update(true);
      });
    });
    els.reset.addEventListener('click', function () {
      els.search.value = '';
      els.range.value = 'all';
      els.from.value = '';
      els.to.value = '';
      els.country.value = '';
      state.sortKey = 'date';
      state.sortDir = 'desc';
      update(true);
    });
  }

  function init(data) {
    state.posts = (data.posts || []).map(function (p) {
      p._hay = [p.company, p.name, p.poster, p.country, p.text].join(' ').toLowerCase();
      return p;
    });

    var countries = {};
    var minDate = '', maxDate = '';
    state.posts.forEach(function (p) {
      countries[p.country] = (countries[p.country] || 0) + 1;
      if (!minDate || p.date < minDate) minDate = p.date;
      if (!maxDate || p.date > maxDate) maxDate = p.date;
    });
    Object.keys(countries).sort(function (a, b) {
      if (a === 'Unknown') return 1;
      if (b === 'Unknown') return -1;
      return a.localeCompare(b);
    }).forEach(function (c) {
      var o = el('option', null, c + ' (' + countries[c] + ')');
      o.value = c;
      els.country.appendChild(o);
    });
    var today = isoDate(new Date());
    [els.from, els.to].forEach(function (i) {
      if (minDate) i.min = minDate;
      i.max = maxDate > today ? maxDate : today;
    });

    bind();
    render();
  }

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(init)
    .catch(function () {
      els.count.textContent = 'Could not load hiring posts. Please refresh the page.';
    });
})();
