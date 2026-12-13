/* Einkaufsliste – PWA Logik */
(() => {
  'use strict';

  const ITEMS_KEY = 'einkaufsliste.items.v2';
  const ITEMS_KEY_OLD = 'einkaufsliste.items.v1';
  const FAV_KEY = 'einkaufsliste.favorites.v1';
  const SET_KEY = 'einkaufsliste.settings.v1';
  const LISTS_KEY = 'einkaufsliste.lists.v1';
  const CAT_KEY = 'einkaufsliste.catlearn.v1';
  const CATDEF_KEY = 'einkaufsliste.categories.v1';

  /** @type {{activeId:string, lists:{id:string,name:string,items:object[]}[]}} */
  let store = loadLists();
  /** @type {{id:string,name:string,qty:string,shop:string,done:boolean,fav:boolean}[]} */
  let items = activeList().items;   // verweist immer auf die aktive Liste
  /** @type {{name:string,qty:string,shop:string}[]} */
  let favorites = loadJSON(FAV_KEY, []);
  let settings = loadJSON(SET_KEY, { grouped: false, collapsed: [], selectedId: null, shopOrder: [], autoloadFav: false });
  let collapsed = new Set(settings.collapsed || []);
  // Gruppierung: 'none' | 'shop' | 'cat'  (alte Einstellung 'grouped' = nach Geschäft)
  let groupMode = ['none', 'shop', 'cat'].includes(settings.groupMode) ? settings.groupMode : (settings.grouped ? 'shop' : 'none');
  /** Vom Nutzer gelernte Zuordnungen: normalisierter Artikelname -> Kategorie */
  let learned = loadJSON(CAT_KEY, {});
  let selectedId = settings.selectedId || null;
  let shopOrder = Array.isArray(settings.shopOrder) ? settings.shopOrder : [];
  let autoloadFav = !!settings.autoloadFav;
  let shops = Array.isArray(settings.shops) ? settings.shops : [];

  // --- Elemente ---
  const listWrap = document.getElementById('list');
  const emptyHint = document.getElementById('empty-hint');
  const counterEl = document.getElementById('counter');
  const form = document.getElementById('add-form');
  const itemInput = document.getElementById('item-input');
  const qtyInput = document.getElementById('qty-input');
  const shopField = document.getElementById('shop-field');
  const shopFieldLabel = document.getElementById('shop-field-label');
  const fileInput = document.getElementById('file-input');
  const toastEl = document.getElementById('toast');
  const btnGroup = document.getElementById('btn-group');
  const btnCat = document.getElementById('btn-cat');
  const btnAdd = document.querySelector('.btn-add');
  const favSheet = document.getElementById('fav-sheet');
  const favListEl = document.getElementById('fav-list');
  const favFilterInput = document.getElementById('fav-filter');
  const listSelect = document.getElementById('list-select');
  const shopSheet = document.getElementById('shop-sheet');
  const shopSheetList = document.getElementById('shop-sheet-list');
  const shopNewInput = document.getElementById('shop-new-input');
  const shopNewForm = document.getElementById('shop-new-form');
  const catField = document.getElementById('cat-field');
  const catFieldLabel = document.getElementById('cat-field-label');
  const catPickSheet = document.getElementById('cat-pick-sheet');
  const catPickList = document.getElementById('cat-pick-list');

  let editId = null;        // Id des Eintrags, der gerade im Formular bearbeitet wird (bleibt in der Liste)
  let editPrevShop = '';    // Geschäft im Formular vor dem Bearbeiten (für „abbrechen“)
  let suppressUntil = 0;    // bis zu diesem Zeitpunkt wird ein Klick ignoriert (direkt nach langem Berühren/Ziehen)
  let formShop = '';        // aktuell im Formular gewähltes Geschäft
  let formCat = '';         // im Formular gewählte Kategorie ('' = automatisch)
  let catTouched = false;   // Kategorie wurde im Formular bewusst gewählt
  let favFilter = '';       // Filter für die Favoritenliste (Anfangsbuchstaben)

  // --- Laden / Speichern ---
  function loadJSON(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch { return fallback; }
  }
  function normalizeItems(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(it => ({
      id: it.id || uid(),
      name: it.name || '',
      qty: it.qty || '',
      shop: it.shop || '',
      done: !!it.done,
      fav: !!it.fav,
      cat: it.cat || ''
    }));
  }
  function loadItemsLegacy() {
    let arr = loadJSON(ITEMS_KEY, null);
    if (!Array.isArray(arr)) arr = loadJSON(ITEMS_KEY_OLD, []); // alter Einzel-Listen-Speicher
    return normalizeItems(arr);
  }
  function loadLists() {
    const s = loadJSON(LISTS_KEY, null);
    if (s && Array.isArray(s.lists) && s.lists.length) {
      s.lists.forEach(l => { l.id = l.id || uid(); l.name = l.name || 'Liste'; l.items = normalizeItems(l.items); });
      if (!s.activeId || !s.lists.some(l => l.id === s.activeId)) s.activeId = s.lists[0].id;
      return s;
    }
    // Migration: bestehende Einzelliste übernehmen
    const id = uid();
    return { activeId: id, lists: [{ id, name: 'Meine Liste', items: loadItemsLegacy() }] };
  }
  function activeList() { return store.lists.find(l => l.id === store.activeId) || store.lists[0]; }
  function persistLists() { localStorage.setItem(LISTS_KEY, JSON.stringify(store)); }
  function saveItems() { activeList().items = items; persistLists(); }
  function saveLearned() { localStorage.setItem(CAT_KEY, JSON.stringify(learned)); }
  function saveFav() { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); }
  function saveSettings() {
    settings = { groupMode, collapsed: [...collapsed], selectedId, shopOrder, autoloadFav, shops };
    localStorage.setItem(SET_KEY, JSON.stringify(settings));
  }
  function loadFavoritesIntoList() {
    items = favorites.map(f => ({ id: uid(), name: f.name, qty: f.qty || '1', shop: f.shop || '', done: false, fav: true, cat: '' }));
    selectedId = null;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // --- Eigenes Dialogfenster (ersetzt prompt/confirm) ---
  const dialogEl = document.getElementById('dialog');
  const dlgTitle = document.getElementById('dialog-title');
  const dlgMsg = document.getElementById('dialog-msg');
  const dlgInput = document.getElementById('dialog-input');
  const dlgActions = document.getElementById('dialog-actions');
  let dlgResolve = null;

  function openDialog({ title, message, input, buttons }) {
    return new Promise((resolve) => {
      dlgResolve = resolve;
      dlgTitle.textContent = title || '';
      dlgMsg.textContent = message || '';
      dlgMsg.style.display = message ? 'block' : 'none';
      const hasInput = input !== undefined && input !== null;
      dlgInput.style.display = hasInput ? 'block' : 'none';
      dlgInput.value = hasInput ? input : '';
      dlgActions.innerHTML = '';
      buttons.forEach((b) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dlg-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : '');
        btn.textContent = b.label;
        btn.addEventListener('click', () => closeDialog(b.input ? dlgInput.value : b.value));
        dlgActions.appendChild(btn);
      });
      dialogEl.hidden = false;
      if (hasInput) setTimeout(() => { dlgInput.focus(); dlgInput.select(); }, 30);
    });
  }
  function closeDialog(value) {
    dialogEl.hidden = true;
    const r = dlgResolve; dlgResolve = null;
    if (r) r(value);
  }
  dialogEl.querySelector('.dialog-backdrop').addEventListener('click', () => closeDialog(undefined));
  dlgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const p = dlgActions.querySelector('.dlg-btn.primary'); if (p) p.click(); }
  });
  document.addEventListener('keydown', (e) => { if (!dialogEl.hidden && e.key === 'Escape') closeDialog(undefined); });

  // Liefert den eingegebenen Text oder null (Abbruch)
  function dialogPrompt(title, defValue, okLabel) {
    return openDialog({
      title, input: defValue || '',
      buttons: [
        { label: 'Abbrechen', value: null },
        { label: okLabel || 'OK', input: true, primary: true }
      ]
    }).then(v => (v == null ? null : v));
  }
  // Liefert true/false
  function dialogConfirm(title, message, okLabel, cancelLabel, danger) {
    return openDialog({
      title, message,
      buttons: [
        { label: cancelLabel || 'Abbrechen', value: false },
        { label: okLabel || 'OK', value: true, primary: !danger, danger: !!danger }
      ]
    }).then(v => v === true);
  }

  // --- Listen-Verwaltung ---
  function renderListBar() {
    listSelect.innerHTML = '';
    store.lists.forEach(l => {
      const o = document.createElement('option');
      o.value = l.id; o.textContent = l.name;
      if (l.id === store.activeId) o.selected = true;
      listSelect.appendChild(o);
    });
  }
  function switchList(id) {
    if (!store.lists.some(l => l.id === id)) return;
    cancelEdit();
    store.activeId = id;
    items = activeList().items;
    selectedId = null;
    persistLists(); saveSettings();
    renderListBar(); render();
  }
  function newList(name, initItems) {
    const id = uid();
    store.lists.push({ id, name: (name || '').trim() || 'Neue Liste', items: initItems || [] });
    store.activeId = id;
    items = activeList().items;
    selectedId = null;
    persistLists(); saveSettings();
    renderListBar(); render();
    return id;
  }
  async function promptNewList() {
    const name = await dialogPrompt('Neue Liste', 'Neue Liste', 'Anlegen');
    if (name == null) return;
    newList(name, []);
    toast('Liste angelegt');
  }
  async function renameList() {
    const l = activeList();
    const name = await dialogPrompt('Liste umbenennen', l.name, 'Speichern');
    if (name == null) return;
    l.name = name.trim() || l.name;
    persistLists(); renderListBar();
    toast('Liste umbenannt');
  }
  async function deleteList() {
    const l = activeList();
    const ok = await dialogConfirm('Liste löschen', `Liste „${l.name}" mit ${l.items.length} Eintrag/Einträgen wirklich löschen?`, 'Löschen', 'Abbrechen', true);
    if (!ok) return;
    store.lists = store.lists.filter(x => x.id !== l.id);
    if (!store.lists.length) store.lists.push({ id: uid(), name: 'Meine Liste', items: [] });
    store.activeId = store.lists[0].id;
    items = activeList().items;
    selectedId = null;
    persistLists(); saveSettings();
    renderListBar(); render();
    toast('Liste gelöscht');
  }

  // --- Kategorien ---
  // Die Standardliste (categories.js) wird beim ersten Start in den lokalen Speicher kopiert
  // und lässt sich danach in der App ändern (umbenennen, sortieren, Stichwörter, neu/löschen).
  const DEFAULT_CATEGORIES = window.CATEGORIES || [];
  function cloneDefaults() { return DEFAULT_CATEGORIES.map(c => ({ name: c.name, icon: c.icon, kw: c.kw || '', fallback: !!c.fallback })); }
  function loadCategories() {
    const v = loadJSON(CATDEF_KEY, null);
    let list = Array.isArray(v) ? v.filter(c => c && typeof c.name === 'string' && c.name.trim()) : [];
    list = list.map(c => ({ name: c.name.trim(), icon: c.icon || '', kw: typeof c.kw === 'string' ? c.kw : '', fallback: !!c.fallback }));
    if (!list.length) list = cloneDefaults();
    if (!list.some(c => c.fallback)) list.push({ name: 'Sonstiges', icon: '🛒', kw: '', fallback: true });
    return list;
  }
  /** @type {{name:string,icon:string,kw:string,fallback:boolean}[]} */
  let categories = loadCategories();
  function saveCategories() { localStorage.setItem(CATDEF_KEY, JSON.stringify(categories)); rebuildKeywords(); }
  function fallbackCat() { return (categories.find(c => c.fallback) || categories[categories.length - 1]).name; }
  function normText(t) {
    return String(t || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  }
  let KEYWORDS = [];
  function rebuildKeywords() {
    KEYWORDS = [];
    categories.forEach(c => { (c.kw || '').split(/[,;\n]/).forEach(k => {
      k = normText(k);
      if (k) KEYWORDS.push({ kw: k, cat: c.name, phrase: k.includes(' ') });
    }); });
  }
  rebuildKeywords();
  // Automatische Zuordnung: längstes passendes Stichwort gewinnt.
  // Treffer: Wort == Stichwort, Wort endet auf Stichwort (Zusammensetzung, z.B. „Vollkornbrot“)
  // oder Wort beginnt mit Stichwort + max. 2 Zeichen (Mehrzahl, z.B. „Tomaten“).
  // Sehr kurze Stichwörter (≤ 2 Zeichen) zählen nur bei exaktem Treffer.
  function guessCategory(name) {
    const full = normText(name);
    if (!full) return fallbackCat();
    const words = full.split(/[^a-z0-9]+/).filter(Boolean);
    let best = null, bestLen = 0;
    for (const k of KEYWORDS) {
      if (k.kw.length <= bestLen) continue;
      let hit = false;
      if (k.phrase) hit = full.includes(k.kw);
      else for (const w of words) {
        if (w === k.kw || (k.kw.length > 2 && (w.endsWith(k.kw) || (w.startsWith(k.kw) && w.length - k.kw.length <= 2)))) { hit = true; break; }
      }
      if (hit) { best = k.cat; bestLen = k.kw.length; }
    }
    return best || fallbackCat();
  }
  function catOf(it) {
    if (it.cat && categories.some(c => c.name === it.cat)) return it.cat;
    const l = learned[normText(it.name)];
    if (l && categories.some(c => c.name === l)) return l;
    return guessCategory(it.name);
  }
  function learnCat(it) {
    const key = normText(it.name);
    if (!key || !it.cat) return;
    learned[key] = it.cat; saveLearned();
  }
  function groupKeyOf(it) { return groupMode === 'cat' ? catOf(it) : (it.shop || ''); }
  function groupLabel(key) {
    if (groupMode === 'cat') { const c = categories.find(c => c.name === key); return (c && c.icon ? c.icon + ' ' : '') + key; }
    return shopLabel(key);
  }

  // --- Rendern ---
  function shopLabel(key) { return key ? key : 'Ohne Geschäft'; }

  // Anzeigereihenfolge: offene Einträge zuerst, erledigte ganz hinten.
  // Das Array `items` bleibt unverändert, daher erscheint ein reaktivierter
  // Eintrag automatisch wieder an seiner ursprünglichen Position.
  function displayItems() {
    return items.filter(i => !i.done).concat(items.filter(i => i.done));
  }

  function render() {
    if (editId && !items.some(i => i.id === editId)) cancelEdit(true);   // bearbeiteter Eintrag nicht mehr vorhanden (Liste gewechselt/gelöscht)
    listWrap.innerHTML = '';
    const view = displayItems();

    if (groupMode !== 'none') {
      const order = [];
      const map = new Map();
      for (const it of view) {
        const key = groupKeyOf(it);
        if (!map.has(key)) { map.set(key, []); order.push(key); }
        map.get(key).push(it);
      }
      // feste Reihenfolge anwenden: bekannte Reihenfolge zuerst, neue Geschäfte hinten
      const ordered = [];
      if (groupMode === 'cat') {
        categories.forEach(c => { if (order.includes(c.name)) ordered.push(c.name); });   // eigene Reihenfolge der Kategorien
      } else {
        shopOrder.forEach(k => { if (order.includes(k) && !ordered.includes(k)) ordered.push(k); });
        order.forEach(k => { if (!ordered.includes(k)) ordered.push(k); });
      }

      for (const key of ordered) {
        const section = document.createElement('section');
        section.className = 'group';
        section.dataset.shopkey = key;

        const cid = groupMode === 'cat' ? 'cat:' + key : key;   // Einklapp-Zustand getrennt je Modus
        const head = document.createElement('div');
        head.className = 'group-head' + (collapsed.has(cid) ? ' collapsed' : '');
        const chev = document.createElement('span'); chev.className = 'chev'; chev.textContent = '▾';
        const name = document.createElement('span'); name.className = 'gname'; name.textContent = groupLabel(key);
        const cnt = document.createElement('span'); cnt.className = 'gcount';
        const g = map.get(key);
        cnt.textContent = `(${g.filter(i => !i.done).length}/${g.length})`;
        const line = document.createElement('span'); line.className = 'gline';
        const gdrag = document.createElement('button');
        gdrag.className = 'gdrag'; gdrag.type = 'button'; gdrag.textContent = '↕';
        gdrag.setAttribute('aria-label', 'Gruppe verschieben');
        gdrag.addEventListener('click', e => e.stopPropagation());
        attachGroupDrag(gdrag, section, key);
        if (groupMode === 'cat') head.append(chev, name, cnt, line);   // Kategorien haben feste Reihenfolge
        else head.append(chev, name, cnt, line, gdrag);
        head.addEventListener('click', () => {
          if (collapsed.has(cid)) collapsed.delete(cid); else collapsed.add(cid);
          saveSettings(); render();
        });
        section.appendChild(head);

        if (!collapsed.has(cid)) {
          const ul = document.createElement('ul');
          ul.className = 'list';
          for (const it of g) ul.appendChild(itemEl(it, false));
          section.appendChild(ul);
        }
        listWrap.appendChild(section);
      }
    } else {
      const ul = document.createElement('ul');
      ul.className = 'list';
      for (const it of view) ul.appendChild(itemEl(it, true));
      listWrap.appendChild(ul);
    }

    emptyHint.style.display = items.length ? 'none' : 'block';
    const open = items.filter(i => !i.done).length;
    counterEl.textContent = items.length ? `${open} offen / ${items.length} gesamt` : '';
  }

  function itemEl(it, showChip) {
    const li = document.createElement('li');
    li.className = 'item' + (it.done ? ' done' : '') + (it.id === selectedId ? ' selected' : '') + (it.id === editId ? ' editing-row' : '');
    li.dataset.id = it.id;
    li.dataset.shopkey = groupKeyOf(it);

    const drag = document.createElement('button');
    drag.className = 'drag'; drag.type = 'button'; drag.textContent = '≡';
    drag.setAttribute('aria-label', 'Zum Verschieben ziehen');
    attachDrag(drag, li, it);

    const check = document.createElement('button');
    check.className = 'check'; check.type = 'button';
    check.textContent = it.done ? '✓' : '';
    check.setAttribute('aria-label', it.done ? 'Wieder aktivieren' : 'Als erledigt markieren');
    check.addEventListener('click', () => toggleDone(it.id));

    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = it.name;
    if (it.qty) { const q = document.createElement('span'); q.className = 'qty'; q.textContent = '× ' + it.qty; label.appendChild(q); }
    if (showChip && it.shop) { const c = document.createElement('span'); c.className = 'shop-chip'; c.textContent = it.shop; label.appendChild(c); }
    attachLabel(label, it);

    const cb = document.createElement('button');
    cb.className = 'itemcat' + (explicitCat(it) ? ' manual' : ''); cb.type = 'button';
    const cn = catOf(it);
    const cmeta = categories.find(c => c.name === cn);
    cb.textContent = (cmeta && cmeta.icon) || '🏷️';
    cb.setAttribute('aria-label', `Kategorie: ${cn} – ändern`);
    cb.title = `Kategorie: ${cn}`;
    cb.addEventListener('click', () => pickItemCat(it));

    const star = document.createElement('button');
    star.className = 'star' + (it.fav ? ' on' : ''); star.type = 'button';
    star.textContent = it.fav ? '★' : '☆';
    star.setAttribute('aria-label', it.fav ? 'Favorit entfernen' : 'Als Favorit merken');
    star.addEventListener('click', () => toggleFav(it.id));

    const del = document.createElement('button');
    del.className = 'del'; del.type = 'button'; del.textContent = '🗑';
    del.setAttribute('aria-label', 'Löschen');
    del.addEventListener('click', () => removeItem(it.id));

    li.append(drag, check, label, cb, star, del);
    return li;
  }

  // Alle bekannten Geschäfte: gemerkte + in Liste/Favoriten verwendete, alphabetisch
  function allShops() {
    const set = new Set();
    shops.forEach(s => s && set.add(s));
    items.forEach(i => i.shop && set.add(i.shop));
    favorites.forEach(f => f.shop && set.add(f.shop));
    return [...set].sort((a, b) => a.localeCompare(b, 'de'));
  }
  function addShop(name) {
    name = (name || '').trim();
    if (!name) return '';
    if (!shops.includes(name)) { shops.push(name); saveSettings(); }
    return name;
  }

  // --- Geschäft auswählen (Sheet analog der Listen-Auswahl) ---
  let shopResolve = null;
  function openShopPicker(current) {
    return new Promise(resolve => {
      shopResolve = resolve;
      renderShopPicker(current || '');
      shopNewInput.value = '';
      shopSheet.hidden = false;
    });
  }
  function closeShopPicker(value) {
    shopSheet.hidden = true;
    const r = shopResolve; shopResolve = null;
    if (r) r(value);
  }
  function renderShopPicker(current) {
    shopSheetList.innerHTML = '';
    const mk = (label, value, active) => {
      const li = document.createElement('li');
      li.className = 'picker-row' + (active ? ' active' : '');
      const t = document.createElement('span'); t.className = 'picker-name'; t.textContent = label;
      li.appendChild(t);
      if (active) { const c = document.createElement('span'); c.className = 'picker-check'; c.textContent = '✓'; li.appendChild(c); }
      li.addEventListener('click', () => closeShopPicker(value));
      shopSheetList.appendChild(li);
    };
    mk('Ohne Geschäft', '', current === '');
    allShops().forEach(s => mk(s, s, s === current));
  }
  function updateShopField() {
    shopFieldLabel.textContent = formShop || 'Ohne Geschäft';
    shopField.classList.toggle('has-shop', !!formShop);
  }

  // --- Kategorie auswählen (Sheet analog der Geschäft-Auswahl) ---
  function catLabel(name) {
    const c = categories.find(c => c.name === name);
    return (c && c.icon ? c.icon + ' ' : '') + name;
  }
  function autoCatLabel(name) { return (name || '').trim() ? catLabel(catOf({ name, cat: '' })) : ''; }
  function explicitCat(it) { return it.cat && categories.some(c => c.name === it.cat) ? it.cat : ''; }
  function forgetCat(name) {
    const key = normText(name);
    if (key in learned) { delete learned[key]; saveLearned(); }
  }

  let catPickResolve = null;
  /** Liefert den Kategorienamen, '' für „automatisch“ oder null bei Abbruch. */
  function openCatPicker(current, autoHint) {
    return new Promise(resolve => {
      catPickResolve = resolve;
      renderCatPicker(current || '', autoHint || '');
      catPickSheet.hidden = false;
    });
  }
  function closeCatPicker(value) {
    catPickSheet.hidden = true;
    const r = catPickResolve; catPickResolve = null;
    if (r) r(value);
  }
  function renderCatPicker(current, autoHint) {
    catPickList.innerHTML = '';
    const mk = (label, sub, value, active) => {
      const li = document.createElement('li');
      li.className = 'picker-row' + (active ? ' active' : '');
      const t = document.createElement('span'); t.className = 'picker-name'; t.textContent = label;
      if (sub) { const u = document.createElement('span'); u.className = 'picker-sub'; u.textContent = sub; t.appendChild(u); }
      li.appendChild(t);
      if (active) { const c = document.createElement('span'); c.className = 'picker-check'; c.textContent = '✓'; li.appendChild(c); }
      li.addEventListener('click', () => closeCatPicker(value));
      catPickList.appendChild(li);
    };
    mk('✨ Automatisch', autoHint ? `aktuell: ${autoHint}` : 'nach Artikelname', '', current === '');
    categories.forEach(c => mk((c.icon ? c.icon + ' ' : '') + c.name, '', c.name, c.name === current));
  }
  function updateCatField() {
    if (formCat && !categories.some(c => c.name === formCat)) formCat = '';
    const typed = itemInput.value.trim();
    let text, cls = '';
    if (formCat) { text = catLabel(formCat); cls = 'has-cat'; }
    else if (typed) { text = autoCatLabel(typed); cls = 'auto-cat'; }
    else text = 'Kategorie (auto)';
    catFieldLabel.textContent = text;
    catField.classList.toggle('has-cat', cls === 'has-cat');
    catField.classList.toggle('auto-cat', cls === 'auto-cat');
  }
  function resetCatField() { formCat = ''; catTouched = false; updateCatField(); }

  // Kategorie eines vorhandenen Eintrags setzen ('' = zurück auf automatisch)
  function setItemCat(it, value) {
    if (value) { it.cat = value; learnCat(it); }
    else { it.cat = ''; forgetCat(it.name); }
    saveItems(); render();
    toast(value ? `Kategorie „${value}“ gemerkt` : 'Kategorie wieder automatisch');
  }
  async function pickItemCat(it) {
    const v = await openCatPicker(explicitCat(it), autoCatLabel(it.name));
    if (v === null) return;
    setItemCat(it, v);
  }

  // --- Kategorien verwalten (Sheet) ---
  const catSheet = document.getElementById('cat-sheet');
  const catListEl = document.getElementById('cat-sheet-list');
  const catListView = document.getElementById('cat-list-view');
  const catEditor = document.getElementById('cat-editor');
  const catEdIcon = document.getElementById('cat-ed-icon');
  const catEdName = document.getElementById('cat-ed-name');
  const catEdKw = document.getElementById('cat-ed-kw');
  const catEdFallback = document.getElementById('cat-ed-fallback');
  const catEdFallbackNote = document.getElementById('cat-ed-fallback-note');
  const catEdTitle = document.getElementById('cat-ed-title');
  const catEdDelete = document.getElementById('cat-ed-delete');
  let catEditIndex = null;   // null: Liste sichtbar · -1: neue Kategorie · >=0: Kategorie wird bearbeitet

  function openCatSheet() { catEditIndex = null; renderCatSheet(); catSheet.hidden = false; }
  function closeCatSheet() { catSheet.hidden = true; catEditIndex = null; }

  function renderCatSheet() {
    const editing = catEditIndex !== null;
    catListView.hidden = editing;
    catEditor.hidden = !editing;
    if (editing) return;
    catListEl.innerHTML = '';
    const counts = new Map();
    items.forEach(i => { const k = catOf(i); counts.set(k, (counts.get(k) || 0) + 1); });
    categories.forEach((c, idx) => {
      const li = document.createElement('li');
      li.className = 'cat-row';
      const ic = document.createElement('span'); ic.className = 'cat-ic'; ic.textContent = c.icon || '🏷️';
      const nm = document.createElement('span'); nm.className = 'cat-nm';
      nm.textContent = c.name;
      const sub = document.createElement('span'); sub.className = 'cat-sub';
      const kwN = (c.kw || '').split(/[,;\n]/).filter(k => k.trim()).length;
      sub.textContent = (c.fallback ? 'Auffangkategorie · ' : '') + `${kwN} Stichwörter`;
      const info = document.createElement('span'); info.className = 'cat-info';
      info.append(nm, sub);
      const mk = (txt, label, fn, disabled) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cat-btn'; b.textContent = txt;
        b.setAttribute('aria-label', label); b.disabled = !!disabled;
        b.addEventListener('click', fn);
        return b;
      };
      li.append(ic, info,
        mk('▲', 'Nach oben', () => moveCategory(idx, -1), idx === 0),
        mk('▼', 'Nach unten', () => moveCategory(idx, 1), idx === categories.length - 1),
        mk('✎', 'Bearbeiten', () => startCatEdit(idx)));
      catListEl.appendChild(li);
    });
  }

  function moveCategory(idx, dir) {
    const to = idx + dir;
    if (to < 0 || to >= categories.length) return;
    [categories[idx], categories[to]] = [categories[to], categories[idx]];
    saveCategories(); renderCatSheet(); render();
  }

  function startCatEdit(idx) {
    catEditIndex = idx;
    const c = idx >= 0 ? categories[idx] : { name: '', icon: '', kw: '', fallback: false };
    catEdTitle.textContent = idx >= 0 ? 'Kategorie bearbeiten' : 'Neue Kategorie';
    catEdIcon.value = c.icon || '';
    catEdName.value = c.name;
    catEdKw.value = (c.kw || '').split(/[,;\n]/).map(k => k.trim()).filter(Boolean).join(', ');
    catEdFallback.checked = !!c.fallback;
    catEdFallback.disabled = !!c.fallback;   // die aktuelle Auffangkategorie bleibt es, bis eine andere gewählt wird
    catEdFallbackNote.textContent = c.fallback
      ? 'Das ist die aktuelle Auffangkategorie. Zum Wechseln oder Löschen: bei einer anderen Kategorie „Auffangkategorie“ ankreuzen.'
      : 'Artikel, die zu keinem Stichwort passen, landen in der Auffangkategorie.';
    catEdDelete.hidden = idx < 0 || !!c.fallback;
    renderCatSheet();
    setTimeout(() => { catEdName.focus(); }, 30);
  }

  function renameCategory(oldName, newName) {
    const fix = (arr) => arr.forEach(i => { if (i.cat === oldName) i.cat = newName; });
    store.lists.forEach(l => fix(l.items));
    fix(items);
    Object.keys(learned).forEach(k => { if (learned[k] === oldName) learned[k] = newName; });
    if (collapsed.has('cat:' + oldName)) { collapsed.delete('cat:' + oldName); collapsed.add('cat:' + newName); }
    persistLists(); saveLearned(); saveSettings();
  }

  function saveCatEdit() {
    const name = catEdName.value.trim();
    const icon = catEdIcon.value.trim();
    if (!name) { toast('Bitte einen Namen eingeben'); return; }
    const idx = catEditIndex;
    if (categories.some((c, i) => i !== idx && normText(c.name) === normText(name))) { toast('Diese Kategorie gibt es schon'); return; }
    const kwList = catEdKw.value.split(/[,;\n]/).map(k => k.trim()).filter(Boolean);
    let c;
    if (idx >= 0) {
      c = categories[idx];
      if (c.name !== name) renameCategory(c.name, name);
      c.name = name; c.icon = icon;
    } else {
      c = { name, icon, kw: '', fallback: false };
      const fb = categories.findIndex(x => x.fallback);        // neue Kategorien vor der Auffangkategorie
      categories.splice(fb >= 0 ? fb : categories.length, 0, c);
    }
    if (catEdFallback.checked && !c.fallback) {                 // Auffangkategorie wechseln
      categories.forEach(o => { o.fallback = false; });
      c.fallback = true;
    }
    c.kw = kwList.join(',');
    // ein Stichwort gehört genau einer Kategorie: aus den anderen entfernen
    const mine = new Set(kwList.map(normText));
    categories.forEach(o => {
      if (o === c) return;
      o.kw = (o.kw || '').split(/[,;\n]/).filter(k => k.trim() && !mine.has(normText(k))).map(k => k.trim()).join(',');
    });
    saveCategories(); catEditIndex = null; renderCatSheet(); render();
    toast('Kategorie gespeichert');
  }

  async function deleteCategoryAt(idx) {
    const c = categories[idx];
    if (!c || c.fallback) return;
    const n = items.filter(i => catOf(i) === c.name).length;
    const ok = await dialogConfirm('Kategorie löschen',
      `„${c.name}“ wirklich löschen?${n ? ` ${n} Artikel in der aktuellen Liste werden neu zugeordnet (zu „${fallbackCat()}“, falls kein anderes Stichwort passt).` : ''}`,
      'Löschen', 'Abbrechen', true);
    if (!ok) return;
    const clear = (arr) => arr.forEach(i => { if (i.cat === c.name) i.cat = ''; });
    store.lists.forEach(l => clear(l.items)); clear(items);
    Object.keys(learned).forEach(k => { if (learned[k] === c.name) delete learned[k]; });
    collapsed.delete('cat:' + c.name);
    categories.splice(idx, 1);
    saveCategories(); saveLearned(); persistLists(); saveSettings();
    catEditIndex = null; renderCatSheet(); render();
    toast('Kategorie gelöscht');
  }

  async function resetCategories() {
    const ok = await dialogConfirm('Standard wiederherstellen',
      'Namen, Reihenfolge und Stichwörter aller Kategorien werden auf die Standardliste zurückgesetzt. Eigene Kategorien gehen verloren.',
      'Zurücksetzen', 'Abbrechen', true);
    if (!ok) return;
    categories = cloneDefaults();
    const valid = (n) => categories.some(c => c.name === n);
    const clean = (arr) => arr.forEach(i => { if (i.cat && !valid(i.cat)) i.cat = ''; });
    store.lists.forEach(l => clean(l.items)); clean(items);
    Object.keys(learned).forEach(k => { if (!valid(learned[k])) delete learned[k]; });
    saveCategories(); saveLearned(); persistLists();
    renderCatSheet(); render();
    toast('Standard-Kategorien wiederhergestellt');
  }

  async function resetLearned() {
    const n = Object.keys(learned).length;
    if (!n) { toast('Nichts gemerkt'); return; }
    const ok = await dialogConfirm('Gemerkte Zuordnungen löschen',
      `${n} per Verschieben gemerkte Zuordnung(en) vergessen? Die Artikel werden danach wieder automatisch einsortiert.`,
      'Vergessen', 'Abbrechen', true);
    if (!ok) return;
    learned = {}; saveLearned();
    items.forEach(i => { i.cat = ''; });  // auch manuell gesetzte Zuordnungen in der aktuellen Liste
    store.lists.forEach(l => l.items.forEach(i => { i.cat = ''; }));
    persistLists(); render(); toast('Zuordnungen zurückgesetzt');
  }

  // --- Aktionen ---
  function addItem(name, qty, shop, cat) {
    name = (name || '').trim();
    if (!name) return;
    const selIdx = selectedId ? items.findIndex(i => i.id === selectedId) : -1;
    const finalShop = (shop || '').trim() || (selIdx >= 0 ? items[selIdx].shop : '');
    const it = { id: uid(), name, qty: (qty || '').trim() || '1', shop: finalShop, done: false, fav: false, cat: cat || '' };
    if (it.cat) learnCat(it);
    if (selIdx >= 0) items.splice(selIdx + 1, 0, it); else items.push(it);
    selectedId = it.id;            // neu eingefügtes Element wird markiert
    saveItems(); saveSettings(); render();
  }

  function selectItem(id) {
    selectedId = (selectedId === id) ? null : id;  // erneutes Tippen hebt Auswahl auf
    saveSettings(); render();
  }

  function toggleDone(id) {
    const it = items.find(i => i.id === id);
    if (it) { it.done = !it.done; saveItems(); render(); }
  }

  function removeItem(id) {
    items = items.filter(i => i.id !== id);
    if (selectedId === id) selectedId = null;
    saveItems(); saveSettings(); render();
  }

  function clearDone() {
    const before = items.length;
    items = items.filter(i => !i.done);
    if (items.length === before) { toast('Keine erledigten Artikel'); return; }
    if (selectedId && !items.some(i => i.id === selectedId)) selectedId = null;
    saveItems(); saveSettings(); render();
    toast('Erledigte entfernt');
  }

  // --- Favoriten ---
  function favMatch(name, shop) {
    const n = name.trim().toLowerCase(), s = (shop || '').trim().toLowerCase();
    return f => f.name.trim().toLowerCase() === n && (f.shop || '').trim().toLowerCase() === s;
  }
  function toggleFav(id) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    it.fav = !it.fav;
    const idx = favorites.findIndex(favMatch(it.name, it.shop));
    if (it.fav) {
      if (idx === -1) favorites.push({ name: it.name, qty: it.qty, shop: it.shop });
      toast('Als Favorit gemerkt');
    } else if (idx !== -1) {
      favorites.splice(idx, 1);
    }
    saveItems(); saveFav(); render();
  }

  function addFavoriteToList(fav) {
    const selIdx = selectedId ? items.findIndex(i => i.id === selectedId) : -1;
    const it = { id: uid(), name: fav.name, qty: fav.qty || '1', shop: fav.shop || '', done: false, fav: true, cat: '' };
    if (selIdx >= 0) items.splice(selIdx + 1, 0, it); else items.push(it);
    selectedId = it.id;
    saveItems(); saveSettings(); render();
    return it;
  }

  function renderFavSheet() {
    favListEl.innerHTML = '';
    if (!favorites.length) {
      const li = document.createElement('li');
      li.className = 'fav-empty';
      li.textContent = 'Noch keine Favoriten. Tippe bei einem Eintrag auf ☆.';
      favListEl.appendChild(li);
      return;
    }
    const q = favFilter.trim().toLowerCase();
    const list = q ? favorites.filter(f => f.name.trim().toLowerCase().startsWith(q)) : favorites;
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'fav-empty';
      li.textContent = `Keine Favoriten mit „${favFilter.trim()}".`;
      favListEl.appendChild(li);
      return;
    }
    list.forEach((f) => {
      const li = document.createElement('li');
      li.className = 'fav-item';
      const name = document.createElement('span');
      name.className = 'fav-name';
      name.textContent = f.name + (f.shop ? ` · ${f.shop}` : '');
      if (f.qty) { const q2 = document.createElement('span'); q2.className = 'qty'; q2.textContent = '× ' + f.qty; name.appendChild(q2); }
      name.addEventListener('click', async () => {
        const it = addFavoriteToList(f);
        toast(`„${f.name}" hinzugefügt`);
        // Feature: Favorit ohne Geschäft -> Geschäft-Auswahl automatisch einblenden
        if (!f.shop) {
          const s = await openShopPicker('');
          if (s) { it.shop = s; saveItems(); render(); }
        }
      });
      const rm = document.createElement('button');
      rm.className = 'fav-rm'; rm.type = 'button'; rm.textContent = '🗑';
      rm.setAttribute('aria-label', 'Favorit löschen');
      rm.addEventListener('click', () => {
        const idx = favorites.indexOf(f);
        if (idx !== -1) favorites.splice(idx, 1);
        items.forEach(it => { if (favMatch(f.name, f.shop)(it)) it.fav = false; });
        saveFav(); saveItems(); renderFavSheet(); render();
      });
      li.append(name, rm);
      favListEl.appendChild(li);
    });
  }

  function openFav() {
    favFilter = '';
    if (favFilterInput) favFilterInput.value = '';
    renderFavSheet(); favSheet.hidden = false;
  }
  function closeFav() { favSheet.hidden = true; }

  // --- Drag & Drop (Touch + Maus via Pointer Events) ---
  // Der Eintrag folgt nur optisch dem Finger (transform); das DOM bleibt beim Ziehen unverändert.
  // Markierungen zeigen, in welche Gruppe und an welche Stelle er fällt. Gespeichert wird genau
  // einmal beim Loslassen. Bricht der Browser die Geste ab, wird nichts verändert.
  let dnd = null;      // laufender Eintrags-Zug
  let gdnd = null;     // laufender Gruppen-Zug
  let dropMarks = [];

  function autoScrollStep(y) {
    const top = 70, bottom = window.innerHeight - 130;   // unten: Platz für die Werkzeugleiste
    if (y < top) window.scrollBy(0, -Math.ceil((top - y) / 5));
    else if (y > bottom) window.scrollBy(0, Math.ceil((y - bottom) / 5));
  }
  function clearDropMarks() { dropMarks.forEach(([el, c]) => el.classList.remove(c)); dropMarks = []; }
  function addDropMark(el, c) { el.classList.add(c); dropMarks.push([el, c]); }

  function startItemDrag(ev, li, it, captureEl) {
    if (dnd || gdnd) return;
    dnd = { it, li, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, s0: window.scrollY, x: ev.clientX, y: ev.clientY, raf: 0, moved: false };
    li.classList.add('dragging');
    try { captureEl.setPointerCapture(ev.pointerId); } catch {}
    window.addEventListener('pointermove', onDndMove);
    window.addEventListener('pointerup', onDndEnd);
    window.addEventListener('pointercancel', onDndCancel);
    dndFrame();
  }
  function onDndMove(e) {
    if (!dnd || e.pointerId !== dnd.pid) return;
    dnd.x = e.clientX; dnd.y = e.clientY;
    if (Math.abs(e.clientX - dnd.x0) + Math.abs(e.clientY - dnd.y0) > 6) dnd.moved = true;
  }
  function dndFrame() {
    if (!dnd) return;
    const d = dnd;
    autoScrollStep(d.y);
    d.li.style.transform = `translate(${d.x - d.x0}px, ${d.y - d.y0 + (window.scrollY - d.s0)}px)`;
    const drop = computeDrop(d);
    clearDropMarks();
    if (drop && d.moved) {
      if (groupMode !== 'none') {
        addDropMark(drop.box, 'drop-target');
        if (drop.key !== groupKeyOf(d.it)) addDropMark(drop.box, 'drop-change');
      }
      if (drop.before) addDropMark(drop.before, 'drop-before');
      else if (drop.last) addDropMark(drop.last, 'drop-after');
    }
    d.raf = requestAnimationFrame(dndFrame);
  }
  // Wohin würde der Eintrag fallen? Gruppe = die, deren Bereich dem Finger am nächsten ist.
  function computeDrop(d) {
    let box = null, key = '';
    if (groupMode === 'none') box = listWrap;
    else {
      let best = Infinity;
      listWrap.querySelectorAll(':scope > .group').forEach(sec => {
        const r = sec.getBoundingClientRect();
        const dist = d.y < r.top ? r.top - d.y : (d.y > r.bottom ? d.y - r.bottom : 0);
        if (dist < best) { best = dist; box = sec; }
      });
      if (!box) return null;
      key = box.dataset.shopkey || '';
    }
    // Offene und erledigte Einträge bleiben getrennt (erledigte stehen immer hinten)
    const rows = [...box.querySelectorAll('.item')].filter(r => r !== d.li && r.classList.contains('done') === !!d.it.done);
    let before = null;
    for (const r of rows) { const rc = r.getBoundingClientRect(); if (d.y < rc.top + rc.height / 2) { before = r; break; } }
    return { box, key, before, last: before ? null : (rows[rows.length - 1] || null) };
  }
  function endDnd() {
    const d = dnd; if (!d) return null;
    cancelAnimationFrame(d.raf);
    window.removeEventListener('pointermove', onDndMove);
    window.removeEventListener('pointerup', onDndEnd);
    window.removeEventListener('pointercancel', onDndCancel);
    d.li.classList.remove('dragging'); d.li.style.transform = '';
    clearDropMarks();
    dnd = null;
    if (d.moved) suppressUntil = Date.now() + 350;   // kein „Markieren“-Klick direkt nach dem Ziehen
    return d;
  }
  function onDndEnd(e) {
    if (!dnd || e.pointerId !== dnd.pid) return;
    const d = dnd;
    d.x = e.clientX; d.y = e.clientY;
    const drop = computeDrop(d);            // Ziel genau an der Loslass-Position
    endDnd();
    if (d.moved && drop) applyDrop(d.it, drop);
  }
  function onDndCancel(e) {
    if (!dnd || e.pointerId !== dnd.pid) return;
    endDnd();                                // Abbruch durch den Browser: nichts verändern
  }
  function applyDrop(it, drop) {
    const from = items.indexOf(it);
    if (from < 0) return;
    let msg = '';
    if (groupMode === 'cat' && drop.key !== catOf(it)) {
      it.cat = drop.key; learnCat(it);
      msg = `Kategorie „${drop.key}“ gemerkt`;
    } else if (groupMode === 'shop' && drop.key !== (it.shop || '')) {
      it.shop = drop.key;
      msg = drop.key ? `Geschäft „${drop.key}“` : 'Ohne Geschäft';
    }
    items.splice(from, 1);
    let at = items.length;
    const inBox = (i) => groupMode === 'none' || groupKeyOf(i) === drop.key;
    if (drop.before) {
      const ref = items.find(i => i.id === drop.before.dataset.id);
      if (ref) at = items.indexOf(ref);
    } else {                                 // ans Ende der Gruppe: hinter den letzten passenden Eintrag
      let last = -1;
      items.forEach((i, ix) => { if (inBox(i) && !!i.done === !!it.done) last = ix; });
      if (last < 0) items.forEach((i, ix) => { if (inBox(i)) last = ix; });
      if (last >= 0) at = last + 1;
    }
    items.splice(at, 0, it);
    // Eingeklappte Zielgruppe aufklappen, sonst wäre der Eintrag danach scheinbar verschwunden
    if (groupMode !== 'none') {
      const cid = groupMode === 'cat' ? 'cat:' + drop.key : drop.key;
      if (collapsed.has(cid)) { collapsed.delete(cid); saveSettings(); }
    }
    saveItems(); render();
    if (msg) toast(msg);
  }
  function attachDrag(handle, li, it) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      startItemDrag(e, li, it, handle);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (dnd) endDnd(); if (gdnd) endGdnd(); }
  });

  // Gruppen-Reihenfolge per Zug an der Überschrift (nur bei „Nach Geschäft“)
  function attachGroupDrag(handle, section, key) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || dnd || gdnd) return;
      e.preventDefault(); e.stopPropagation();
      gdnd = { sec: section, key, pid: e.pointerId, x0: e.clientX, y0: e.clientY, s0: window.scrollY, y: e.clientY, raf: 0, moved: false };
      section.classList.add('gdragging');
      try { handle.setPointerCapture(e.pointerId); } catch {}
      window.addEventListener('pointermove', onGMove);
      window.addEventListener('pointerup', onGEnd);
      window.addEventListener('pointercancel', onGCancel);
      gFrame();
    });
  }
  function gTarget(d) {
    const others = [...listWrap.querySelectorAll(':scope > .group')].filter(sec => sec !== d.sec);
    for (const sec of others) { const r = sec.getBoundingClientRect(); if (d.y < r.top + r.height / 2) return { before: sec, others }; }
    return { before: null, others };
  }
  function onGMove(e) {
    if (!gdnd || e.pointerId !== gdnd.pid) return;
    gdnd.y = e.clientY;
    if (Math.abs(e.clientY - gdnd.y0) > 6) gdnd.moved = true;
  }
  function gFrame() {
    if (!gdnd) return;
    const d = gdnd;
    autoScrollStep(d.y);
    d.sec.style.transform = `translateY(${d.y - d.y0 + (window.scrollY - d.s0)}px)`;
    clearDropMarks();
    const t = gTarget(d);
    if (!d.moved) { /* noch nicht bewegt: keine Markierung */ }
    else if (t.before) addDropMark(t.before, 'gdrop-before');
    else if (t.others.length) addDropMark(t.others[t.others.length - 1], 'gdrop-after');
    d.raf = requestAnimationFrame(gFrame);
  }
  function endGdnd() {
    const d = gdnd; if (!d) return null;
    cancelAnimationFrame(d.raf);
    window.removeEventListener('pointermove', onGMove);
    window.removeEventListener('pointerup', onGEnd);
    window.removeEventListener('pointercancel', onGCancel);
    d.sec.classList.remove('gdragging'); d.sec.style.transform = '';
    clearDropMarks();
    gdnd = null;
    return d;
  }
  function onGEnd(e) {
    if (!gdnd || e.pointerId !== gdnd.pid) return;
    const d = gdnd; d.y = e.clientY;
    const t = gTarget(d);
    endGdnd();
    if (!d.moved) return;
    const seq = t.others.map(sec => sec.dataset.shopkey);
    const at = t.before ? seq.indexOf(t.before.dataset.shopkey) : seq.length;
    seq.splice(at, 0, d.key);
    shopOrder = [...seq, ...shopOrder.filter(k => !seq.includes(k))];   // merken
    saveSettings(); render();
  }
  function onGCancel(e) {
    if (!gdnd || e.pointerId !== gdnd.pid) return;
    endGdnd();
  }

  // --- Eintrag auswählen / bearbeiten ---
  // Einfacher Klick: markieren · markierte Zeile an der Beschriftung ziehen: verschieben
  // Doppelklick (Maus) oder langes Berühren (Touch): im Formular bearbeiten
  function attachLabel(label, it) {
    label.addEventListener('dblclick', () => loadForEdit(it.id));
    let timer = null, pend = null, start = null;
    const cancelTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };
    // Wartet bei einer markierten Zeile darauf, dass die Bewegung die Schwelle überschreitet.
    // Auf Fenster-Ebene, damit auch eine schnelle Mausbewegung aus der Zeile heraus ankommt.
    const stopPend = () => {
      cancelTimer(); pend = null;
      window.removeEventListener('pointermove', onPendMove);
      window.removeEventListener('pointerup', stopPend);
      window.removeEventListener('pointercancel', stopPend);
    };
    const onPendMove = (e) => {
      if (!pend || e.pointerId !== pend.pid) return;
      if (Math.abs(e.clientX - pend.x) + Math.abs(e.clientY - pend.y) <= 8) return;
      const p0 = pend;
      stopPend();
      const li = label.closest('.item');
      if (li) startItemDrag({ pointerId: p0.pid, clientX: p0.x, clientY: p0.y }, li, it, label);
    };
    label.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      stopPend();
      if (it.id === selectedId) {
        pend = { pid: e.pointerId, x: e.clientX, y: e.clientY };
        window.addEventListener('pointermove', onPendMove);
        window.addEventListener('pointerup', stopPend);
        window.addEventListener('pointercancel', stopPend);
      }
      if (e.pointerType === 'mouse') return;   // Maus bearbeitet per Doppelklick
      start = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => { timer = null; stopPend(); suppressUntil = Date.now() + 600; loadForEdit(it.id); }, 500);
    });
    label.addEventListener('pointermove', (e) => {
      if (timer && start && (Math.abs(e.clientX - start.x) > 10 || Math.abs(e.clientY - start.y) > 10)) cancelTimer();
    });
    label.addEventListener('pointerup', cancelTimer);
    label.addEventListener('pointercancel', cancelTimer);
    label.addEventListener('contextmenu', (e) => e.preventDefault());
    label.addEventListener('click', (e) => {
      if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); return; }
      selectItem(it.id);
    });
  }

  // Bearbeiten ändert den Eintrag an Ort und Stelle: er bleibt in der Liste (markiert),
  // behält Position, Erledigt-Status und Favorit. Abbrechen ändert nichts.
  const editCancelRow = document.getElementById('edit-cancel-row');
  function loadForEdit(id) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    if (editId === null) editPrevShop = formShop;
    editId = id;
    itemInput.value = it.name;
    qtyInput.value = it.qty || '1';
    formShop = it.shop || ''; updateShopField();
    formCat = explicitCat(it); catTouched = false;
    form.classList.add('editing');
    editCancelRow.hidden = false;
    btnAdd.textContent = '✓';
    btnAdd.setAttribute('aria-label', 'Änderung übernehmen');
    updateCatField();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    itemInput.focus();
    try { itemInput.setSelectionRange(0, itemInput.value.length); } catch {}
    toast('Eintrag geladen – ändern und mit ✓ übernehmen');
  }

  function endEdit() {
    editId = null;
    form.classList.remove('editing');
    editCancelRow.hidden = true;
    btnAdd.textContent = '＋';
    btnAdd.setAttribute('aria-label', 'Hinzufügen');
  }
  // Bearbeiten abbrechen: Formular leeren, Eintrag bleibt unverändert in der Liste
  function cancelEdit(silent) {
    if (editId === null) return;
    endEdit();
    formShop = editPrevShop; updateShopField();
    itemInput.value = ''; qtyInput.value = '1';
    resetCatField();
    if (!silent) render();
  }

  // --- CSV ---
  function csvEscape(v) {
    const s = String(v ?? '');
    return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV() {
    const rows = [['Artikel', 'Menge', 'Geschäft', 'Erledigt', 'Favorit', 'Kategorie']];
    for (const it of items) rows.push([it.name, it.qty, it.shop, it.done ? 'ja' : 'nein', it.fav ? 'ja' : 'nein', catOf(it)]);
    return '﻿' + rows.map(r => r.map(csvEscape).join(',')).join('\r\n');
  }
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const rows = []; let row = [], field = '', inQuotes = false;
    const firstLine = text.split(/\r?\n/, 1)[0] || '';
    const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
        else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === delim) { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c === '\r') { /* skip */ }
      else field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function truthy(v) { return ['ja', 'yes', 'true', '1', 'x', 'erledigt'].includes((v || '').trim().toLowerCase()); }

  function mergeImportedFavorites(imported) {
    let added = false;
    imported.forEach(it => {
      if (it.fav && favorites.findIndex(favMatch(it.name, it.shop)) === -1) {
        favorites.push({ name: it.name, qty: it.qty, shop: it.shop }); added = true;
      }
    });
    if (added) saveFav();
  }

  async function importCSV(text, suggestedName) {
    const rows = parseCSV(text).filter(r => r.some(c => c.trim() !== ''));
    if (!rows.length) { toast('Datei ist leer'); return; }

    // Spalten anhand der Kopfzeile zuordnen
    let start = 0, col = { name: 0, qty: 1, shop: 2, done: 3, fav: 4, cat: -1 };
    const head = rows[0].map(c => c.trim().toLowerCase());
    const find = (...names) => head.findIndex(h => names.includes(h));
    if (head.some(h => ['artikel', 'name', 'menge', 'geschäft', 'geschaeft', 'erledigt', 'kategorie'].includes(h))) {
      start = 1;
      const map = { name: find('artikel', 'name'), qty: find('menge', 'anzahl'), shop: find('geschäft', 'geschaeft', 'laden', 'markt'), done: find('erledigt', 'done'), fav: find('favorit', 'favourite', 'favorite', 'star'), cat: find('kategorie', 'category') };
      col = { name: map.name < 0 ? 0 : map.name, qty: map.qty, shop: map.shop, done: map.done, fav: map.fav, cat: map.cat };
    }

    const imported = [];
    for (let i = start; i < rows.length; i++) {
      const r = rows[i];
      const name = (r[col.name] || '').trim();
      if (!name) continue;
      imported.push({
        id: uid(), name,
        qty: col.qty >= 0 ? (r[col.qty] || '').trim() : '',
        shop: col.shop >= 0 ? (r[col.shop] || '').trim() : '',
        done: col.done >= 0 ? truthy(r[col.done]) : false,
        fav: col.fav >= 0 ? truthy(r[col.fav]) : false,
        cat: col.cat >= 0 ? ((categories.find(c => normText(c.name) === normText(r[col.cat])) || {}).name || '') : ''
      });
    }
    if (!imported.length) { toast('Keine Artikel gefunden'); return; }

    const choice = await openDialog({
      title: 'Importieren',
      message: `${imported.length} Artikel gefunden. Wohin sollen sie?`,
      buttons: [
        { label: 'Abbrechen', value: 'cancel' },
        { label: 'Anhängen', value: 'append' },
        { label: 'Ersetzen', value: 'replace', danger: true },
        { label: 'Neue Liste', value: 'new', primary: true }
      ]
    });
    if (!choice || choice === 'cancel') return;

    if (choice === 'new') {
      const name = await dialogPrompt('Name der neuen Liste', suggestedName || 'Importierte Liste', 'Importieren');
      if (name == null) return;                 // Abbruch -> nichts ändern
      mergeImportedFavorites(imported);
      newList(name, imported);
      toast(`Neue Liste „${activeList().name}" mit ${imported.length} Artikeln`);
      return;
    }

    mergeImportedFavorites(imported);
    items = (choice === 'replace' || items.length === 0) ? imported : items.concat(imported);
    selectedId = null;
    saveItems(); saveSettings(); render();
    toast(`${imported.length} Artikel importiert`);
  }

  function filename() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `einkaufsliste_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.csv`;
  }
  function downloadCSV() {
    const blob = new Blob([toCSV()], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('CSV exportiert');
  }

  async function shareList() {
    if (!items.length) { toast('Liste ist leer'); return; }
    const file = new File([toCSV()], filename(), { type: 'text/csv' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Einkaufsliste', text: 'Meine Einkaufsliste (CSV) – in der Einkaufslisten-App importieren.' });
        return;
      } catch (err) { if (err && err.name === 'AbortError') return; }
    }
    const textList = items.map(i => `${i.done ? '✅' : '⬜'} ${i.name}${i.qty ? ' × ' + i.qty : ''}${i.shop ? ' (' + i.shop + ')' : ''}`).join('\n');
    downloadCSV();
    window.open('https://wa.me/?text=' + encodeURIComponent('🛒 Einkaufsliste:\n' + textList), '_blank');
    toast('CSV gespeichert – Text an WhatsApp');
  }

  // --- Toast ---
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // --- Events ---
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (editId !== null) {
      const name = itemInput.value.trim();
      if (!name) return;   // ohne Namen nicht übernehmen
      const it = items.find(i => i.id === editId);
      if (it) {
        const oldName = it.name, oldShop = it.shop;
        it.name = name; it.qty = qtyInput.value.trim() || '1'; it.shop = formShop; it.cat = formCat;
        if (it.fav) {   // Favoriten-Eintrag mitführen
          const fi = favorites.findIndex(favMatch(oldName, oldShop));
          if (fi !== -1) { favorites[fi] = { name: it.name, qty: it.qty, shop: it.shop }; saveFav(); }
        }
        if (catTouched) { if (it.cat) learnCat(it); else forgetCat(name); }
        selectedId = it.id;
      }
      endEdit();
      saveItems(); saveSettings(); render();
    } else {
      addItem(itemInput.value, qtyInput.value, formShop, formCat);
    }
    itemInput.value = ''; qtyInput.value = '1';
    resetCatField();
    itemInput.focus();
  });

  document.getElementById('btn-cancel-edit').addEventListener('click', () => { cancelEdit(); itemInput.focus(); });
  itemInput.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editId !== null) { e.preventDefault(); cancelEdit(); } });

  function syncGroupButtons() {
    btnGroup.classList.toggle('active', groupMode === 'shop');
    btnCat.classList.toggle('active', groupMode === 'cat');
  }
  function toggleGroupMode(mode) {
    groupMode = groupMode === mode ? 'none' : mode;   // erneutes Tippen schaltet die Gruppierung aus
    syncGroupButtons(); saveSettings(); render();
  }
  btnGroup.addEventListener('click', () => toggleGroupMode('shop'));
  btnCat.addEventListener('click', () => toggleGroupMode('cat'));
  syncGroupButtons();

  // Kategorien verwalten
  document.getElementById('btn-cat-edit').addEventListener('click', openCatSheet);
  catSheet.querySelectorAll('[data-cat-close]').forEach(el => el.addEventListener('click', closeCatSheet));
  document.getElementById('cat-new').addEventListener('click', () => startCatEdit(-1));
  document.getElementById('cat-reset').addEventListener('click', resetCategories);
  document.getElementById('cat-forget').addEventListener('click', resetLearned);
  document.getElementById('cat-ed-cancel').addEventListener('click', () => { catEditIndex = null; renderCatSheet(); });
  catEdDelete.addEventListener('click', () => deleteCategoryAt(catEditIndex));
  catEditor.addEventListener('submit', (e) => { e.preventDefault(); saveCatEdit(); });

  document.getElementById('btn-fav').addEventListener('click', openFav);
  const favAutoload = document.getElementById('fav-autoload');
  favAutoload.checked = autoloadFav;
  favAutoload.addEventListener('change', () => {
    autoloadFav = favAutoload.checked;
    if (autoloadFav && items.length === 0 && favorites.length) {
      loadFavoritesIntoList(); saveItems();
      render(); renderFavSheet();
      toast('Autoload an – Favoriten geladen');
    } else {
      toast(autoloadFav ? 'Autoload eingeschaltet' : 'Autoload ausgeschaltet');
    }
    saveSettings();
  });
  document.getElementById('fav-add-all').addEventListener('click', () => {
    if (!favorites.length) { toast('Keine Favoriten vorhanden'); return; }
    favorites.forEach(f => addFavoriteToList(f));
    closeFav(); toast(`${favorites.length} Favoriten hinzugefügt`);
  });
  favSheet.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeFav));
  favFilterInput.addEventListener('input', () => { favFilter = favFilterInput.value; renderFavSheet(); });

  // Geschäft-Auswahl
  shopField.addEventListener('click', async () => {
    const s = await openShopPicker(formShop);
    if (s != null) { formShop = s; updateShopField(); }
  });
  shopNewForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = addShop(shopNewInput.value);
    if (!name) return;
    closeShopPicker(name);
  });
  // Kategorie-Auswahl
  catField.addEventListener('click', async () => {
    const v = await openCatPicker(formCat, autoCatLabel(itemInput.value));
    if (v === null) return;
    formCat = v; catTouched = true; updateCatField();
  });
  itemInput.addEventListener('input', updateCatField);
  catPickSheet.querySelectorAll('[data-cat-pick-close]').forEach(el => el.addEventListener('click', () => closeCatPicker(null)));
  document.getElementById('cat-pick-manage').addEventListener('click', () => { closeCatPicker(null); openCatSheet(); });
  shopSheet.querySelectorAll('[data-shop-close]').forEach(el => el.addEventListener('click', () => closeShopPicker(null)));

  document.getElementById('btn-share').addEventListener('click', shareList);
  document.getElementById('btn-export').addEventListener('click', downloadCSV);
  document.getElementById('btn-clear-done').addEventListener('click', clearDone);
  document.getElementById('btn-import').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const suggested = file.name.replace(/\.csv$/i, '');
    const reader = new FileReader();
    reader.onload = () => importCSV(String(reader.result || ''), suggested);
    reader.onerror = () => toast('Datei konnte nicht gelesen werden');
    reader.readAsText(file, 'utf-8');
    fileInput.value = '';
  });

  // Listen-Bedienelemente
  listSelect.addEventListener('change', () => switchList(listSelect.value));
  document.getElementById('list-new').addEventListener('click', promptNewList);
  document.getElementById('list-rename').addEventListener('click', renameList);
  document.getElementById('list-delete').addEventListener('click', deleteList);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => {}));
  }

  // Autoload beim Start: leere Liste mit Favoriten vorbelegen
  if (autoloadFav && items.length === 0 && favorites.length) {
    loadFavoritesIntoList();
    saveItems();
  }

  persistLists();   // migrierten/aktuellen Stand sichern
  renderListBar();
  updateShopField();
  updateCatField();
  render();
})();
