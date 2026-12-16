import { triggerEvent, type RuntimeCallbacks, type RuntimeState } from '../runtime';
import type { ComponentInstance, ComponentProps, ScreenDef, StudioProject } from '../types';

export interface PhoneRenderOptions {
  project: StudioProject;
  screen: ScreenDef;
  propsMap: Record<string, ComponentProps>;
  interactive: boolean;
  selectedCompId?: string;
  runtime?: RuntimeState;
  callbacks?: RuntimeCallbacks;
  onSelectComp?: (id: string) => void;
  onMoveComp?: (id: string, dir: -1 | 1) => void;
  onDuplicateComp?: (id: string) => void;
  onDeleteComp?: (id: string) => void;
  onReorderDrag?: (dragId: string, targetId: string) => void;
  onStateChange?: () => void;
}

function renderSvgChart(p: ComponentProps): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.cssText = `background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:6px;`;
  const labels = (p.chartLabels || 'A,B,C').split(',').map((s) => s.trim());
  const vals = (p.chartValues || '30,60,45').split(',').map((v) => Number(v.trim()) || 0);
  const maxVal = Math.max(1, ...vals);
  const color = p.bgColor || '#fd3a25';
  const h = Math.max(100, p.height || 140);
  const type = p.chartType || 'bar';

  if (type === 'pie') {
    const total = Math.max(1, vals.reduce((a, b) => a + Math.max(0, b), 0));
    const palette = ['#fd3a25', '#09090b', '#2563eb', '#059669', '#d97706', '#7c3aed'];
    let cum = 0;
    const slices = vals.map((v, i) => {
      const frac = Math.max(0, v) / total;
      const start = cum * Math.PI * 2;
      cum += frac;
      const end = cum * Math.PI * 2;
      const x1 = 70 + 44 * Math.cos(start - Math.PI / 2);
      const y1 = 60 + 44 * Math.sin(start - Math.PI / 2);
      const x2 = 70 + 44 * Math.cos(end - Math.PI / 2);
      const y2 = 60 + 44 * Math.sin(end - Math.PI / 2);
      const large = frac > 0.5 ? 1 : 0;
      const c = palette[i % palette.length];
      return `<path d="M70,60 L${x1.toFixed(1)},${y1.toFixed(1)} A44,44 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${c}" />`;
    });
    const legend = labels
      .map((l, i) => `<g transform="translate(130,${16 + i * 16})"><rect width="9" height="9" rx="2" fill="${palette[i % palette.length]}"/><text x="14" y="8" font-size="9" fill="#3f3f46">${l}: ${vals[i] ?? 0}</text></g>`)
      .join('');
    wrap.innerHTML = `<svg viewBox="0 0 260 120" style="width:100%;height:${h}px;display:block;">${slices.join('')}${legend}</svg>`;
    return wrap;
  }

  if (type === 'line') {
    const pts = vals.map((v, i) => {
      const x = vals.length === 1 ? 140 : 28 + (i / (vals.length - 1)) * 224;
      const y = 92 - (v / maxVal) * 72;
      return { x, y, v, l: labels[i] || '' };
    });
    const poly = pts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
    const dots = pts
      .map((pt) => `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4" fill="${color}"/><text x="${pt.x.toFixed(1)}" y="112" font-size="9" text-anchor="middle" fill="#52525b">${pt.l}</text>`)
      .join('');
    wrap.innerHTML = `<svg viewBox="0 0 280 120" style="width:100%;height:${h}px;display:block;"><polyline fill="none" stroke="${color}" stroke-width="3" points="${poly}" />${dots}</svg>`;
    return wrap;
  }

  const slot = 240 / Math.max(1, vals.length);
  const bw = Math.max(14, Math.min(36, slot - 8));
  const bars = vals
    .map((v, i) => {
      const bh = (Math.max(0, v) / maxVal) * 74;
      const x = 20 + i * slot + (slot - bw) / 2;
      const y = 94 - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${color}" /><text x="${(x + bw / 2).toFixed(1)}" y="${Math.max(10, y - 3).toFixed(1)}" font-size="8" font-weight="700" text-anchor="middle" fill="#09090b">${v}</text><text x="${(x + bw / 2).toFixed(1)}" y="112" font-size="9" text-anchor="middle" fill="#52525b">${labels[i] || ''}</text>`;
    })
    .join('');
  wrap.innerHTML = `<svg viewBox="0 0 280 120" style="width:100%;height:${h}px;display:block;">${bars}</svg>`;
  return wrap;
}

