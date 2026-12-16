import './style.css';
import { COMPONENT_PALETTE, STARTER_TEMPLATES } from './templates';
import {
  createRuntimeState,
  exportStandaloneHtml,
  exprToReadable,
  generateJsPreview,
  triggerEvent,
  type RuntimeState,
} from './runtime';
import type {
  ComponentInstance,
  ComponentType,
  EventHatBlock,
  StatementBlock,
  StudioProject,
  ValueExpr,
} from './types';

const STORAGE_KEY = 'kampuscep_mobil_studio_project_v1';

function loadInitialProject(): StudioProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioProject;
      if (parsed && Array.isArray(parsed.components)) return parsed;
    }
  } catch {
    // ignore
  }
  return structuredClone(STARTER_TEMPLATES[1].project);
}

let project: StudioProject = loadInitialProject();
let activeTab: 'designer' | 'blocks' | 'code' = 'designer';
let selectedCompId: string = project.components[0]?.id || '';
let selectedEventId: string = project.events[0]?.id || '';
let runtime: RuntimeState = createRuntimeState(project);
let testWindowOpen = false;
let clockInterval: number | null = null;

function saveProject() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // ignore
  }
}

function resetRuntime() {
  runtime = createRuntimeState(project);
  triggerEvent(project.events, 'Screen1', 'Initialize', runtime, project.name);
}

