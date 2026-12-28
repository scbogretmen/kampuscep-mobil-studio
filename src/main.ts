import './style.css';
import { COMPONENT_PALETTE, isContainerType } from './palette';
import {
  createRuntimeState,
  exportStandaloneHtml,
  generateJsPreview,
  generatePythonPreview,
  getScreenPropsMap,
  getTinyDbEntries,
  pushLog,
  TINYDB_PREFIX,
  triggerEvent,
  type RuntimeCallbacks,
  type RuntimeState,
} from './runtime';
import { kurRehber } from './rehber';
import { STARTER_TEMPLATES } from './templates';
import {
  migrateProject,
  type ComponentInstance,
  type ComponentType,
  type EventHatBlock,
  type EventTypeName,
  type PaletteGroup,
  type ScreenDef,
  type StatementBlock,
  type StudioProject,
} from './types';
import { renderBlocksWorkspace, resolveTargetBody } from './ui/blocksView';
import { renderPhoneScreen } from './ui/phoneRenderer';

const STORAGE_KEY = 'kampuscep_mobil_studio_project_v2';
const LEGACY_STORAGE_KEY = 'kampuscep_mobil_studio_project_v1';
const THEME_KEY = 'kampuscep_studio_theme';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 7)}`;
}

function loadInitialProject(): StudioProject {
  try {
    const raw2 = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw2) {
      const migrated = migrateProject(JSON.parse(raw2));
      if (migrated) return migrated;
    }
  } catch {
    // ignore
  }
  return structuredClone(STARTER_TEMPLATES[1].project);
}

// Restore saved theme
try {
  if (localStorage.getItem(THEME_KEY) === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
} catch {
  // ignore
}

let project: StudioProject = loadInitialProject();
let activeTab: 'designer' | 'blocks' | 'code' = 'designer';
let codeLang: 'js' | 'python' = 'js';
let leftSubTab: 'palette' | 'tree' = 'palette';
let paletteQuery = '';
let drawerQuery = '';
let debugTab: 'console' | 'vars' | 'tinydb' = 'console';
let deviceSize: 'sm' | 'md' | 'lg' = 'md';

function activeScreen(): ScreenDef {
  return project.screens.find((s) => s.id === project.activeScreenId) || project.screens[0];
}

let selectedCompId: string = activeScreen().components[0]?.id || '';
let selectedHatId: string = activeScreen().events[0]?.id || '';
let targetPath = 'root';
let runtime: RuntimeState = createRuntimeState(project);
let testWindowOpen = false;
let clockInterval: number | null = null;
let rehber: ReturnType<typeof kurRehber> | null = null;
const clockLastTick: Record<string, number> = {};

// Undo / Redo History
const history: string[] = [JSON.stringify(project)];
let historyIdx = 0;

function commitHistory() {
  const snap = JSON.stringify(project);
  if (history[historyIdx] === snap) return;
  history.splice(historyIdx + 1);
  history.push(snap);
  if (history.length > 40) history.shift();
  else historyIdx++;
  saveProject();
}

function saveProject() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // ignore
  }
}

function undo() {
  if (historyIdx <= 0) return;
  historyIdx--;
  const parsed = migrateProject(JSON.parse(history[historyIdx]));
  if (parsed) {
    project = parsed;
    saveProject();
    resetRuntime();
    renderAll();
  }
}

function redo() {
  if (historyIdx >= history.length - 1) return;
  historyIdx++;
  const parsed = migrateProject(JSON.parse(history[historyIdx]));
  if (parsed) {
    project = parsed;
    saveProject();
    resetRuntime();
    renderAll();
  }
}

const runtimeCallbacks: RuntimeCallbacks = {
  onUpdate: () => {
    refreshRunners();
  },
};

function resetRuntime() {
  runtime = createRuntimeState(project);
  const sc = activeScreen();
  runtime.currentScreenId = sc.id;
  triggerEvent(project, sc.id, 'Initialize', runtime, runtimeCallbacks);
}

function startClockLoop() {
  if (clockInterval) window.clearInterval(clockInterval);
  clockInterval = window.setInterval(() => {
    const sc = project.screens.find((s) => s.id === runtime.currentScreenId);
    if (!sc) return;
    const now = Date.now();
    const map = getScreenPropsMap(runtime, sc.id);
    let ticked = false;
    for (const c of sc.components) {
      if (c.type === 'Clock' && map[c.id]?.timerEnabled) {
        const interval = Math.max(150, map[c.id].intervalMs || 1000);
        const last = clockLastTick[c.id] || 0;
        if (now - last >= interval) {
          clockLastTick[c.id] = now;
          triggerEvent(project, c.id, 'Timer', runtime, runtimeCallbacks);
          ticked = true;
        }
      }
    }
    if (ticked) refreshRunners();
  }, 150);
}

function nextComponentId(type: ComponentType): string {
  const spec = COMPONENT_PALETTE.find((p) => p.type === type);
  const pfx = spec?.prefix || 'comp';
  const sc = activeScreen();
  let i = 1;
  while (sc.components.some((c) => c.id === `${pfx}${i}`)) i += 1;
  return `${pfx}${i}`;
}

function addComponent(type: ComponentType) {
  const spec = COMPONENT_PALETTE.find((p) => p.type === type);
  if (!spec) return;
  const sc = activeScreen();
  const id = nextComponentId(type);
  const comp: ComponentInstance = {
    id,
    type,
    visible: spec.visible,
    props: { ...spec.defaultProps },
  };
  sc.components.push(comp);
  selectedCompId = id;
  commitHistory();
  resetRuntime();
  renderAll();
}

function renderPaletteInto(palMount: HTMLElement) {
  palMount.innerHTML = '';
  const search = document.createElement('input');
  search.className = 'palette-search';
  search.placeholder = 'Bileşen ara (36 adet)...';
  search.value = paletteQuery;
  search.oninput = () => {
    paletteQuery = search.value;
    renderPaletteItems(listWrap);
  };
  palMount.appendChild(search);

  const listWrap = document.createElement('div');
  palMount.appendChild(listWrap);
  renderPaletteItems(listWrap);
}

function renderPaletteItems(container: HTMLElement) {
  container.innerHTML = '';
  const q = paletteQuery.trim().toLowerCase();
  const groups: PaletteGroup[] = [
    'Yerleşim',
    'Arayüz',
    'Giriş & Seçim',
    'Grafik, Çizim & Web',
    'Sensör, Medya & Veri',
  ];
  for (const g of groups) {
    const items = COMPONENT_PALETTE.filter(
      (x) =>
        x.group === g &&
        (!q || x.labelTr.toLowerCase().includes(q) || x.labelEn.toLowerCase().includes(q) || x.type.toLowerCase().includes(q))
    );
    if (!items.length) continue;
    const gt = document.createElement('div');
    gt.className = 'palette-group-title';
    gt.textContent = g;
    container.appendChild(gt);
    for (const item of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'palette-btn';
      b.innerHTML = `<span>${item.icon}</span><span>${item.labelTr}</span><span class="palette-en">${item.labelEn}</span>`;
      b.onclick = () => addComponent(item.type);
      container.appendChild(b);
    }
  }
}

function renderComponentTree(mount: HTMLElement) {
  const sc = activeScreen();
  mount.innerHTML = `<div class="palette-group-title">${esc(sc.id)} Hiyerarşisi</div>`;

  const renderNode = (comp: ComponentInstance, depth: number) => {
    const row = document.createElement('div');
    row.className = `comp-tree-item ${comp.id === selectedCompId ? 'selected' : ''}`;
    row.style.paddingLeft = `${8 + depth * 14}px`;
    const spec = COMPONENT_PALETTE.find((x) => x.type === comp.type);
    row.innerHTML = `<span>${spec?.icon || '•'}</span><strong>${esc(comp.id)}</strong><span class="palette-en">${comp.type}</span>`;
    row.onclick = () => {
      selectedCompId = comp.id;
      renderAll();
    };
    mount.appendChild(row);
    for (const ch of sc.components.filter((x) => x.parentId === comp.id)) {
      renderNode(ch, depth + 1);
    }
  };

  for (const root of sc.components.filter((c) => !c.parentId || !sc.components.some((p) => p.id === c.parentId))) {
    renderNode(root, 0);
  }
}

function refreshDesignerStage() {
  const sc = activeScreen();
  const itemsMount = document.getElementById('designItemsMount');
  const stageScreen = document.getElementById('designScreenBox');
  const stageBar = document.getElementById('designPhoneBar');
  if (stageScreen) stageScreen.style.background = sc.bgColor;
  if (stageBar) {
    stageBar.style.background = sc.accentColor;
    const titleSpan = stageBar.querySelector('[data-scr-title]');
    if (titleSpan) titleSpan.textContent = sc.title;
  }
  if (itemsMount) {
    const previewMap: Record<string, ComponentInstance['props']> = {};
    sc.components.forEach((c) => { previewMap[c.id] = c.props; });
    renderPhoneScreen(itemsMount, {
      project,
      screen: sc,
      propsMap: previewMap,
      interactive: false,
      selectedCompId,
      onSelectComp: (id) => { selectedCompId = id; renderAll(); },
      onMoveComp: (id, dir) => {
        const idx = sc.components.findIndex((c) => c.id === id);
        const nxt = idx + dir;
        if (idx >= 0 && nxt >= 0 && nxt < sc.components.length) {
          [sc.components[idx], sc.components[nxt]] = [sc.components[nxt], sc.components[idx]];
          commitHistory();
          renderAll();
        }
      },
      onDuplicateComp: (id) => {
        const orig = sc.components.find((c) => c.id === id);
        if (!orig) return;
        const copyId = nextComponentId(orig.type);
        sc.components.push({ ...structuredClone(orig), id: copyId });
        selectedCompId = copyId;
        commitHistory();
        resetRuntime();
        renderAll();
      },
      onDeleteComp: (id) => {
        sc.components = sc.components
          .filter((c) => c.id !== id)
          .map((c) => (c.parentId === id ? { ...c, parentId: undefined } : c));
        selectedCompId = sc.components[0]?.id || '';
        commitHistory();
        resetRuntime();
        renderAll();
      },
      onReorderDrag: (dragId, targetId) => {
        const fromIdx = sc.components.findIndex((c) => c.id === dragId);
        const toIdx = sc.components.findIndex((c) => c.id === targetId);
        if (fromIdx < 0 || toIdx < 0) return;
        const [moved] = sc.components.splice(fromIdx, 1);
        sc.components.splice(toIdx, 0, moved);
        commitHistory();
        renderAll();
      },
    });
  }

  const nvMount = document.getElementById('nvMount');
  if (nvMount) {
    const nvs = sc.components.filter((c) => !c.visible);
    if (!nvs.length) {
      nvMount.innerHTML = '<span style="font-size:0.74rem;color:var(--text-muted);">Henüz görünmeyen bileşen yok.</span>';
    } else {
      nvMount.innerHTML = '';
      nvs.forEach((nv) => {
        const spec = COMPONENT_PALETTE.find((x) => x.type === nv.type);
        const ch = document.createElement('span');
        ch.className = `nv-chip ${nv.id === selectedCompId ? 'selected' : ''}`;
        ch.textContent = `${spec?.icon || '⚙️'} ${nv.id}`;
        ch.onclick = () => { selectedCompId = nv.id; renderAll(); };
        nvMount.appendChild(ch);
      });
    }
  }
}

function renderRunnerMount(mount: HTMLElement | null) {
  if (!mount) return;
  const runScreen = project.screens.find((s) => s.id === runtime.currentScreenId) || activeScreen();
  const widthPx = deviceSize === 'sm' ? '290px' : deviceSize === 'lg' ? '380px' : '330px';

  let sensorSheetHtml = '';
  if (runtime.pendingSensor) {
    const ps = runtime.pendingSensor;
    if (ps.kind === 'qr') {
      sensorSheetHtml = `
        <div class="sensor-overlay">
          <div style="font-weight:700;margin-bottom:6px;">📷 QR / Barkod Okuyucu (${esc(ps.targetId)})</div>
          <input id="simQrInput" class="prop-input" value="Atölye-B-104 (3D Yazıcı)" />
          <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;">
            <button type="button" class="hdr-btn" style="color:var(--text-main);" data-qr-preset="Atölye-A-101">A-101</button>
            <button type="button" class="hdr-btn" style="color:var(--text-main);" data-qr-preset="Robotik-Kit-04">Robotik-04</button>
            <button type="button" class="hdr-btn primary" id="simQrConfirm">✓ Okut</button>
            <button type="button" class="hdr-btn" style="color:var(--text-main);" id="simSensorCancel">İptal</button>
          </div>
        </div>`;
    } else if (ps.kind === 'speech') {
      sensorSheetHtml = `
        <div class="sensor-overlay">
          <div style="font-weight:700;margin-bottom:6px;">🎤 Ses Tanıma (${esc(ps.targetId)})</div>
          <input id="simSpeechInput" class="prop-input" value="Yarın C# sınavı için tekrar yap" />
          <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;">
            <button type="button" class="hdr-btn amber" id="simMicReal">🎙️ Mikrofonu Dinle</button>
            <button type="button" class="hdr-btn primary" id="simSpeechConfirm">✓ Gönder</button>
            <button type="button" class="hdr-btn" style="color:var(--text-main);" id="simSensorCancel">İptal</button>
          </div>
        </div>`;
    } else if (ps.kind === 'camera') {
      sensorSheetHtml = `
        <div class="sensor-overlay">
          <div style="font-weight:700;margin-bottom:6px;">📸 Kamera (${esc(ps.targetId)})</div>
          <input id="simCamFile" type="file" accept="image/*" class="prop-input" />
          <div style="display:flex;gap:4px;margin-top:6px;">
            <button type="button" class="hdr-btn primary" id="simCamSample">🖼 Örnek Fotoğraf Kullan</button>
            <button type="button" class="hdr-btn" style="color:var(--text-main);" id="simSensorCancel">İptal</button>
          </div>
        </div>`;
    } else if (ps.kind === 'location') {
      sensorSheetHtml = `
        <div class="sensor-overlay">
          <div style="font-weight:700;margin-bottom:6px;">📍 Konum / GPS (${esc(ps.targetId)})</div>
          <div style="display:flex;gap:4px;">
            <input id="simLat" type="number" step="0.001" class="prop-input" value="39.9255" />
            <input id="simLng" type="number" step="0.001" class="prop-input" value="32.8663" />
          </div>
          <div style="display:flex;gap:4px;margin-top:6px;">
            <button type="button" class="hdr-btn amber" id="simGpsReal">🛰 Tarayıcı GPS</button>
            <button type="button" class="hdr-btn primary" id="simLocConfirm">✓ Uygula</button>
            <button type="button" class="hdr-btn" style="color:var(--text-main);" id="simSensorCancel">İptal</button>
          </div>
        </div>`;
    }
  }

  let debugContentHtml = '';
  if (debugTab === 'console') {
    debugContentHtml = runtime.logs
      .slice(0, 18)
      .map((l) => `<div class="log-row log-${l.level}"><span>[${l.time}]</span> ${esc(l.text)}</div>`)
      .join('');
  } else if (debugTab === 'vars') {
    const entries = Object.entries(runtime.variables);
    debugContentHtml = entries.length
      ? entries.map(([k, v]) => `<div class="dbg-kv"><strong>${esc(k)}</strong><span>${esc(v)}</span></div>`).join('')
      : '<div style="opacity:0.7;">Global değişken tanımlanmadı.</div>';
  } else {
    const tdbs = getTinyDbEntries(project.name);
    debugContentHtml = tdbs.length
      ? tdbs
          .map(
            (e) => `<div class="dbg-kv"><strong>${esc(e.tag)}</strong><span>${esc(e.value)}</span><button type="button" data-del-tdb="${esc(e.key)}" class="mini-tdb-del">✕</button></div>`
          )
          .join('')
      : '<div style="opacity:0.7;">Bu proje için TinyDB kaydı yok.</div>';
  }

  mount.innerHTML = `
    <div class="runner-phone ${runtime.shaking ? 'phone-shake' : ''}" style="max-width:${widthPx};">
      <div class="runner-screen" style="background:${runScreen.bgColor};position:relative;">
        <div class="phone-appbar" style="background:${runScreen.accentColor};">
          <span>${esc(runScreen.title)}</span>
          <span style="font-size:0.68rem;opacity:0.88;">${esc(runScreen.id)}</span>
        </div>
        <div class="design-items" data-live-items></div>
        ${runtime.toast ? `<div class="phone-toast"><span>🔔 ${esc(runtime.toast)}</span><button type="button" data-clr-toast>✕</button></div>` : ''}
        ${runtime.dialog ? `<div class="phone-dialog"><div><strong>${esc(runtime.dialog.title)}</strong><p>${esc(runtime.dialog.message)}</p><button type="button" data-clr-dlg class="hdr-btn primary">Tamam</button></div></div>` : ''}
        ${sensorSheetHtml}
      </div>
    </div>

    <div class="sensor-bar">
      <button type="button" class="sensor-btn" data-sim="shake" title="İvmeölçer Shaking tetikle">📳 Salla</button>
      <button type="button" class="sensor-btn" data-sim="qr" title="QR Kod simüle et">📷 QR</button>
      <button type="button" class="sensor-btn" data-sim="speech" title="Ses komutu simüle et">🎤 Ses</button>
      <button type="button" class="sensor-btn" data-sim="loc" title="GPS konumu simüle et">📍 GPS</button>
    </div>

    <div class="debugger-box">
      <div class="debugger-tabs">
        <button type="button" class="dbg-tab ${debugTab === 'console' ? 'active' : ''}" data-dbg="console">📜 Konsol (${runtime.logs.length})</button>
        <button type="button" class="dbg-tab ${debugTab === 'vars' ? 'active' : ''}" data-dbg="vars">📦 Değişkenler</button>
        <button type="button" class="dbg-tab ${debugTab === 'tinydb' ? 'active' : ''}" data-dbg="tinydb">💾 TinyDB</button>
      </div>
      <div class="debugger-panel">${debugContentHtml}</div>
    </div>
  `;

  const itemsEl = mount.querySelector('[data-live-items]') as HTMLElement | null;
  if (itemsEl) {
    renderPhoneScreen(itemsEl, {
      project,
      screen: runScreen,
      propsMap: getScreenPropsMap(runtime, runScreen.id),
      interactive: true,
      runtime,
      callbacks: runtimeCallbacks,
      onStateChange: () => refreshRunners(),
    });
  }

  mount.querySelector('[data-clr-toast]')?.addEventListener('click', () => { runtime.toast = null; refreshRunners(); });
  mount.querySelector('[data-clr-dlg]')?.addEventListener('click', () => { runtime.dialog = null; refreshRunners(); });

  mount.querySelectorAll('[data-dbg]').forEach((b) => {
    b.addEventListener('click', () => {
      debugTab = b.getAttribute('data-dbg') as typeof debugTab;
      refreshRunners();
    });
  });

  mount.querySelectorAll('[data-del-tdb]').forEach((b) => {
    b.addEventListener('click', () => {
      const key = b.getAttribute('data-del-tdb');
      if (key) localStorage.removeItem(key);
      refreshRunners();
    });
  });

  // Sensor Bar bindings
  mount.querySelector('[data-sim="shake"]')?.addEventListener('click', () => {
    runtime.shaking = true;
    const acc = runScreen.components.find((c) => c.type === 'Accelerometer');
    if (acc) triggerEvent(project, acc.id, 'Shaking', runtime, runtimeCallbacks);
    else pushLog(runtime, 'info', '📳 Cihaz sallandı (Accelerometer bileşeni ekle).');
    refreshRunners();
    window.setTimeout(() => { runtime.shaking = false; refreshRunners(); }, 450);
  });
  mount.querySelector('[data-sim="qr"]')?.addEventListener('click', () => {
    const qr = runScreen.components.find((c) => c.type === 'BarcodeScanner');
    runtime.pendingSensor = { kind: 'qr', targetId: qr?.id || 'qr1' };
    refreshRunners();
  });
  mount.querySelector('[data-sim="speech"]')?.addEventListener('click', () => {
    const sp = runScreen.components.find((c) => c.type === 'SpeechRecognizer');
    runtime.pendingSensor = { kind: 'speech', targetId: sp?.id || 'spr1' };
    refreshRunners();
  });
  mount.querySelector('[data-sim="loc"]')?.addEventListener('click', () => {
    const loc = runScreen.components.find((c) => c.type === 'LocationSensor');
    runtime.pendingSensor = { kind: 'location', targetId: loc?.id || 'loc1' };
    refreshRunners();
  });

  // Pending Sensor Sheet bindings
  mount.querySelector('#simSensorCancel')?.addEventListener('click', () => {
    runtime.pendingSensor = null;
    refreshRunners();
  });
  mount.querySelectorAll('[data-qr-preset]').forEach((b) => {
    b.addEventListener('click', () => {
      const inp = mount.querySelector('#simQrInput') as HTMLInputElement | null;
      if (inp) inp.value = b.getAttribute('data-qr-preset') || '';
    });
  });
  mount.querySelector('#simQrConfirm')?.addEventListener('click', () => {
    const val = (mount.querySelector('#simQrInput') as HTMLInputElement)?.value || '';
    const tid = runtime.pendingSensor?.targetId || 'qr1';
    runtime.pendingSensor = null;
    triggerEvent(project, tid, 'AfterScan', runtime, runtimeCallbacks, { scanResult: val });
    refreshRunners();
  });
  mount.querySelector('#simSpeechConfirm')?.addEventListener('click', () => {
    const val = (mount.querySelector('#simSpeechInput') as HTMLInputElement)?.value || '';
    const tid = runtime.pendingSensor?.targetId || 'spr1';
    runtime.pendingSensor = null;
    triggerEvent(project, tid, 'AfterGettingText', runtime, runtimeCallbacks, { spokenText: val });
    refreshRunners();
  });
  mount.querySelector('#simMicReal')?.addEventListener('click', () => {
    interface SpeechRecInstance { lang: string; onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void }
    const win = window as unknown as { SpeechRecognition?: new () => SpeechRecInstance; webkitSpeechRecognition?: new () => SpeechRecInstance };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      pushLog(runtime, 'warn', 'Bu tarayıcı Web Speech API desteklemiyor, metin kutusunu kullan.');
      refreshRunners();
      return;
    }
    const rec = new SR();
    rec.lang = 'tr-TR';
    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript || '';
      const tid = runtime.pendingSensor?.targetId || 'spr1';
      runtime.pendingSensor = null;
      triggerEvent(project, tid, 'AfterGettingText', runtime, runtimeCallbacks, { spokenText: transcript });
      refreshRunners();
    };
    rec.start();
  });
  mount.querySelector('#simCamSample')?.addEventListener('click', () => {
    const tid = runtime.pendingSensor?.targetId || 'cam1';
    runtime.pendingSensor = null;
    triggerEvent(project, tid, 'AfterPicture', runtime, runtimeCallbacks, { imageData: '/logo.svg' });
    refreshRunners();
  });
  mount.querySelector('#simCamFile')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const tid = runtime.pendingSensor?.targetId || 'cam1';
      runtime.pendingSensor = null;
      triggerEvent(project, tid, 'AfterPicture', runtime, runtimeCallbacks, { imageData: String(reader.result || '') });
      refreshRunners();
    };
    reader.readAsDataURL(file);
  });
  mount.querySelector('#simLocConfirm')?.addEventListener('click', () => {
    const lat = (mount.querySelector('#simLat') as HTMLInputElement)?.value || '39.9255';
    const lng = (mount.querySelector('#simLng') as HTMLInputElement)?.value || '32.8663';
    const tid = runtime.pendingSensor?.targetId || 'loc1';
    runtime.pendingSensor = null;
    triggerEvent(project, tid, 'LocationChanged', runtime, runtimeCallbacks, { latitude: lat, longitude: lng });
    refreshRunners();
  });
  mount.querySelector('#simGpsReal')?.addEventListener('click', () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const tid = runtime.pendingSensor?.targetId || 'loc1';
      runtime.pendingSensor = null;
      triggerEvent(project, tid, 'LocationChanged', runtime, runtimeCallbacks, {
        latitude: pos.coords.latitude.toFixed(5),
        longitude: pos.coords.longitude.toFixed(5),
      });
      refreshRunners();
    });
  });
}

function refreshRunners() {
  renderRunnerMount(document.getElementById('runnerMountSide'));
  if (testWindowOpen) renderRunnerMount(document.getElementById('runnerMountModal'));
  rehber?.guncelle();
}

function refreshDesignerAndRunner() {
  refreshDesignerStage();
  resetRuntime();
  refreshRunners();
}

function renderPropertiesPane(propsMount: HTMLElement) {
  const sc = activeScreen();
  const selectedComp = sc.components.find((c) => c.id === selectedCompId);

  const containerOpts = sc.components
    .filter((c) => isContainerType(c.type) && c.id !== selectedComp?.id)
    .map((c) => `<option value="${esc(c.id)}" ${selectedComp?.parentId === c.id ? 'selected' : ''}>${esc(c.id)} (${c.type})</option>`)
    .join('');

  let html = `
    <div style="padding-bottom:0.65rem;margin-bottom:0.65rem;border-bottom:1px solid var(--border-light);">
      <div class="prop-field"><label>Ekran Başlığı (${esc(sc.id)}.Title)</label><input id="propScreenTitle" class="prop-input" value="${esc(sc.title)}" /></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <div class="prop-field"><label>Üst Bar Rengi</label><input id="propAccent" type="color" class="prop-input" style="height:30px;padding:2px;" value="${esc(sc.accentColor)}" /></div>
        <div class="prop-field"><label>Ekran Arka Planı</label><input id="propScrBg" type="color" class="prop-input" style="height:30px;padding:2px;" value="${esc(sc.bgColor)}" /></div>
      </div>
    </div>
  `;

  if (selectedComp) {
    const p = selectedComp.props;
    const t = selectedComp.type;
    html += `<div style="font-weight:800;font-size:0.84rem;margin-bottom:0.5rem;color:var(--brand);">Seçili: ${esc(selectedComp.id)} (${t})</div>`;
    html += `<div class="prop-field"><label>Bileşen Adı (ID)</label><input id="propId" class="prop-input" value="${esc(selectedComp.id)}" /></div>`;

    if (selectedComp.visible) {
      html += `<div class="prop-field"><label>Kapsayıcı Yerleşim (Parent)</label><select id="propParent" class="prop-input"><option value="">Ekran Kökü</option>${containerOpts}</select></div>`;
    }

    if (['Label', 'Button', 'FAB', 'Badge', 'TextBox', 'CheckBox', 'Switch', 'DatePicker', 'TimePicker', 'Map'].includes(t)) {
      html += `<div class="prop-field"><label>Yazı / Başlık (Text)</label><input id="propText" class="prop-input" value="${esc(p.text ?? '')}" /></div>`;
    }
    if (t === 'TextBox') {
      html += `<div class="prop-field"><label>İpucu (Placeholder)</label><input id="propPh" class="prop-input" value="${esc(p.placeholder ?? '')}" /></div>`;
      html += `<div style="display:flex;gap:8px;font-size:0.76rem;margin-bottom:0.6rem;">
        <label><input id="propNumOnly" type="checkbox" ${p.numbersOnly ? 'checked' : ''}/> Sadece Sayı</label>
        <label><input id="propPwd" type="checkbox" ${p.passwordMode ? 'checked' : ''}/> Şifre</label>
        <label><input id="propMulti" type="checkbox" ${p.multiline ? 'checked' : ''}/> Çok Satır</label>
      </div>`;
    }
    if (t === 'ListView' || t === 'Spinner') {
      html += `<div class="prop-field"><label>Liste Öğeleri (virgülle ayır)</label><input id="propItems" class="prop-input" value="${esc(p.items ?? '')}" /></div>`;
    }
    if (t === 'Chart') {
      html += `<div class="prop-field"><label>Grafik Tipi</label><select id="propChtType" class="prop-input"><option value="bar" ${p.chartType === 'bar' ? 'selected' : ''}>Sütun (Bar)</option><option value="line" ${p.chartType === 'line' ? 'selected' : ''}>Çizgi (Line)</option><option value="pie" ${p.chartType === 'pie' ? 'selected' : ''}>Pasta (Pie)</option></select></div>`;
      html += `<div class="prop-field"><label>Etiketler (virgülle)</label><input id="propChtLabels" class="prop-input" value="${esc(p.chartLabels ?? '')}" /></div>`;
      html += `<div class="prop-field"><label>Değerler (virgülle)</label><input id="propChtValues" class="prop-input" value="${esc(p.chartValues ?? '')}" /></div>`;
    }
    if (t === 'Image') {
      html += `<div class="prop-field"><label>Görsel URL veya Yükle</label><input id="propImgUrl" class="prop-input" value="${esc(p.imageUrl ?? '')}" /><input id="propImgFile" type="file" accept="image/*" style="margin-top:4px;font-size:0.74rem;" /></div>`;
    }
    if (t === 'Web' || t === 'WebViewer') {
      html += `<div class="prop-field"><label>Web / API URL</label><input id="propUrl" class="prop-input" value="${esc(p.url ?? '')}" /></div>`;
    }
    if (t === 'Map') {
      html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <div class="prop-field"><label>Enlem (Lat)</label><input id="propLat" type="number" step="0.001" class="prop-input" value="${p.lat ?? 39.9255}" /></div>
        <div class="prop-field"><label>Boylam (Lng)</label><input id="propLng" type="number" step="0.001" class="prop-input" value="${p.lng ?? 32.8663}" /></div>
      </div>`;
    }
    if (t === 'Slider' || t === 'ProgressBar' || t === 'RatingBar') {
      html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <div class="prop-field"><label>Değer (Value)</label><input id="propVal" type="number" class="prop-input" value="${p.value ?? 50}" /></div>
        <div class="prop-field"><label>Maksimum</label><input id="propMax" type="number" class="prop-input" value="${p.max ?? 100}" /></div>
      </div>`;
    }
    if (t === 'Clock') {
      html += `<div class="prop-field"><label>Aralık (ms)</label><input id="propInterval" type="number" class="prop-input" value="${p.intervalMs ?? 1000}" /></div>`;
      html += `<div class="prop-field"><label><input id="propTmrEn" type="checkbox" ${p.timerEnabled ? 'checked' : ''}/> Otomatik Başlat</label></div>`;
    }
    if (['Button', 'FAB', 'Badge', 'Label'].includes(t)) {
      html += `<div class="prop-field"><label>Yazı Boyutu (px)</label><input id="propFs" type="number" class="prop-input" value="${p.fontSize ?? 14}" /></div>`;
      html += `<div class="prop-field"><label>Yazı Rengi</label><input id="propTc" type="color" class="prop-input" style="height:30px;padding:2px;" value="${p.textColor || '#09090b'}" /></div>`;
    }
    if (['Button', 'FAB', 'Badge', 'Card', 'Row', 'ProgressBar', 'Chart', 'Canvas'].includes(t)) {
      html += `<div class="prop-field"><label>Arka Plan / Dolgu Rengi</label><input id="propBg" type="color" class="prop-input" style="height:30px;padding:2px;" value="${p.bgColor && p.bgColor !== 'transparent' ? p.bgColor : '#fd3a25'}" /></div>`;
    }
    if (t === 'Canvas') {
      html += `<div class="prop-field"><label>Fırça Rengi</label><input id="propStroke" type="color" class="prop-input" style="height:30px;padding:2px;" value="${p.strokeColor || '#fd3a25'}" /></div>`;
    }
  }

  propsMount.innerHTML = html;

  const bindInput = (id: string, fn: (el: HTMLInputElement) => void, structural = false) => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el) return;
    el.addEventListener('input', () => {
      fn(el);
      saveProject();
      if (structural) renderAll();
      else refreshDesignerAndRunner();
    });
    el.addEventListener('change', () => commitHistory());
  };

  bindInput('propScreenTitle', (el) => { sc.title = el.value; });
  bindInput('propAccent', (el) => { sc.accentColor = el.value; });
  bindInput('propScrBg', (el) => { sc.bgColor = el.value; });

  if (!selectedComp) return;

  document.getElementById('propId')?.addEventListener('change', (e) => {
    const nv = (e.target as HTMLInputElement).value.trim();
    if (nv && !sc.components.some((c) => c.id === nv)) {
      const old = selectedComp.id;
      selectedComp.id = nv;
      selectedCompId = nv;
      sc.components.forEach((c) => { if (c.parentId === old) c.parentId = nv; });
      sc.events.forEach((ev) => { if (ev.targetId === old) ev.targetId = nv; });
      commitHistory();
      resetRuntime();
      renderAll();
    }
  });

  document.getElementById('propParent')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLSelectElement).value;
    selectedComp.parentId = val || undefined;
    commitHistory();
    resetRuntime();
    renderAll();
  });

  bindInput('propText', (el) => { selectedComp.props.text = el.value; });
  bindInput('propPh', (el) => { selectedComp.props.placeholder = el.value; });
  bindInput('propItems', (el) => { selectedComp.props.items = el.value; });
  bindInput('propChtLabels', (el) => { selectedComp.props.chartLabels = el.value; });
  bindInput('propChtValues', (el) => { selectedComp.props.chartValues = el.value; });
  bindInput('propImgUrl', (el) => { selectedComp.props.imageUrl = el.value; });
  bindInput('propUrl', (el) => { selectedComp.props.url = el.value; });
  bindInput('propLat', (el) => { selectedComp.props.lat = Number(el.value) || 0; });
  bindInput('propLng', (el) => { selectedComp.props.lng = Number(el.value) || 0; });
  bindInput('propVal', (el) => { selectedComp.props.value = Number(el.value) || 0; });
  bindInput('propMax', (el) => { selectedComp.props.max = Number(el.value) || 5; });
  bindInput('propInterval', (el) => { selectedComp.props.intervalMs = Number(el.value) || 1000; });
  bindInput('propFs', (el) => { selectedComp.props.fontSize = Number(el.value) || 14; });
  bindInput('propTc', (el) => { selectedComp.props.textColor = el.value; });
  bindInput('propBg', (el) => { selectedComp.props.bgColor = el.value; });
  bindInput('propStroke', (el) => { selectedComp.props.strokeColor = el.value; });

  document.getElementById('propChtType')?.addEventListener('change', (e) => {
    selectedComp.props.chartType = (e.target as HTMLSelectElement).value as 'bar' | 'line' | 'pie';
    commitHistory();
    refreshDesignerAndRunner();
  });
  document.getElementById('propNumOnly')?.addEventListener('change', (e) => {
    selectedComp.props.numbersOnly = (e.target as HTMLInputElement).checked;
    commitHistory();
    refreshDesignerAndRunner();
  });
  document.getElementById('propPwd')?.addEventListener('change', (e) => {
    selectedComp.props.passwordMode = (e.target as HTMLInputElement).checked;
    commitHistory();
    refreshDesignerAndRunner();
  });
  document.getElementById('propMulti')?.addEventListener('change', (e) => {
    selectedComp.props.multiline = (e.target as HTMLInputElement).checked;
    commitHistory();
    refreshDesignerAndRunner();
  });
  document.getElementById('propTmrEn')?.addEventListener('change', (e) => {
    selectedComp.props.timerEnabled = (e.target as HTMLInputElement).checked;
    commitHistory();
    refreshDesignerAndRunner();
  });
  document.getElementById('propImgFile')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      selectedComp.props.imageUrl = String(reader.result || '');
      commitHistory();
      renderAll();
    };
    reader.readAsDataURL(file);
  });
}

function openProject(next: StudioProject) {
  project = next;
  selectedCompId = activeScreen().components[0]?.id || '';
  selectedHatId = activeScreen().events[0]?.id || '';
  targetPath = 'root';
  commitHistory();
  resetRuntime();
  renderAll();
}

function renderAll() {
  const app = document.getElementById('app');
  if (!app) return;

  const sc = activeScreen();
  if (!sc.components.some((c) => c.id === selectedCompId)) {
    selectedCompId = sc.components[0]?.id || '';
  }
  if (!sc.events.some((e) => e.id === selectedHatId) && !project.procedures.some((p) => p.id === selectedHatId)) {
    selectedHatId = sc.events[0]?.id || project.procedures[0]?.id || '';
    targetPath = 'root';
  }

  app.innerHTML = `
    <header class="ide-header">
      <div class="brand-area">
        <img src="/logo.svg" alt="KampüsCep Studio" width="32" height="32" style="border-radius:8px;" />
        <div><div class="brand-title">KampüsCep Mobil Studio</div></div>
        <span class="brand-sub">v2.0 · 36 Bileşen + AI + Çoklu Ekran</span>
      </div>

      <div class="mode-switcher" role="tablist">
        <button type="button" class="mode-btn ${activeTab === 'designer' ? 'active' : ''}" data-tab="designer">🎨 Designer</button>
        <button type="button" class="mode-btn ${activeTab === 'blocks' ? 'active' : ''}" data-tab="blocks">🧩 Blocks</button>
        <button type="button" class="mode-btn ${activeTab === 'code' ? 'active' : ''}" data-tab="code">💻 Kod Köprüsü</button>
      </div>

      <div class="header-tools">
        <button type="button" class="hdr-btn" id="undoBtn" title="Geri Al (Ctrl+Z)" ${historyIdx <= 0 ? 'disabled' : ''}>↩</button>
        <button type="button" class="hdr-btn" id="redoBtn" title="İleri Al (Ctrl+Y)" ${historyIdx >= history.length - 1 ? 'disabled' : ''}>↪</button>
        <button type="button" class="hdr-btn primary" id="rehberBtn">🧭 Adım Adım Yap</button>
        <select id="templatePicker" class="hdr-select" title="Hazır şablon yükle">
          <option value="">📂 Şablon Yükle (6)...</option>
          ${STARTER_TEMPLATES.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}
        </select>
        <button type="button" class="hdr-btn" id="importJsonBtn">📂 Aç</button>
        <input type="file" id="importJsonInput" accept=".json" style="display:none;" />
        <button type="button" class="hdr-btn" id="exportJsonBtn">💾 JSON</button>
        <button type="button" class="hdr-btn amber" id="exportHtmlBtn">📦 HTML5 / PWA</button>
        <button type="button" class="hdr-btn primary" id="openTestWindowBtn">▶ Test in Web</button>
        <button type="button" class="hdr-btn" id="themeBtn">◐ Tema</button>
      </div>
    </header>

    ${activeTab !== 'code' ? `
      <div class="screen-bar">
        <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">Ekranlar:</span>
        ${project.screens
          .map(
            (s) => `<button type="button" class="screen-tab ${s.id === sc.id ? 'active' : ''}" data-sel-scr="${esc(s.id)}">📱 ${esc(s.id)}</button>`
          )
          .join('')}
        <button type="button" class="screen-act-btn" id="addScreenBtn">+ Ekran Ekle</button>
        <button type="button" class="screen-act-btn" id="delScreenBtn" ${project.screens.length <= 1 ? 'disabled' : ''}>🗑 Sil</button>
        <span style="margin-left:auto;font-size:0.72rem;color:var(--text-muted);">Proje: <strong>${esc(project.name)}</strong></span>
      </div>
    ` : ''}

    <div class="ide-workspace ${activeTab === 'blocks' ? 'blocks-mode' : activeTab === 'code' ? 'code-mode' : ''}">
      ${activeTab === 'designer' ? `
        <aside class="pane">
          <div class="pane-head" style="gap:4px;">
            <button type="button" class="mini-subtab ${leftSubTab === 'palette' ? 'active' : ''}" id="subTabPal">Palet (36)</button>
            <button type="button" class="mini-subtab ${leftSubTab === 'tree' ? 'active' : ''}" id="subTabTree">Ağaç (${sc.components.length})</button>
          </div>
          <div class="pane-body" id="leftMount"></div>
        </aside>

        <section class="designer-stage" id="designerCanvas">
          <div style="font-size:0.76rem;font-weight:700;color:var(--text-muted);margin-bottom:0.45rem;">
            📱 Sürükle-bırak ile sırala • Row / Card içine bağlamak için Özelliklerden "Parent" seç
          </div>
          <div class="design-phone">
            <div class="design-screen" id="designScreenBox" style="background:${sc.bgColor};">
              <div class="phone-appbar" id="designPhoneBar" style="background:${sc.accentColor};">
                <span data-scr-title>${esc(sc.title)}</span>
                <span style="font-size:0.7rem;opacity:0.85;">${esc(sc.id)}</span>
              </div>
              <div class="design-items" id="designItemsMount"></div>
            </div>
          </div>
          <div class="nv-tray">
            <div style="font-size:0.71rem;font-weight:700;color:var(--text-muted);margin-bottom:4px;">⚙️ Görünmeyen Bileşenler (Sensör, API, DB, AI):</div>
            <div id="nvMount"></div>
          </div>
        </section>

        <aside class="pane">
          <div class="pane-head"><span>Özellikler (Properties)</span></div>
          <div class="pane-body" id="propsMount"></div>
        </aside>
      ` : activeTab === 'blocks' ? `
        <aside class="pane">
          <div class="pane-head"><span>Blok Çekmecesi</span></div>
          <div class="pane-body" id="blockDrawerMount"></div>
        </aside>
        <section class="blocks-canvas" id="blocksCanvasMount"></section>
      ` : `
        <section class="pane" style="border-right:1px solid var(--border-light);">
          <div class="pane-head">
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" class="mini-subtab ${codeLang === 'js' ? 'active' : ''}" id="codeJsBtn">JavaScript (ES6)</button>
              <button type="button" class="mini-subtab ${codeLang === 'python' ? 'active' : ''}" id="codePyBtn">Python / Sözde Kod</button>
            </div>
            <button type="button" class="hdr-btn primary" id="copyCodeBtn">📋 Kopyala</button>
          </div>
          <div class="pane-body">
            <pre style="margin:0;background:#09090b;color:#e4e4e7;padding:1rem;border-radius:12px;font-family:var(--font-mono);font-size:0.84rem;line-height:1.58;overflow:auto;"><code id="codePreviewBox">${esc(codeLang === 'js' ? generateJsPreview(project) : generatePythonPreview(project))}</code></pre>
          </div>
        </section>
      `}

      <aside class="runner-pane">
        <div class="pane-head">
          <span>📱 Canlı Test in Web</span>
          <div style="display:flex;gap:4px;align-items:center;">
            <button type="button" class="dev-sz-btn ${deviceSize === 'sm' ? 'active' : ''}" data-sz="sm">S</button>
            <button type="button" class="dev-sz-btn ${deviceSize === 'md' ? 'active' : ''}" data-sz="md">M</button>
            <button type="button" class="dev-sz-btn ${deviceSize === 'lg' ? 'active' : ''}" data-sz="lg">L</button>
            <button type="button" id="resetRunBtn" style="background:var(--brand);color:#fff;border:none;border-radius:6px;padding:3px 8px;font-size:0.7rem;font-weight:700;cursor:pointer;">↺</button>
          </div>
        </div>
        <div class="runner-stage" id="runnerMountSide"></div>
      </aside>
    </div>

    ${testWindowOpen ? `
      <div class="tiw-modal-backdrop" id="tiwBackdrop">
        <div class="tiw-window">
          <div class="tiw-titlebar">
            <span>▶ Test in Web — ${esc(sc.title)}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="hdr-btn" id="modalRestartBtn">↺ Sıfırla</button>
              <button type="button" class="hdr-btn" id="closeTestWindowBtn">✕ Kapat</button>
            </div>
          </div>
          <div class="runner-stage" id="runnerMountModal" style="background:var(--bg-sidebar);max-height:82vh;"></div>
        </div>
      </div>
    ` : ''}
  `;

  // Header bindings
  app.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab') as typeof activeTab;
      renderAll();
    });
  });
  document.getElementById('rehberBtn')?.addEventListener('click', () => rehber?.acKapat());
  document.getElementById('undoBtn')?.addEventListener('click', undo);
  document.getElementById('redoBtn')?.addEventListener('click', redo);

  const tplPicker = document.getElementById('templatePicker') as HTMLSelectElement | null;
  if (tplPicker) {
    tplPicker.onchange = () => {
      const tpl = STARTER_TEMPLATES.find((t) => t.id === tplPicker.value);
      if (tpl) openProject(structuredClone(tpl.project));
    };
  }

  document.getElementById('themeBtn')?.addEventListener('click', () => {
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
      document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem(THEME_KEY, 'light'); } catch { /* ignore */ }
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      try { localStorage.setItem(THEME_KEY, 'dark'); } catch { /* ignore */ }
    }
  });

  document.getElementById('importJsonBtn')?.addEventListener('click', () => {
    (document.getElementById('importJsonInput') as HTMLInputElement | null)?.click();
  });
  document.getElementById('importJsonInput')?.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = migrateProject(JSON.parse(String(reader.result || '')));
        if (parsed) {
          project = parsed;
          commitHistory();
          resetRuntime();
          renderAll();
        }
      } catch {
        alert('Geçersiz JSON proje dosyası.');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('exportHtmlBtn')?.addEventListener('click', () => {
    const html = exportStandaloneHtml(project);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.name || 'MobilUygulama'}.html`;
    a.click();
  });

  document.getElementById('exportJsonBtn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${project.name || 'Proje'}.mobilproj.json`;
    a.click();
  });

  document.getElementById('openTestWindowBtn')?.addEventListener('click', () => {
    testWindowOpen = true;
    resetRuntime();
    renderAll();
  });
  document.getElementById('closeTestWindowBtn')?.addEventListener('click', () => {
    testWindowOpen = false;
    renderAll();
  });
  document.getElementById('modalRestartBtn')?.addEventListener('click', () => {
    resetRuntime();
    refreshRunners();
  });
  document.getElementById('resetRunBtn')?.addEventListener('click', () => {
    resetRuntime();
    refreshRunners();
  });

  app.querySelectorAll('[data-sz]').forEach((b) => {
    b.addEventListener('click', () => {
      deviceSize = b.getAttribute('data-sz') as typeof deviceSize;
      renderAll();
    });
  });

  // Screen bar
  app.querySelectorAll('[data-sel-scr]').forEach((b) => {
    b.addEventListener('click', () => {
      const sid = b.getAttribute('data-sel-scr');
      if (sid) {
        project.activeScreenId = sid;
        selectedCompId = activeScreen().components[0]?.id || '';
        selectedHatId = activeScreen().events[0]?.id || '';
        targetPath = 'root';
        saveProject();
        resetRuntime();
        renderAll();
      }
    });
  });
  document.getElementById('addScreenBtn')?.addEventListener('click', () => {
    let n = project.screens.length + 1;
    while (project.screens.some((s) => s.id === `Screen${n}`)) n++;
    const sid = `Screen${n}`;
    project.screens.push({
      id: sid,
      title: `Ekran ${n}`,
      accentColor: '#fd3a25',
      bgColor: '#f4f4f5',
      components: [
        { id: 'lbl1', type: 'Label', visible: true, props: { text: `${sid} hazır!`, fontSize: 16, bold: true, textColor: '#09090b', isVisible: true } },
      ],
      events: [],
    });
    project.activeScreenId = sid;
    commitHistory();
    resetRuntime();
    renderAll();
  });
  document.getElementById('delScreenBtn')?.addEventListener('click', () => {
    if (project.screens.length <= 1) return;
    project.screens = project.screens.filter((s) => s.id !== sc.id);
    project.activeScreenId = project.screens[0].id;
    commitHistory();
    resetRuntime();
    renderAll();
  });

  // Code tab
  document.getElementById('codeJsBtn')?.addEventListener('click', () => { codeLang = 'js'; renderAll(); });
  document.getElementById('codePyBtn')?.addEventListener('click', () => { codeLang = 'python'; renderAll(); });
  document.getElementById('copyCodeBtn')?.addEventListener('click', () => {
    const code = codeLang === 'js' ? generateJsPreview(project) : generatePythonPreview(project);
    navigator.clipboard?.writeText(code).catch(() => {});
  });

  // Designer mounts
  if (activeTab === 'designer') {
    document.getElementById('subTabPal')?.addEventListener('click', () => { leftSubTab = 'palette'; renderAll(); });
    document.getElementById('subTabTree')?.addEventListener('click', () => { leftSubTab = 'tree'; renderAll(); });

    const leftMount = document.getElementById('leftMount');
    if (leftMount) {
      if (leftSubTab === 'palette') renderPaletteInto(leftMount);
      else renderComponentTree(leftMount);
    }
    refreshDesignerStage();

    const propsMount = document.getElementById('propsMount');
    if (propsMount) renderPropertiesPane(propsMount);
  }

  // Blocks mounts
  if (activeTab === 'blocks') {
    const drawerEl = document.getElementById('blockDrawerMount');
    const canvasEl = document.getElementById('blocksCanvasMount');
    if (drawerEl && canvasEl) {
      renderBlocksWorkspace({
        drawerEl,
        canvasEl,
        project,
        screen: sc,
        selectedHatId,
        targetPath,
        drawerQuery,
        onDrawerQuery: (q) => {
          drawerQuery = q;
          renderAll();
          const inp = document.getElementById('blkSearch') as HTMLInputElement | null;
          if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
        },
        onSelectHat: (hatId, path = 'root') => {
          selectedHatId = hatId;
          targetPath = path;
          renderAll();
        },
        onAddEventHat: (targetId, event: EventTypeName) => {
          const newEv: EventHatBlock = { id: uid('ev'), targetId, event, body: [] };
          sc.events.push(newEv);
          selectedHatId = newEv.id;
          targetPath = 'root';
          commitHistory();
          renderAll();
        },
        onDeleteEventHat: (idx) => {
          sc.events.splice(idx, 1);
          selectedHatId = sc.events[0]?.id || '';
          targetPath = 'root';
          commitHistory();
          resetRuntime();
          renderAll();
        },
        onAddProcedure: (name) => {
          const clean = name.trim().replace(/\s+/g, '_');
          if (!clean || project.procedures.some((p) => p.name === clean)) return;
          const proc = { id: uid('proc'), name: clean, body: [] };
          project.procedures.push(proc);
          selectedHatId = proc.id;
          targetPath = 'root';
          commitHistory();
          renderAll();
        },
        onDeleteProcedure: (idx) => {
          project.procedures.splice(idx, 1);
          selectedHatId = sc.events[0]?.id || '';
          targetPath = 'root';
          commitHistory();
          resetRuntime();
          renderAll();
        },
        onAddStatement: (st: StatementBlock) => {
          let body = resolveTargetBody(sc, project, selectedHatId, targetPath);
          if (!body) {
            const firstBtn = sc.components.find((c) => c.type === 'Button') || sc.components[0];
            const ev: EventHatBlock = {
              id: uid('ev'),
              targetId: firstBtn ? firstBtn.id : sc.id,
              event: firstBtn ? 'Click' : 'Initialize',
              body: [],
            };
            sc.events.push(ev);
            selectedHatId = ev.id;
            targetPath = 'root';
            body = ev.body;
          }
          body.push(st);
          commitHistory();
          resetRuntime();
          renderAll();
        },
        onAddGlobalVar: (name, initialValue) => {
          if (!project.variables.some((v) => v.name === name)) {
            project.variables.push({ name, initialValue });
            commitHistory();
            resetRuntime();
            renderAll();
          }
        },
        onDeleteGlobalVar: (idx) => {
          project.variables.splice(idx, 1);
          commitHistory();
          resetRuntime();
          renderAll();
        },
        onMutate: () => {
          commitHistory();
          resetRuntime();
          renderAll();
        },
      });
    }
  }

  refreshRunners();
}

// Keyboard Undo/Redo shortcuts
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
  }
});

// Keep TINYDB_PREFIX referenced cleanly
void TINYDB_PREFIX;

rehber = kurRehber(() => ({ project, runtime }), (next) => {
  activeTab = 'designer';
  leftSubTab = 'palette';
  paletteQuery = '';
  openProject(next);
});
resetRuntime();
renderAll();
startClockLoop();