function renderSingleComponent(
  comp: ComponentInstance,
  opts: PhoneRenderOptions
): HTMLElement {
  const { screen, propsMap, interactive, selectedCompId, runtime, callbacks, project } = opts;
  const p = propsMap[comp.id] || comp.props;

  const wrap = document.createElement('div');
  if (!interactive) {
    wrap.className = `design-item-wrap ${comp.id === selectedCompId ? 'selected' : ''}`;
    wrap.draggable = true;
    wrap.ondragstart = (e) => {
      e.stopPropagation();
      e.dataTransfer?.setData('text/plain', comp.id);
    };
    wrap.ondragover = (e) => {
      e.preventDefault();
      wrap.classList.add('drag-over');
    };
    wrap.ondragleave = () => wrap.classList.remove('drag-over');
    wrap.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      wrap.classList.remove('drag-over');
      const dragId = e.dataTransfer?.getData('text/plain');
      if (dragId && dragId !== comp.id) opts.onReorderDrag?.(dragId, comp.id);
    };
    wrap.onclick = (e) => {
      e.stopPropagation();
      opts.onSelectComp?.(comp.id);
    };
    const mini = document.createElement('div');
    mini.className = 'item-mini-bar';
    mini.innerHTML = `
      <span style="font-size:0.65rem;opacity:0.8;padding:0 3px;">${comp.id}</span>
      <button type="button" class="mini-act-btn" data-up title="Yukarı">↑</button>
      <button type="button" class="mini-act-btn" data-down title="Aşağı">↓</button>
      <button type="button" class="mini-act-btn" data-dup title="Çoğalt">⧉</button>
      <button type="button" class="mini-act-btn" data-del title="Sil">✕</button>
    `;
    mini.querySelector('[data-up]')?.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onMoveComp?.(comp.id, -1); });
    mini.querySelector('[data-down]')?.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onMoveComp?.(comp.id, 1); });
    mini.querySelector('[data-dup]')?.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onDuplicateComp?.(comp.id); });
    mini.querySelector('[data-del]')?.addEventListener('click', (ev) => { ev.stopPropagation(); opts.onDeleteComp?.(comp.id); });
    wrap.appendChild(mini);
  }

  let el: HTMLElement;

  if (comp.type === 'Row' || comp.type === 'Card') {
    const box = document.createElement('div');
    box.className = comp.type === 'Row' ? 'designer-row' : 'designer-card';
    box.style.cssText = `background:${p.bgColor || (comp.type === 'Card' ? '#ffffff' : 'transparent')};padding:${p.padding ?? (comp.type === 'Card' ? 10 : 4)}px;gap:${p.gap ?? 6}px;border-radius:${p.borderRadius ?? 12}px;`;
    const children = screen.components.filter((c) => c.visible && c.parentId === comp.id);
    if (!children.length && !interactive) {
      const hint = document.createElement('div');
      hint.className = 'container-empty-hint';
      hint.textContent = comp.type === 'Row'
        ? `Yatay Satır (${comp.id}) — Özelliklerden içine bileşen bağla`
        : `Kart (${comp.id}) — Özelliklerden içine bileşen bağla`;
      box.appendChild(hint);
    } else {
      for (const ch of children) {
        const chProps = propsMap[ch.id] || ch.props;
        if (interactive && chProps.isVisible === false) continue;
        box.appendChild(renderSingleComponent(ch, opts));
      }
    }
    el = box;
  } else if (comp.type === 'Label') {
    el = document.createElement('div');
    el.textContent = p.text || '';
    el.style.cssText = `font-size:${p.fontSize || 15}px;color:${p.textColor || '#09090b'};font-weight:${p.bold ? 700 : 400};text-align:${p.align || 'left'};padding:2px 4px;`;
  } else if (comp.type === 'Badge') {
    const sp = document.createElement('span');
    sp.className = 'badge-pill';
    sp.textContent = p.text || 'ROZET';
    sp.style.cssText = `background:${p.bgColor || '#ffe4e1'};color:${p.textColor || '#c82312'};font-size:${p.fontSize || 11}px;font-weight:${p.bold ? 700 : 600};border-radius:${p.borderRadius ?? 999}px;`;
    el = sp;
  } else if (comp.type === 'Button' || comp.type === 'FAB') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = p.text || (comp.type === 'FAB' ? '+' : 'Düğme');
    if (comp.type === 'FAB') {
      b.className = 'fab-btn';
      b.style.cssText = `background:${p.bgColor || '#fd3a25'};color:${p.textColor || '#fff'};font-size:${p.fontSize || 22}px;`;
    } else {
      b.style.cssText = `width:100%;border:none;padding:9px 12px;background:${p.bgColor || '#fd3a25'};color:${p.textColor || '#fff'};font-size:${p.fontSize || 14}px;font-weight:${p.bold ? 700 : 500};border-radius:${p.borderRadius ?? 10}px;cursor:pointer;`;
    }
    if (interactive && runtime) {
      b.onclick = () => {
        triggerEvent(project, comp.id, 'Click', runtime, callbacks);
        opts.onStateChange?.();
      };
    }
    el = b;
  } else if (comp.type === 'TextBox') {
    const inp = p.multiline ? document.createElement('textarea') : document.createElement('input');
    if (inp instanceof HTMLInputElement) {
      inp.type = p.passwordMode ? 'password' : p.numbersOnly ? 'number' : 'text';
    } else {
      inp.rows = 3;
    }
    inp.value = p.text || '';
    inp.placeholder = p.placeholder || '';
    inp.style.cssText = `width:100%;padding:8px 10px;border:1px solid #d4d4d8;border-radius:8px;font-size:${p.fontSize || 14}px;background:${p.bgColor || '#fff'};color:${p.textColor || '#09090b'};font-family:inherit;`;
    if (interactive && runtime) {
      inp.oninput = () => {
        propsMap[comp.id].text = inp.value;
        triggerEvent(project, comp.id, 'Changed', runtime, callbacks);
      };
    } else {
      inp.readOnly = true;
    }
    el = inp;
  } else if (comp.type === 'CheckBox' || comp.type === 'Switch') {
    const lbl = document.createElement('label');
    lbl.style.cssText = `display:flex;align-items:center;gap:8px;font-size:${p.fontSize || 14}px;color:${p.textColor || '#09090b'};cursor:pointer;padding:3px 2px;`;
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = Boolean(p.checked);
    if (interactive && runtime) {
      chk.onchange = () => {
        propsMap[comp.id].checked = chk.checked;
        triggerEvent(project, comp.id, 'Changed', runtime, callbacks);
        opts.onStateChange?.();
      };
    }
    lbl.appendChild(chk);
    const sp = document.createElement('span');
    sp.textContent = (comp.type === 'Switch' ? '🔀 ' : '') + (p.text || '');
    lbl.appendChild(sp);
    el = lbl;
  } else if (comp.type === 'Slider') {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const rng = document.createElement('input');
    rng.type = 'range';
    rng.min = String(p.min ?? 0);
    rng.max = String(p.max ?? 100);
    rng.value = String(p.value ?? 50);
    rng.style.flex = '1';
    const pill = document.createElement('span');
    pill.textContent = String(p.value ?? 50);
    pill.style.cssText = 'font-size:0.75rem;font-weight:700;min-width:28px;text-align:right;color:#3f3f46;';
    if (interactive && runtime) {
      rng.oninput = () => {
        propsMap[comp.id].value = Number(rng.value);
        pill.textContent = rng.value;
        triggerEvent(project, comp.id, 'Changed', runtime, callbacks);
      };
    }
    row.appendChild(rng);
    row.appendChild(pill);
    el = row;
  } else if (comp.type === 'ProgressBar') {
    const bar = document.createElement('div');
    bar.style.cssText = 'height:12px;background:#e4e4e7;border-radius:99px;overflow:hidden;';
    const max = p.max || 100;
    const pct = Math.min(100, Math.max(0, Math.round(((p.value ?? 40) / max) * 100)));
    bar.innerHTML = `<div style="height:100%;width:${pct}%;background:${p.bgColor || '#fd3a25'};transition:width 0.2s;"></div>`;
    el = bar;
  } else if (comp.type === 'Spinner') {
    const sel = document.createElement('select');
    sel.style.cssText = `width:100%;padding:8px;border:1px solid #d4d4d8;border-radius:8px;font-size:${p.fontSize || 14}px;background:#fff;color:#09090b;`;
    const optsList = (p.items || '').split(',').map((s) => s.trim()).filter(Boolean);
    for (const o of optsList) {
      const op = document.createElement('option');
      op.value = o;
      op.textContent = o;
      if (o === p.text) op.selected = true;
      sel.appendChild(op);
    }
    if (interactive && runtime) {
      sel.onchange = () => {
        propsMap[comp.id].text = sel.value;
        triggerEvent(project, comp.id, 'AfterSelecting', runtime, callbacks, { selectedItem: sel.value });
        opts.onStateChange?.();
      };
    }
    el = sel;
  } else if (comp.type === 'DatePicker' || comp.type === 'TimePicker') {
    const inp = document.createElement('input');
    inp.type = comp.type === 'DatePicker' ? 'date' : 'time';
    inp.value = p.text || '';
    inp.style.cssText = `width:100%;padding:7px 9px;border:1px solid #d4d4d8;border-radius:8px;font-size:${p.fontSize || 14}px;background:#fff;color:#09090b;`;
    if (interactive && runtime) {
      inp.onchange = () => {
        propsMap[comp.id].text = inp.value;
        triggerEvent(project, comp.id, 'Changed', runtime, callbacks);
        opts.onStateChange?.();
      };
    }
    el = inp;
  } else if (comp.type === 'RatingBar') {
    const stars = document.createElement('div');
    stars.className = 'rating-stars';
    const maxStars = Math.max(3, Math.min(10, p.max || 5));
    const curVal = p.value ?? 4;
    for (let i = 1; i <= maxStars; i++) {
      const sp = document.createElement('span');
      sp.textContent = i <= curVal ? '★' : '☆';
      sp.style.color = p.textColor || '#f59e0b';
      if (interactive && runtime) {
        sp.onclick = () => {
          propsMap[comp.id].value = i;
          triggerEvent(project, comp.id, 'Changed', runtime, callbacks);
          opts.onStateChange?.();
        };
      }
      stars.appendChild(sp);
    }
    el = stars;
  } else if (comp.type === 'ListView') {
    const lv = document.createElement('div');
    lv.style.cssText = `display:flex;flex-direction:column;gap:4px;background:${p.bgColor || '#f4f4f5'};padding:6px;border-radius:10px;border:1px solid #e4e4e7;max-height:155px;overflow-y:auto;`;
    const items = (p.items || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!items.length) {
      lv.innerHTML = '<div style="font-size:0.75rem;color:#71717a;text-align:center;">Liste boş</div>';
    } else {
      for (const it of items) {
        const row = document.createElement('div');
        row.textContent = it;
        row.style.cssText = `background:#fff;border:1px solid #e4e4e7;padding:6px 9px;border-radius:7px;font-size:${p.fontSize || 13}px;color:${p.textColor || '#09090b'};cursor:${interactive ? 'pointer' : 'default'};`;
        if (interactive && runtime) {
          row.onclick = () => {
            propsMap[comp.id].text = it;
            triggerEvent(project, comp.id, 'AfterSelecting', runtime, callbacks, { selectedItem: it });
            opts.onStateChange?.();
          };
        }
        lv.appendChild(row);
      }
    }
    el = lv;
  } else if (comp.type === 'Chart') {
    el = renderSvgChart(p);
  } else if (comp.type === 'Canvas') {
    const cv = document.createElement('canvas');
    cv.width = 290;
    cv.height = p.height || 170;
    cv.style.cssText = `width:100%;height:${p.height || 170}px;border-radius:12px;border:1px solid #d4d4d8;background:${p.bgColor || '#ffffff'};touch-action:none;display:block;`;
    const ctx = cv.getContext('2d');
    if (ctx && runtime?.canvasOps[comp.id]) {
      for (const op of runtime.canvasOps[comp.id]) {
        ctx.fillStyle = op.color;
        ctx.strokeStyle = op.color;
        if (op.action === 'circle') {
          ctx.beginPath();
          ctx.arc(op.x, op.y, op.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (op.action === 'rect') {
          ctx.fillRect(op.x, op.y, op.size, op.size);
        } else if (op.action === 'line' && op.x2 !== undefined && op.y2 !== undefined) {
          ctx.lineWidth = op.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(op.x, op.y);
          ctx.lineTo(op.x2, op.y2);
          ctx.stroke();
        } else if (op.action === 'text' && op.text) {
          ctx.font = `bold ${op.size}px sans-serif`;
          ctx.fillText(op.text, op.x, op.y);
        }
      }
    }
    if (interactive && runtime && ctx) {
      let drawing = false;
      let lx = 0;
      let ly = 0;
      cv.onpointerdown = (e) => {
        const rect = cv.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * cv.width;
        const y = ((e.clientY - rect.top) / rect.height) * cv.height;
        drawing = true;
        lx = x;
        ly = y;
        triggerEvent(project, comp.id, 'Touched', runtime, callbacks, {
          touchX: String(Math.round(x)),
          touchY: String(Math.round(y)),
        });
      };
      cv.onpointermove = (e) => {
        if (!drawing) return;
        const rect = cv.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * cv.width;
        const y = ((e.clientY - rect.top) / rect.height) * cv.height;
        const col = p.strokeColor || '#fd3a25';
        const sw = p.strokeWidth || 4;
        ctx.strokeStyle = col;
        ctx.lineWidth = sw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (!runtime.canvasOps[comp.id]) runtime.canvasOps[comp.id] = [];
        runtime.canvasOps[comp.id].push({ action: 'line', x: lx, y: ly, x2: x, y2: y, size: sw, color: col });
        lx = x;
        ly = y;
      };
      cv.onpointerup = () => { drawing = false; };
      cv.onpointerleave = () => { drawing = false; };
    }
    el = cv;
  } else if (comp.type === 'Map') {
    const box = document.createElement('div');
    const lat = p.lat ?? 39.9255;
    const lng = p.lng ?? 32.8663;
    const h = p.height || 150;
    box.style.cssText = 'position:relative;border-radius:12px;overflow:hidden;border:1px solid #d4d4d8;';
    box.innerHTML = `
      <iframe src="https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.008},${lat - 0.008},${lng + 0.008},${lat + 0.008}&layer=mapnik&marker=${lat},${lng}" style="width:100%;height:${h}px;border:none;display:block;pointer-events:${interactive ? 'auto' : 'none'};"></iframe>
      <div style="position:absolute;bottom:6px;left:6px;background:rgba(9,9,11,0.82);color:#fff;font-size:10px;padding:2px 7px;border-radius:999px;">📍 ${p.text || 'Konum'} (${lat.toFixed(3)}, ${lng.toFixed(3)})</div>
    `;
    el = box;
  } else if (comp.type === 'WebViewer') {
    const fr = document.createElement('iframe');
    fr.src = p.url || 'about:blank';
    fr.style.cssText = `width:100%;height:${p.height || 150}px;border:1px solid #d4d4d8;border-radius:10px;background:#fff;pointer-events:${interactive ? 'auto' : 'none'};`;
    fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
    el = fr;
  } else if (comp.type === 'Image') {
    const img = document.createElement('img');
    img.src = p.imageUrl || '/logo.svg';
    img.alt = comp.id;
    img.style.cssText = `width:100%;max-height:${p.height || 110}px;object-fit:contain;display:block;margin:0 auto;border-radius:${p.borderRadius ?? 12}px;`;
    el = img;
  } else if (comp.type === 'Spacer') {
    const sp = document.createElement('div');
    sp.style.cssText = `height:${p.height || 14}px;${interactive ? '' : 'border:1px dashed #d4d4d8;border-radius:4px;'}`;
    el = sp;
  } else {
    const hr = document.createElement('hr');
    hr.style.cssText = `border:none;border-top:2px solid ${p.bgColor || '#e4e4e7'};margin:4px 0;`;
    el = hr;
  }

  wrap.appendChild(el);
  return wrap;
}

export function renderPhoneScreen(container: HTMLElement, opts: PhoneRenderOptions): void {
  container.innerHTML = '';
  const visibleRoots = opts.screen.components.filter((c) => {
    if (!c.visible) return false;
    if (c.parentId && opts.screen.components.some((p) => p.id === c.parentId)) return false;
    const pr = opts.propsMap[c.id] || c.props;
    if (opts.interactive && pr.isVisible === false) return false;
    return true;
  });

  if (!visibleRoots.length && !opts.interactive) {
    container.innerHTML = '<div class="empty-screen-hint">Soldaki paletten bileşen ekleyerek ekranı tasarla</div>';
    return;
  }

  for (const comp of visibleRoots) {
    container.appendChild(renderSingleComponent(comp, opts));
  }
}