function startClockLoop() {
  if (clockInterval) window.clearInterval(clockInterval);
  clockInterval = window.setInterval(() => {
    let ticked = false;
    for (const c of project.components) {
      if (c.type === 'Clock' && runtime.components[c.id]?.timerEnabled) {
        triggerEvent(project.events, c.id, 'Timer', runtime, project.name);
        ticked = true;
      }
    }
    if (ticked) {
      renderRunnerMount(document.getElementById('runnerMountSide'));
      if (testWindowOpen) renderRunnerMount(document.getElementById('runnerMountModal'));
    }
  }, 1000);
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 7)}`;
}

function nextComponentId(type: ComponentType): string {
  const spec = COMPONENT_PALETTE.find((p) => p.type === type);
  const pfx = spec?.prefix || 'comp';
  let i = 1;
  while (project.components.some((c) => c.id === `${pfx}${i}`)) i += 1;
  return `${pfx}${i}`;
}

function addComponent(type: ComponentType) {
  const spec = COMPONENT_PALETTE.find((p) => p.type === type);
  if (!spec) return;
  const id = nextComponentId(type);
  const comp: ComponentInstance = {
    id,
    type,
    visible: spec.visible,
    props: { ...spec.defaultProps },
  };
  project.components.push(comp);
  selectedCompId = id;
  saveProject();
  resetRuntime();
  renderAll();
}

function renderPhoneUI(
  container: HTMLElement,
  propsMap: Record<string, ComponentInstance['props']>,
  interactive: boolean
) {
  container.innerHTML = '';
  for (const comp of project.components) {
    if (!comp.visible) continue;
    const p = propsMap[comp.id] || comp.props;
    if (interactive && p.isVisible === false) continue;

    const wrap = document.createElement('div');
    if (!interactive) {
      wrap.className = `design-item-wrap ${comp.id === selectedCompId ? 'selected' : ''}`;
      wrap.onclick = (e) => {
        e.stopPropagation();
        selectedCompId = comp.id;
        renderAll();
      };
      const mini = document.createElement('div');
      mini.className = 'item-mini-bar';
      mini.innerHTML = `
        <button type="button" class="mini-act-btn" data-up title="Yukarı">↑</button>
        <button type="button" class="mini-act-btn" data-down title="Aşağı">↓</button>
        <button type="button" class="mini-act-btn" data-del title="Sil">✕</button>
      `;
      mini.querySelector('[data-up]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const idx = project.components.indexOf(comp);
        if (idx > 0) {
          [project.components[idx - 1], project.components[idx]] = [project.components[idx], project.components[idx - 1]];
          saveProject();
          renderAll();
        }
      });
      mini.querySelector('[data-down]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const idx = project.components.indexOf(comp);
        if (idx < project.components.length - 1) {
          [project.components[idx + 1], project.components[idx]] = [project.components[idx], project.components[idx + 1]];
          saveProject();
          renderAll();
        }
      });
      mini.querySelector('[data-del]')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        project.components = project.components.filter((x) => x.id !== comp.id);
        selectedCompId = project.components[0]?.id || '';
        saveProject();
        resetRuntime();
        renderAll();
      });
      wrap.appendChild(mini);
    }

    let el: HTMLElement;
    if (comp.type === 'Label') {
      el = document.createElement('div');
      el.textContent = p.text || '';
      el.style.cssText = `font-size:${p.fontSize || 15}px;color:${p.textColor || '#0f172a'};font-weight:${p.bold ? 700 : 400};text-align:${p.align || 'left'};padding:2px 4px;`;
    } else if (comp.type === 'Button') {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.text || 'Düğme';
      b.style.cssText = `width:100%;border:none;padding:9px 12px;background:${p.bgColor || '#0f766e'};color:${p.textColor || '#fff'};font-size:${p.fontSize || 14}px;font-weight:${p.bold ? 700 : 500};border-radius:${p.borderRadius ?? 8}px;cursor:pointer;`;
      if (interactive) {
        b.onclick = () => {
          triggerEvent(project.events, comp.id, 'Click', runtime, project.name);
          renderRunnerMount(document.getElementById('runnerMountSide'));
          if (testWindowOpen) renderRunnerMount(document.getElementById('runnerMountModal'));
        };
      }
      el = b;
    } else if (comp.type === 'TextBox') {
      const inp = document.createElement('input');
      inp.type = p.numbersOnly ? 'number' : 'text';
      inp.value = p.text || '';
      inp.placeholder = p.placeholder || '';
      inp.style.cssText = `width:100%;padding:7px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:${p.fontSize || 14}px;background:${p.bgColor || '#fff'};color:${p.textColor || '#0f172a'};`;
      if (interactive) {
        inp.oninput = () => {
          runtime.components[comp.id].text = inp.value;
        };
      } else {
        inp.readOnly = true;
      }
      el = inp;
    } else if (comp.type === 'CheckBox' || comp.type === 'Switch') {
      const lbl = document.createElement('label');
      lbl.style.cssText = `display:flex;align-items:center;gap:7px;font-size:${p.fontSize || 14}px;color:${p.textColor || '#0f172a'};cursor:pointer;padding:3px 2px;`;
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = Boolean(p.checked);
      if (interactive) {
        chk.onchange = () => {
          runtime.components[comp.id].checked = chk.checked;
          triggerEvent(project.events, comp.id, 'Changed', runtime, project.name);
          renderRunnerMount(document.getElementById('runnerMountSide'));
          if (testWindowOpen) renderRunnerMount(document.getElementById('runnerMountModal'));
        };
      }
      lbl.appendChild(chk);
      const sp = document.createElement('span');
      sp.textContent = (comp.type === 'Switch' ? '🔀 ' : '') + (p.text || '');
      lbl.appendChild(sp);
      el = lbl;
    } else if (comp.type === 'Slider') {
      const rng = document.createElement('input');
      rng.type = 'range';
      rng.min = String(p.min ?? 0);
      rng.max = String(p.max ?? 100);
      rng.value = String(p.value ?? 50);
      rng.style.width = '100%';
      if (interactive) {
        rng.oninput = () => {
          runtime.components[comp.id].value = Number(rng.value);
          triggerEvent(project.events, comp.id, 'Changed', runtime, project.name);
          renderRunnerMount(document.getElementById('runnerMountSide'));
        };
      }
      el = rng;
    } else if (comp.type === 'ProgressBar') {
      const bar = document.createElement('div');
      bar.style.cssText = 'height:12px;background:#e2e8f0;border-radius:99px;overflow:hidden;';
      const max = p.max || 100;
      const pct = Math.min(100, Math.max(0, Math.round(((p.value ?? 40) / max) * 100)));
      bar.innerHTML = `<div style="height:100%;width:${pct}%;background:${p.bgColor || '#0f766e'};transition:width 0.2s;"></div>`;
      el = bar;
    } else if (comp.type === 'Spinner') {
      const sel = document.createElement('select');
      sel.style.cssText = `width:100%;padding:7px;border:1px solid #cbd5e1;border-radius:6px;font-size:${p.fontSize || 14}px;background:#fff;color:#0f172a;`;
      const opts = (p.items || '').split(',').map((s) => s.trim()).filter(Boolean);
      for (const o of opts) {
        const op = document.createElement('option');
        op.value = o;
        op.textContent = o;
        if (o === p.text) op.selected = true;
        sel.appendChild(op);
      }
      if (interactive) {
        sel.onchange = () => {
          runtime.components[comp.id].text = sel.value;
          triggerEvent(project.events, comp.id, 'AfterSelecting', runtime, project.name);
          renderRunnerMount(document.getElementById('runnerMountSide'));
        };
      }
      el = sel;
    } else if (comp.type === 'ListView') {
      const lv = document.createElement('div');
      lv.style.cssText = `display:flex;flex-direction:column;gap:4px;background:${p.bgColor || '#f8fafc'};padding:6px;border-radius:8px;border:1px solid #cbd5e1;max-height:150px;overflow-y:auto;`;
      const items = (p.items || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!items.length) {
        lv.innerHTML = '<div style="font-size:0.75rem;color:#64748b;text-align:center;">Liste boş</div>';
      } else {
        for (const it of items) {
          const row = document.createElement('div');
          row.textContent = it;
          row.style.cssText = `background:#fff;border:1px solid #e2e8f0;padding:5px 8px;border-radius:5px;font-size:${p.fontSize || 13}px;color:${p.textColor || '#0f172a'};`;
          lv.appendChild(row);
        }
      }
      el = lv;
    } else if (comp.type === 'Image') {
      const img = document.createElement('img');
      img.src = p.imageUrl || '/logo.svg';
      img.alt = comp.id;
      img.style.cssText = `width:84px;height:84px;object-fit:contain;display:block;margin:0 auto;border-radius:${p.borderRadius ?? 10}px;`;
      el = img;
    } else {
      const hr = document.createElement('hr');
      hr.style.cssText = `border:none;border-top:2px solid ${p.bgColor || '#cbd5e1'};margin:4px 0;`;
      el = hr;
    }

    wrap.appendChild(el);
    container.appendChild(wrap);
  }
}

