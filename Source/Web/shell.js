/* SPDX-License-Identifier: MIT · The page around the world: areas, pages, map tools and Find */
'use strict';
// Runs last. It arranges controls that the desks above already own, and keeps no second copy of a setting.
const SHELL_AREAS = {
  Home: ['home', 'nextworkshop', 'questions', 'navigator', 'settings', 'versions'],
  Lore: ['entries', 'family', 'connections', 'boards'],
  Story: ['writing', 'storyroom', 'stories'],
  Time: ['timeline', 'calendar'],
  Maps: ['maps'],
  Kit: ['worldkit', 'assets', 'sounddesk', 'scriptdesk'],
};
const SHELL_PAGES = {
  home: ['Overview', '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'],
  nextworkshop: ['Workshop', '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2z"/>'],
  questions: ['Questions', '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .8-1 1.7M12 17h0"/>'],
  navigator: ['Find & follow', '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>'],
  settings: ['Settings', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'],
  versions: ['Snapshots', '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5M12 8v4l3 2"/>'],
  entries: ['Library', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>'],
  family: ['Family', '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M12 7.5V12M6 15.5V12h12v3.5"/>'],
  connections: ['Connections', '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="9" r="2.5"/><circle cx="9" cy="18" r="2.5"/><path d="m8.4 6.6 7.2 1.8M16.5 11l-6 5M6.7 8.4l1.7 7.2"/>'],
  boards: ['Boards', '<path d="M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z"/>'],
  writing: ['Writing', '<path d="m4 20 1-5L16 4l4 4L9 19zM13.5 6.500l4 4"/>'],
  storyroom: ['Story room', '<path d="M12 6c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v13.500"/>'],
  stories: ['Threads', '<path d="M4 7c8 0 8 10 16 10M4 17c8 0 8-10 16-10"/>'],
  timeline: ['Timeline', '<path d="M3 12h18M7 12V7M12 12v5M17 12V7"/>'],
  calendar: ['Calendar', '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>'],
  maps: ['Maps', '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'],
  worldkit: ['World kit', '<path d="M4 9h16v11H4zM9 9V5h6v4M4 14h16"/>'],
  assets: ['Artwork', '<path d="M4 4h16v16H4zM4 16l5-5 5 5 2-2 4 4"/><circle cx="15.5" cy="8.5" r="1.5"/>'],
  sounddesk: ['Sound', '<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>'],
  scriptdesk: ['Scripts', '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>'],
};
const shellArea = (page) => Object.keys(SHELL_AREAS).find((a) => SHELL_AREAS[a].includes(page)) || 'Home';
const shellLast = {};

// The bar chooses an area; the rail shows that area's pages.
studioGroupedNav = function () {
  const nav = $('#nav');
  // Two desks used to open only from other pages; they have a place in the rail too.
  for (const [id, label] of [['sounddesk', 'Sound desk'], ['scriptdesk', 'Custom scripts']])
    if (!nav.querySelector(`[data-view="${id}"]`)) nav.insertAdjacentHTML('beforeend', btn(`<span></span><span>${label}</span>`, 'navigate', `data-view="${id}"`, view === id ? 'active' : ''));
  const area = shellArea(view),
    order = SHELL_AREAS[area],
    pages = [...nav.querySelectorAll('[data-view]')],
    have = pages.map((b) => b.dataset.view);
  for (const b of pages) {
    const page = SHELL_PAGES[b.dataset.view];
    if (page) {
      const name = document.createElement('span');
      name.textContent = page[0];
      b.title = b.querySelector('span:last-child')?.textContent || page[0];
      b.innerHTML = JagoLook.icon(page[1]);
      b.append(name);
    }
    b.hidden = !order.includes(b.dataset.view);
    b.setAttribute('aria-current', view === b.dataset.view ? 'page' : 'false');
  }
  nav.replaceChildren(...pages.sort((a, b) => order.indexOf(a.dataset.view) - order.indexOf(b.dataset.view)));
  shellLast[area] = view;
  document.body.dataset.area = area;
  $('#tasks').replaceChildren(
    ...Object.entries(SHELL_AREAS)
      .filter(([, list]) => list.some((p) => have.includes(p)))
      .map(([name, list]) => {
        const b = document.createElement('button');
        b.textContent = name;
        b.dataset.area = name;
        b.setAttribute('aria-current', name === area);
        b.onclick = () => navigate(shellLast[name] || list.find((p) => have.includes(p)));
        return b;
      })
  );
};

function shellFields(root) {
  if (!root) return;
  for (const label of root.querySelectorAll('label:has(>input[type=checkbox])')) label.classList.add('check');
  // These read-outs are written by the desk that owns the slider.
  for (const out of root.querySelectorAll('.fields label:has(>input[type=range])>output')) out.setAttribute('data-own', '');
  JagoLook.slides(root);
}

// Map tools gather in one menu, and the panel uses the same rows as every other studio.
const SHELL_MAP_TABS = { arrange: 'Select', style: 'Style', assets: 'Stamps', layers: 'Setup', motion: 'Weather' };
function shellMaps() {
  if (view !== 'maps' || !$('.map-wrap')) return;
  const nav = $('.map-navigation'),
    row = nav?.querySelector(':scope>.row'),
    more = nav?.querySelector('.wr-map-more'),
    box = more?.querySelector('.wr-map-more-content');
  if (row && box) {
    for (const q of ['#wrCoastTools', '#wrSurfaces']) {
      const b = nav.querySelector(q);
      if (b) box.prepend(b);
    }
    if ($('#waRefreshAnalysis')) box.append($('#waRefreshAnalysis'));
    for (const [action, name] of [['x-map-export', 'Export map…'], ['new-map', 'New map…']]) {
      document.querySelector(`.page-head [data-action="${action}"]`)?.remove();
      if (!box.querySelector(`[data-action="${action}"]`)) box.insertAdjacentHTML('afterbegin', btn(name, action));
    }
    more.querySelector('summary').textContent = 'Map tools';
    row.append(more);
    const picker = shellPicker();
    if (picker) row.querySelector('.map-breadcrumbs').before(picker);
    const focus = nav.querySelector('[data-action="c-focus"]');
    if (focus) focus.textContent = document.body.classList.contains('carto-focus') ? 'Show settings' : 'Hide settings';
  }
  document.querySelector('.map-footer [data-action="quick-map-dialog"]')?.remove();
  for (const [action, name, key] of [['c-keys', 'Keys', '?'], ['map-fit', 'Fit', '0'], ['n-fit-selection', 'Focus', 'F']]) {
    const b = document.querySelector(`.map-footer [data-action="${action}"]`);
    if (b) {
      b.textContent = name;
      b.title = `${name} (${key})`;
    }
  }
  const panel = $('#mapInspector');
  if (!panel) return;
  panel.classList.add('fields');
  // The tabs stay in one place, whatever a tool adds above them.
  const tabs = panel.querySelector('.inspector-tabs');
  if (tabs) panel.prepend(tabs);
  // Choosing a look comes before adjusting one.
  const looks = panel.querySelector('.workshop-style');
  if (looks) (panel.querySelector('.inspector-setting-search') || tabs).after(looks, ...panel.querySelectorAll('#heightDesk,.map-label-options'));
  for (const b of panel.querySelectorAll('.inspector-tabs button'))
    if (SHELL_MAP_TABS[b.dataset.tab]) {
      b.title = b.textContent;
      b.textContent = SHELL_MAP_TABS[b.dataset.tab];
    }
  shellFields(panel);
}
let shellMapSelect = null;
function shellPicker() {
  const fresh = document.querySelector('.page-head #mapSelect');
  if (fresh) shellMapSelect = fresh;
  if (shellMapSelect && world.maps.some((m) => m.id === selectedMap)) shellMapSelect.value = selectedMap;
  return shellMapSelect;
}
const shellEnhanceBase = enhanceMapView;
enhanceMapView = function () {
  // The navigation bar is rebuilt on every refresh, so the picker goes home first.
  const home = document.querySelector('.page-head .actions');
  if (home && shellMapSelect && !document.querySelector('.page-head #mapSelect')) home.prepend(shellMapSelect);
  shellEnhanceBase();
  shellMaps();
};

const shellRenderBase = render;
render = function () {
  if (world) document.documentElement.dataset.theme = !APP_THEMES[world.appTheme] || world.appTheme === 'jago' ? 'sketchbook' : world.appTheme;
  shellRenderBase();
  if (!world) return;
  shellMaps();
  shellFields($('#main'));
  $('.hero-map svg')?.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  const head = $('#main>.page-head');
  if (head && view !== 'maps') {
    const back = $('#main>.studio-return');
    if (back) back.after(head);
    else $('#main').prepend(head);
  }
  // The next step comes last in a row of page actions.
  for (const box of document.querySelectorAll('#main .page-head .actions')) box.append(...box.querySelectorAll('button.accent'));
};
const shellModalBase = modal;
modal = function (...args) {
  shellModalBase(...args);
  requestAnimationFrame(() => {
    shellFields($('#dialogBody'));
    // Sections added after the dialog opened belong above its buttons.
    const foot = $('#dialogBody>.dialog-foot');
    if (foot?.nextElementSibling) $('#dialogBody').append(foot);
  });
};

/* Find anything: pages, commands and everything named in this world */
function shellAct(action, data = {}) {
  const b = document.createElement('button');
  b.hidden = true;
  b.dataset.action = action;
  Object.assign(b.dataset, data);
  document.body.append(b);
  b.click();
  b.remove();
}
function shellCollect(add) {
  const clean = (b) => (b.getAttribute('aria-label') || b.textContent).replace(/[＋…]/g, '').replace(/\s+/g, ' ').trim();
  const list = (q) => document.querySelectorAll(q);
  for (const b of list('#nav [data-view]')) add(b.title || clean(b), shellArea(b.dataset.view), () => navigate(b.dataset.view));
  add('Search inside all your writing', 'Find & follow', () => waAllResults(''));
  for (const b of list('#appMenu button:not(.narrow),#saveWorld,#exportWorld,#sendSlot button,#railAdd')) if (b.dataset.action !== 'navigate') add(clean(b), 'World menu', () => b.click());
  for (const b of list('#main .page-head button,.wr-map-more-content button,.map-toolbar button,.map-footer button')) if (clean(b).length > 1) add(clean(b), 'On this page', () => b.isConnected && b.click());
  for (const label of list('#mapInspector label')) if (label.checkVisibility()) add(JagoLook.own(label), 'Map settings', () => label.isConnected && JagoLook.flash(label));
  for (const r of deskSearch(world, { query: '', kind: 'All', type: 'All', tag: '', status: 'All' })) add(r.name, r.resultKind + ' · ' + (r.mapId ? r.summary : r.type), () => shellAct(r.action, { id: r.id }));
  for (const q of world.questions) add(q.name || q.text, 'Question', () => shellAct('n-global-result', { kind: 'question', id: q.id }));
  for (const [key, name] of Object.entries(APP_THEMES)) add(name, 'Appearance', () => mutate(() => (world.appTheme = key)));
}
$('#findTool').onclick = JagoLook.finder(shellCollect, () => !!cartoPointer);
JagoLook.menus();
JagoLook.placeSend();
Object.assign(window.JagoWorld, { render, modal, enhanceMapView });
if (world) render();
window.worldShellReady = true;