function renderRunnerMount(mount: HTMLElement | null) {
  if (!mount) return;
  mount.innerHTML = `
    <div class="runner-phone">
      <div class="runner-screen" style="background:${project.bgColor};">
        <div class="phone-appbar" style="background:${project.accentColor};">
          <span>${project.screenTitle}</span>
          <span style="font-size:0.7rem;opacity:0.88;">Test in Web</span>
        </div>
        <div class="design-items" data-live-items></div>
        ${runtime.toast ? `<div style="margin:6px 10px;background:#0f172a;color:#fef08a;padding:7px 10px;border-radius:8px;font-size:0.76rem;display:flex;justify-content:space-between;"><span>🔔 ${runtime.toast}</span><button type="button" data-clr-toast style="background:none;border:none;color:#fff;cursor:pointer;">✕</button></div>` : ''}
      </div>
    </div>
    <div class="runner-logs">
      ${runtime.logs.slice(0, 6).map((l) => `<div>${l}</div>`).join('')}
    </div>
  `;
  const itemsEl = mount.querySelector('[data-live-items]') as HTMLElement | null;
  if (itemsEl) renderPhoneUI(itemsEl, runtime.components, true);
  mount.querySelector('[data-clr-toast]')?.addEventListener('click', () => {
    runtime.toast = null;
    renderRunnerMount(mount);
  });
}

function renderStmtBlock(st: StatementBlock, eventBlock: EventHatBlock, parentArr: StatementBlock[], idx: number): HTMLElement {
  const div = document.createElement('div');
  const cls =
    st.type === 'ifBlock'
      ? 'stmt-ctrl'
      : st.type === 'setVar' || st.type === 'changeVar'
      ? 'stmt-var'
      : st.type === 'listAdd' || st.type === 'listClear'
      ? 'stmt-list'
      : st.type === 'callNotifier' || st.type === 'callTTS' || st.type === 'tinyDbStore'
      ? 'stmt-method'
      : 'stmt-prop';
  div.className = `stmt-block ${cls}`;

  const compOpts = project.components.map((c) => `<option value="${c.id}">${c.id}</option>`).join('');

  if (st.type === 'setProperty') {
    div.innerHTML = `
      <span>set</span>
      <select class="blk-inline-sel" data-t>${compOpts}</select>
      <span>.</span>
      <select class="blk-inline-sel" data-p>
        <option value="text">Text</option>
        <option value="bgColor">BackColor</option>
        <option value="textColor">TextColor</option>
        <option value="value">Value</option>
        <option value="isVisible">Visible</option>
        <option value="timerEnabled">TimerEnabled</option>
      </select>
      <span>to</span>
      <span style="background:rgba(0,0,0,0.22);padding:2px 6px;border-radius:4px;">${exprToReadable(st.expr)}</span>
    `;
    const tSel = div.querySelector('[data-t]') as HTMLSelectElement;
    const pSel = div.querySelector('[data-p]') as HTMLSelectElement;
    tSel.value = st.targetId;
    pSel.value = st.prop;
    tSel.onchange = () => { st.targetId = tSel.value; saveProject(); renderAll(); };
    pSel.onchange = () => { st.prop = pSel.value as typeof st.prop; saveProject(); renderAll(); };
    if (st.expr.kind === 'literal') {
      const inp = document.createElement('input');
      inp.className = 'blk-inline-inp';
      inp.value = st.expr.value;
      inp.onchange = () => { (st.expr as { kind: 'literal'; value: string }).value = inp.value; saveProject(); };
      div.appendChild(inp);
    }
  } else if (st.type === 'callNotifier' || st.type === 'callTTS') {
    const label = st.type === 'callTTS' ? 'call TextToSpeech.Speak' : 'call Notifier.ShowAlert';
    div.innerHTML = `<span>${label}</span>`;
    if (st.expr.kind === 'literal') {
      const inp = document.createElement('input');
      inp.className = 'blk-inline-inp';
      inp.style.minWidth = '160px';
      inp.value = st.expr.value;
      inp.onchange = () => { (st.expr as { kind: 'literal'; value: string }).value = inp.value; saveProject(); };
      div.appendChild(inp);
    } else {
      const sp = document.createElement('span');
      sp.textContent = exprToReadable(st.expr);
      div.appendChild(sp);
    }
  } else if (st.type === 'setVar') {
    div.innerHTML = `<span>set global <strong>${st.name}</strong> to</span><span>${exprToReadable(st.expr)}</span>`;
  } else if (st.type === 'changeVar') {
    div.innerHTML = `<span>change global <strong>${st.name}</strong> by</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'blk-inline-inp';
    inp.style.width = '56px';
    inp.value = String(st.delta);
    inp.onchange = () => { st.delta = Number(inp.value) || 0; saveProject(); };
    div.appendChild(inp);
  } else if (st.type === 'tinyDbStore') {
    div.innerHTML = `<span>call TinyDB.StoreValue tag:</span>`;
    const inp = document.createElement('input');
    inp.className = 'blk-inline-inp';
    inp.style.width = '80px';
    inp.value = st.tag;
    inp.onchange = () => { st.tag = inp.value; saveProject(); };
    div.appendChild(inp);
    const sp = document.createElement('span');
    sp.textContent = `val: ${exprToReadable(st.expr)}`;
    div.appendChild(sp);
  } else if (st.type === 'listAdd' || st.type === 'listClear') {
    div.innerHTML = `<span>${st.type === 'listAdd' ? 'ListView.Add' : 'ListView.Clear'} (${st.targetId})</span>`;
  } else if (st.type === 'ifBlock') {
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span>if <strong>${exprToReadable(st.condition)}</strong> then</span>
      </div>
      <div style="margin-left:12px;padding-left:8px;border-left:2px solid rgba(255,255,255,0.4);display:flex;flex-direction:column;gap:4px;" data-then></div>
      <div style="font-size:0.72rem;opacity:0.9;">else</div>
      <div style="margin-left:12px;padding-left:8px;border-left:2px solid rgba(255,255,255,0.4);display:flex;flex-direction:column;gap:4px;" data-else></div>
    `;
    const tBox = div.querySelector('[data-then]') as HTMLElement;
    const eBox = div.querySelector('[data-else]') as HTMLElement;
    st.thenBody.forEach((c, ci) => tBox.appendChild(renderStmtBlock(c, eventBlock, st.thenBody, ci)));
    st.elseBody.forEach((c, ci) => eBox.appendChild(renderStmtBlock(c, eventBlock, st.elseBody, ci)));
  }

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.textContent = '✕';
  delBtn.title = 'Bloğu sil';
  delBtn.style.cssText = 'margin-left:auto;background:rgba(0,0,0,0.28);border:none;color:#fff;border-radius:4px;padding:1px 6px;cursor:pointer;font-size:0.7rem;';
  delBtn.onclick = () => {
    parentArr.splice(idx, 1);
    saveProject();
    resetRuntime();
    renderAll();
  };
  div.appendChild(delBtn);
  return div;
}

function addBlockToSelectedEvent(st: StatementBlock) {
  let ev = project.events.find((e) => e.id === selectedEventId) || project.events[0];
  if (!ev) {
    const firstBtn = project.components.find((c) => c.type === 'Button') || project.components[0];
    ev = {
      id: uid('ev'),
      targetId: firstBtn ? firstBtn.id : 'Screen1',
      event: firstBtn ? 'Click' : 'Initialize',
      body: [],
    };
    project.events.push(ev);
    selectedEventId = ev.id;
  }
  ev.body.push(st);
  saveProject();
  resetRuntime();
  renderAll();
}

function renderAll() {
  const app = document.getElementById('app');
  if (!app) return;

  const selectedComp = project.components.find((c) => c.id === selectedCompId);

  app.innerHTML = `
    <header class="ide-header">
      <div class="brand-area">
        <img src="/logo.svg" alt="KampüsCep Studio" width="32" height="32" style="border-radius:7px;" />
        <div>
          <div class="brand-title">KampüsCep Mobil Studio</div>
        </div>
        <span class="brand-sub">Bilişim Teknolojileri · Görsel IDE</span>
      </div>

      <div class="mode-switcher" role="tablist">
        <button type="button" class="mode-btn ${activeTab === 'designer' ? 'active' : ''}" data-tab="designer">🎨 Designer (Tasarım)</button>
        <button type="button" class="mode-btn ${activeTab === 'blocks' ? 'active' : ''}" data-tab="blocks">🧩 Blocks (Bloklar)</button>
        <button type="button" class="mode-btn ${activeTab === 'code' ? 'active' : ''}" data-tab="code">💻 JS Kod Önizleme</button>
      </div>

      <div class="header-tools">
        <select id="templatePicker" class="hdr-select" title="Hazır şablon yükle">
          <option value="">📂 Şablon Seç / Yükle...</option>
          ${STARTER_TEMPLATES.map((t) => `<option value="${t.id}">${t.title}</option>`).join('')}
        </select>
        <button type="button" class="hdr-btn primary" id="openTestWindowBtn">▶ Test in Web Penceresi</button>
        <button type="button" class="hdr-btn amber" id="exportHtmlBtn">📦 HTML Uygulama İndir</button>
        <button type="button" class="hdr-btn" id="exportJsonBtn">💾 JSON</button>
        <button type="button" class="hdr-btn" id="themeBtn">◐ Tema</button>
      </div>
    </header>

    <div class="ide-workspace ${activeTab === 'blocks' ? 'blocks-mode' : activeTab === 'code' ? 'code-mode' : ''}">
      ${activeTab === 'designer' ? `
        <aside class="pane">
          <div class="pane-head"><span>Bileşen Paleti (Palette)</span></div>
          <div class="pane-body" id="paletteMount"></div>
        </aside>

        <section class="designer-stage" id="designerCanvas">
          <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);margin-bottom:0.5rem;">
            📱 Ekran Tasarımı — Eklemek için soldan bileşen seç, düzenlemek için bileşene tıkla
          </div>
          <div class="design-phone">
            <div class="design-screen" style="background:${project.bgColor};">
              <div class="phone-appbar" style="background:${project.accentColor};">
                <span>${project.screenTitle}</span>
                <span style="font-size:0.72rem;opacity:0.85;">${project.name}</span>
              </div>
              <div class="design-items" id="designItemsMount"></div>
            </div>
          </div>
          <div class="nv-tray">
            <div style="font-size:0.72rem;font-weight:700;color:var(--text-muted);margin-bottom:4px;">⚙️ Görünmeyen Bileşenler (Clock, TinyDB, TTS, Notifier):</div>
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
          <div class="pane-head"><span>Otomatik Üretilen JavaScript Kodu (Blok -> Kod Köprüsü)</span></div>
          <div class="pane-body">
            <pre style="margin:0;background:#0f172a;color:#e2e8f0;padding:1rem;border-radius:8px;font-family:var(--font-mono);font-size:0.84rem;line-height:1.55;overflow:auto;"><code>${generateJsPreview(project).replace(/</g, '&lt;')}</code></pre>
          </div>
        </section>
      `}

      <aside class="runner-pane">
        <div class="pane-head">
          <span>📱 Canlı Test in Web</span>
          <button type="button" id="resetRunBtn" style="background:var(--brand);color:#fff;border:none;border-radius:4px;padding:2px 8px;font-size:0.72rem;font-weight:700;cursor:pointer;">↺ Yeniden Başlat</button>
        </div>
        <div class="runner-stage" id="runnerMountSide"></div>
      </aside>
    </div>

    ${testWindowOpen ? `
      <div class="tiw-modal-backdrop" id="tiwBackdrop">
        <div class="tiw-window">
          <div class="tiw-titlebar">
            <span>▶ Test in Web — ${project.screenTitle}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="hdr-btn" id="modalRestartBtn">↺ Sıfırla</button>
              <button type="button" class="hdr-btn" id="closeTestWindowBtn">✕ Kapat</button>
            </div>
          </div>
          <div class="runner-stage" id="runnerMountModal" style="background:var(--bg-sidebar);"></div>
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

  const tplPicker = document.getElementById('templatePicker') as HTMLSelectElement | null;
  if (tplPicker) {
    tplPicker.onchange = () => {
      const tpl = STARTER_TEMPLATES.find((t) => t.id === tplPicker.value);
      if (tpl) {
        project = structuredClone(tpl.project);
        selectedCompId = project.components[0]?.id || '';
        selectedEventId = project.events[0]?.id || '';
        saveProject();
        resetRuntime();
        renderAll();
      }
    };
  }

  document.getElementById('themeBtn')?.addEventListener('click', () => {
    if (document.documentElement.getAttribute('data-theme') === 'dark') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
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
    renderRunnerMount(document.getElementById('runnerMountModal'));
  });
  document.getElementById('resetRunBtn')?.addEventListener('click', () => {
    resetRuntime();
    renderRunnerMount(document.getElementById('runnerMountSide'));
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

  // Designer mounts
  if (activeTab === 'designer') {
    const palMount = document.getElementById('paletteMount');
    if (palMount) {
      const groups: Array<typeof COMPONENT_PALETTE[number]['group']> = [
        'Arayüz',
        'Giriş & Seçim',
        'Liste & Görsel',
        'Görünmeyen (Sensör & Veri)',
      ];
      for (const g of groups) {
        const gt = document.createElement('div');
        gt.className = 'palette-group-title';
        gt.textContent = g;
        palMount.appendChild(gt);
        for (const item of COMPONENT_PALETTE.filter((x) => x.group === g)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'palette-btn';
          b.innerHTML = `<span>${item.icon}</span><span>${item.labelTr}</span><span class="palette-en">${item.labelEn}</span>`;
          b.onclick = () => addComponent(item.type);
          palMount.appendChild(b);
        }
      }
    }

    const itemsMount = document.getElementById('designItemsMount');
    if (itemsMount) {
      const previewMap: Record<string, ComponentInstance['props']> = {};
      project.components.forEach((c) => { previewMap[c.id] = c.props; });
      renderPhoneUI(itemsMount, previewMap, false);
    }

    const nvMount = document.getElementById('nvMount');
    if (nvMount) {
      const nvs = project.components.filter((c) => !c.visible);
      if (!nvs.length) {
        nvMount.innerHTML = '<span style="font-size:0.74rem;color:var(--text-muted);">Henüz görünmeyen bileşen yok.</span>';
      } else {
        nvs.forEach((nv) => {
          const ch = document.createElement('span');
          ch.className = `nv-chip ${nv.id === selectedCompId ? 'selected' : ''}`;
          ch.textContent = `⚙️ ${nv.id} (${nv.type})`;
          ch.onclick = () => { selectedCompId = nv.id; renderAll(); };
          nvMount.appendChild(ch);
        });
      }
    }

    const propsMount = document.getElementById('propsMount');
    if (propsMount) {
      let html = `
        <div style="padding-bottom:0.65rem;margin-bottom:0.65rem;border-bottom:1px solid var(--border-light);">
          <div class="prop-field"><label>Ekran Başlığı (Screen1.Title)</label><input id="propScreenTitle" class="prop-input" value="${project.screenTitle}" /></div>
          <div class="prop-field"><label>Tema Rengi</label><input id="propAccent" type="color" class="prop-input" style="height:32px;padding:2px;" value="${project.accentColor}" /></div>
        </div>
      `;
      if (selectedComp) {
        const p = selectedComp.props;
        html += `<div style="font-weight:800;font-size:0.84rem;margin-bottom:0.5rem;color:var(--brand);">Seçili: ${selectedComp.id} (${selectedComp.type})</div>`;
        html += `<div class="prop-field"><label>Bileşen Adı (ID)</label><input id="propId" class="prop-input" value="${selectedComp.id}" /></div>`;
        if (selectedComp.visible && selectedComp.type !== 'Divider' && selectedComp.type !== 'Image' && selectedComp.type !== 'Slider' && selectedComp.type !== 'ProgressBar') {
          html += `<div class="prop-field"><label>Yazı (Text)</label><input id="propText" class="prop-input" value="${p.text ?? ''}" /></div>`;
        }
        if (selectedComp.type === 'TextBox') {
          html += `<div class="prop-field"><label>İpucu (Placeholder)</label><input id="propPh" class="prop-input" value="${p.placeholder ?? ''}" /></div>`;
        }
        if (selectedComp.type === 'ListView' || selectedComp.type === 'Spinner') {
          html += `<div class="prop-field"><label>Liste Öğeleri (virgülle ayır)</label><input id="propItems" class="prop-input" value="${p.items ?? ''}" /></div>`;
        }
        if (selectedComp.type === 'Button' || selectedComp.type === 'Label') {
          html += `<div class="prop-field"><label>Yazı Boyutu (px)</label><input id="propFs" type="number" class="prop-input" value="${p.fontSize ?? 14}" /></div>`;
          html += `<div class="prop-field"><label>Yazı Rengi</label><input id="propTc" type="color" class="prop-input" style="height:30px;padding:2px;" value="${p.textColor || '#0f172a'}" /></div>`;
        }
        if (selectedComp.type === 'Button') {
          html += `<div class="prop-field"><label>Arka Plan Rengi</label><input id="propBg" type="color" class="prop-input" style="height:30px;padding:2px;" value="${p.bgColor || '#0f766e'}" /></div>`;
        }
      }
      propsMount.innerHTML = html;

      document.getElementById('propScreenTitle')?.addEventListener('input', (e) => {
        project.screenTitle = (e.target as HTMLInputElement).value;
        saveProject();
        renderAll();
      });
      document.getElementById('propAccent')?.addEventListener('input', (e) => {
        project.accentColor = (e.target as HTMLInputElement).value;
        saveProject();
        renderAll();
      });
      if (selectedComp) {
        document.getElementById('propId')?.addEventListener('change', (e) => {
          const nv = (e.target as HTMLInputElement).value.trim();
          if (nv && !project.components.some((c) => c.id === nv)) {
            const old = selectedComp.id;
            selectedComp.id = nv;
            selectedCompId = nv;
            project.events.forEach((ev) => { if (ev.targetId === old) ev.targetId = nv; });
            saveProject();
            resetRuntime();
            renderAll();
          }
        });
        document.getElementById('propText')?.addEventListener('input', (e) => {
          selectedComp.props.text = (e.target as HTMLInputElement).value;
          saveProject();
          resetRuntime();
          renderAll();
        });
        document.getElementById('propPh')?.addEventListener('input', (e) => {
          selectedComp.props.placeholder = (e.target as HTMLInputElement).value;
          saveProject();
          resetRuntime();
          renderAll();
        });
        document.getElementById('propItems')?.addEventListener('input', (e) => {
          selectedComp.props.items = (e.target as HTMLInputElement).value;
          saveProject();
          resetRuntime();
          renderAll();
        });
        document.getElementById('propFs')?.addEventListener('input', (e) => {
          selectedComp.props.fontSize = Number((e.target as HTMLInputElement).value) || 14;
          saveProject();
          resetRuntime();
          renderAll();
        });
        document.getElementById('propTc')?.addEventListener('input', (e) => {
          selectedComp.props.textColor = (e.target as HTMLInputElement).value;
          saveProject();
          resetRuntime();
          renderAll();
        });
        document.getElementById('propBg')?.addEventListener('input', (e) => {
          selectedComp.props.bgColor = (e.target as HTMLInputElement).value;
          saveProject();
          resetRuntime();
          renderAll();
        });
      }
    }
  }

  // Blocks mounts
  if (activeTab === 'blocks') {
    const drawer = document.getElementById('blockDrawerMount');
    const canvas = document.getElementById('blocksCanvasMount');
    if (drawer) {
      const btnComps = project.components.filter((c) => c.type === 'Button');
      const firstLbl = project.components.find((c) => c.type === 'Label') || project.components[0];
      const firstList = project.components.find((c) => c.type === 'ListView');

      drawer.innerHTML = `
        <div class="palette-group-title">1. Olay Blokları (Events)</div>
        ${btnComps.map((b) => `<button type="button" class="palette-btn" data-add-ev="${b.id}:Click" style="border-left:4px solid #B8860B;">⚡ when ${b.id}.Click do</button>`).join('')}
        <button type="button" class="palette-btn" data-add-ev="Screen1:Initialize" style="border-left:4px solid #B8860B;">⚡ when Screen1.Initialize do</button>

        <div class="palette-group-title">2. Seçili Olaya Komut Ekle</div>
        <button type="button" class="palette-btn" id="blkAddSetProp" style="border-left:4px solid #42854A;">🟢 set ${firstLbl?.id || 'lbl1'}.Text to "..."</button>
        <button type="button" class="palette-btn" id="blkAddNotif" style="border-left:4px solid #7D5BA6;">🟣 call Notifier.ShowAlert</button>
        <button type="button" class="palette-btn" id="blkAddTts" style="border-left:4px solid #7D5BA6;">🔊 call TextToSpeech.Speak</button>
        <button type="button" class="palette-btn" id="blkAddIf" style="border-left:4px solid #B18E35;">🟨 if ... then ... else</button>
        <button type="button" class="palette-btn" id="blkAddTiny" style="border-left:4px solid #7D5BA6;">💾 call TinyDB.StoreValue</button>
        ${firstList ? `<button type="button" class="palette-btn" id="blkAddList" style="border-left:4px solid #49A6D4;">🔵 ${firstList.id}.AddItem</button>` : ''}

        <div class="palette-group-title">3. Global Değişkenler</div>
        <div style="display:flex;gap:4px;margin-bottom:6px;">
          <input id="newVarName" class="prop-input" placeholder="Ad (örn: puan)" />
          <button type="button" id="addVarBtn" class="hdr-btn primary">+ Ekle</button>
        </div>
        ${project.variables.map((v) => `<div style="font-size:0.78rem;padding:4px 6px;background:#D05F2D;color:#fff;border-radius:4px;margin-bottom:3px;font-family:var(--font-mono);">initialize global ${v.name} = "${v.initialValue}"</div>`).join('')}
      `;

      drawer.querySelectorAll('[data-add-ev]').forEach((b) => {
        b.addEventListener('click', () => {
          const [t, ev] = (b.getAttribute('data-add-ev') || '').split(':');
          const newEv: EventHatBlock = { id: uid('ev'), targetId: t, event: ev as EventHatBlock['event'], body: [] };
          project.events.push(newEv);
          selectedEventId = newEv.id;
          saveProject();
          renderAll();
        });
      });

      document.getElementById('blkAddSetProp')?.addEventListener('click', () => {
        addBlockToSelectedEvent({
          id: uid('st'),
          type: 'setProperty',
          targetId: firstLbl?.id || 'lbl1',
          prop: 'text',
          expr: { kind: 'literal', value: 'Merhaba!' },
        });
      });
      document.getElementById('blkAddNotif')?.addEventListener('click', () => {
        addBlockToSelectedEvent({
          id: uid('st'),
          type: 'callNotifier',
          mode: 'alert',
          expr: { kind: 'literal', value: 'İşlem tamamlandı!' },
        });
      });
      document.getElementById('blkAddTts')?.addEventListener('click', () => {
        addBlockToSelectedEvent({
          id: uid('st'),
          type: 'callTTS',
          expr: { kind: 'literal', value: 'Merhaba öğrenci' },
        });
      });
      document.getElementById('blkAddIf')?.addEventListener('click', () => {
        const firstTxt = project.components.find((c) => c.type === 'TextBox');
        const cond: ValueExpr = firstTxt
          ? { kind: 'textOp', op: 'isEmpty', a: { kind: 'prop', targetId: firstTxt.id, prop: 'text' } }
          : { kind: 'literal', value: 'true' };
        addBlockToSelectedEvent({
          id: uid('st'),
          type: 'ifBlock',
          condition: cond,
          thenBody: [{ id: uid('st'), type: 'callNotifier', mode: 'alert', expr: { kind: 'literal', value: 'Koşul sağlandı!' } }],
          elseBody: [],
        });
      });
      document.getElementById('blkAddTiny')?.addEventListener('click', () => {
        const firstTxt = project.components.find((c) => c.type === 'TextBox');
        addBlockToSelectedEvent({
          id: uid('st'),
          type: 'tinyDbStore',
          tag: 'kayit',
          expr: firstTxt ? { kind: 'prop', targetId: firstTxt.id, prop: 'text' } : { kind: 'literal', value: 'veri' },
        });
      });
      document.getElementById('blkAddList')?.addEventListener('click', () => {
        const firstTxt = project.components.find((c) => c.type === 'TextBox');
        if (firstList) {
          addBlockToSelectedEvent({
            id: uid('st'),
            type: 'listAdd',
            targetId: firstList.id,
            expr: firstTxt ? { kind: 'prop', targetId: firstTxt.id, prop: 'text' } : { kind: 'literal', value: 'Yeni Öğe' },
          });
        }
      });
      document.getElementById('addVarBtn')?.addEventListener('click', () => {
        const inp = document.getElementById('newVarName') as HTMLInputElement;
        const name = inp.value.trim().replace(/\s+/g, '_');
        if (name && !project.variables.some((v) => v.name === name)) {
          project.variables.push({ name, initialValue: '0' });
          saveProject();
          resetRuntime();
          renderAll();
        }
      });
    }

    if (canvas) {
      canvas.innerHTML = '';
      if (!project.events.length) {
        canvas.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted);">Soldan bir Olay Bloğu (when ...Click do) ekleyerek kodlamaya başla!</div>';
      }
      project.events.forEach((ev, eIdx) => {
        const hat = document.createElement('div');
        hat.className = 'hat-block';
        hat.style.outline = ev.id === selectedEventId ? '3px solid #38bdf8' : 'none';
        hat.onclick = () => {
          if (selectedEventId !== ev.id) {
            selectedEventId = ev.id;
            renderAll();
          }
        };
        const head = document.createElement('div');
        head.className = 'hat-head';
        head.innerHTML = `<span>🧩 when ${ev.targetId}.${ev.event} do ${ev.id === selectedEventId ? '(Seçili)' : ''}</span>`;
        const delEv = document.createElement('button');
        delEv.type = 'button';
        delEv.textContent = 'Olayı Sil';
        delEv.style.cssText = 'background:rgba(0,0,0,0.28);border:none;color:#fff;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:0.72rem;';
        delEv.onclick = (e) => {
          e.stopPropagation();
          project.events.splice(eIdx, 1);
          selectedEventId = project.events[0]?.id || '';
          saveProject();
          resetRuntime();
          renderAll();
        };
        head.appendChild(delEv);
        hat.appendChild(head);

        const body = document.createElement('div');
        body.className = 'hat-body';
        if (!ev.body.length) {
          body.innerHTML = '<span style="font-size:0.75rem;opacity:0.85;">Bu olayı seç ve soldan komut blokları ekle...</span>';
        } else {
          ev.body.forEach((st, sIdx) => body.appendChild(renderStmtBlock(st, ev, ev.body, sIdx)));
        }
        hat.appendChild(body);
        canvas.appendChild(hat);
      });
    }
  }

  renderRunnerMount(document.getElementById('runnerMountSide'));
  if (testWindowOpen) renderRunnerMount(document.getElementById('runnerMountModal'));
}

resetRuntime();
startClockLoop();
renderAll();
