import { getComponentEvents } from '../palette';
import { exprToReadable } from '../runtime';
import type {
  EventHatBlock,
  EventTypeName,
  ProcedureDef,
  ScreenDef,
  SettablePropName,
  SoundPreset,
  StatementBlock,
  StudioProject,
  ValueExpr,
} from '../types';
import { openExprModal } from './exprModal';

export interface BlocksTargetSlot {
  hatId: string;
  bodyRef: StatementBlock[];
  label: string;
}

export interface BlocksViewOptions {
  drawerEl: HTMLElement;
  canvasEl: HTMLElement;
  project: StudioProject;
  screen: ScreenDef;
  selectedHatId: string;
  targetPath: string; // 'root' | '<stmtId>:then' | '<stmtId>:else' | '<stmtId>:loop'
  drawerQuery: string;
  onDrawerQuery: (q: string) => void;
  onSelectHat: (hatId: string, path?: string) => void;
  onAddEventHat: (targetId: string, event: EventTypeName) => void;
  onDeleteEventHat: (idx: number) => void;
  onAddProcedure: (name: string) => void;
  onDeleteProcedure: (idx: number) => void;
  onAddStatement: (st: StatementBlock) => void;
  onAddGlobalVar: (name: string, initialValue: string) => void;
  onDeleteGlobalVar: (idx: number) => void;
  onMutate: () => void;
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 7)}`;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeExprChip(
  expr: ValueExpr,
  project: StudioProject,
  screen: ScreenDef,
  onReplace: (next: ValueExpr) => void
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'expr-chip';
  btn.title = 'İfadeyi görsel olarak düzenle';
  btn.textContent = exprToReadable(expr);
  btn.onclick = (e) => {
    e.stopPropagation();
    openExprModal(expr, project, screen, onReplace);
  };
  return btn;
}

function renderStmtBlock(
  st: StatementBlock,
  parentArr: StatementBlock[],
  idx: number,
  hatId: string,
  opts: BlocksViewOptions
): HTMLElement {
  const { project, screen } = opts;
  const div = document.createElement('div');
  const cls =
    st.type === 'ifBlock' || st.type === 'repeatLoop' || st.type === 'openScreen' || st.type === 'closeScreen'
      ? 'stmt-ctrl'
      : st.type === 'setVar' || st.type === 'changeVar'
      ? 'stmt-var'
      : st.type === 'callProcedure'
      ? 'stmt-proc'
      : st.type === 'listAdd' || st.type === 'listRemoveAt' || st.type === 'listClear' || st.type === 'chartAddPoint' || st.type === 'canvasDraw'
      ? 'stmt-list'
      : st.type === 'setProperty'
      ? 'stmt-prop'
      : 'stmt-method';
  div.className = `stmt-block ${cls}`;

  const compOpts = screen.components.map((c) => `<option value="${esc(c.id)}">${esc(c.id)}</option>`).join('');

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
        <option value="checked">Checked</option>
        <option value="isVisible">Visible</option>
        <option value="timerEnabled">TimerEnabled</option>
        <option value="imageUrl">ImageUrl</option>
        <option value="url">Url</option>
        <option value="strokeColor">StrokeColor</option>
        <option value="chartLabels">ChartLabels</option>
        <option value="chartValues">ChartValues</option>
      </select>
      <span>to</span>
    `;
    const tSel = div.querySelector('[data-t]') as HTMLSelectElement;
    const pSel = div.querySelector('[data-p]') as HTMLSelectElement;
    tSel.value = st.targetId;
    pSel.value = st.prop;
    tSel.onchange = () => { st.targetId = tSel.value; opts.onMutate(); };
    pSel.onchange = () => { st.prop = pSel.value as SettablePropName; opts.onMutate(); };
    div.appendChild(makeExprChip(st.expr, project, screen, (nx) => { st.expr = nx; opts.onMutate(); }));
  } else if (st.type === 'setVar') {
    const vOpts = project.variables.map((v) => `<option value="${esc(v.name)}">${esc(v.name)}</option>`).join('');
    div.innerHTML = `<span>set global</span><select class="blk-inline-sel" data-v>${vOpts}</select><span>to</span>`;
    const vSel = div.querySelector('[data-v]') as HTMLSelectElement;
    vSel.value = st.name;
    vSel.onchange = () => { st.name = vSel.value; opts.onMutate(); };
    div.appendChild(makeExprChip(st.expr, project, screen, (nx) => { st.expr = nx; opts.onMutate(); }));
  } else if (st.type === 'changeVar') {
    div.innerHTML = `<span>change global <strong>${esc(st.name)}</strong> by</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'blk-inline-inp';
    inp.style.width = '58px';
    inp.value = String(st.delta);
    inp.onchange = () => { st.delta = Number(inp.value) || 0; opts.onMutate(); };
    div.appendChild(inp);
  } else if (st.type === 'callProcedure') {
    const pOpts = project.procedures.map((p) => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join('');
    div.innerHTML = `<span>call procedure</span><select class="blk-inline-sel" data-pr>${pOpts}</select>`;
    const pSel = div.querySelector('[data-pr]') as HTMLSelectElement;
    pSel.value = st.procName;
    pSel.onchange = () => { st.procName = pSel.value; opts.onMutate(); };
  } else if (st.type === 'openScreen') {
    const sOpts = project.screens.map((s) => `<option value="${esc(s.id)}">${esc(s.id)}</option>`).join('');
    div.innerHTML = `<span>open another screen</span><select class="blk-inline-sel" data-sc>${sOpts}</select><span>startValue:</span>`;
    const sSel = div.querySelector('[data-sc]') as HTMLSelectElement;
    sSel.value = st.screenId;
    sSel.onchange = () => { st.screenId = sSel.value; opts.onMutate(); };
    div.appendChild(makeExprChip(st.startValue, project, screen, (nx) => { st.startValue = nx; opts.onMutate(); }));
  } else if (st.type === 'closeScreen') {
    div.innerHTML = `<span>close screen (Önceki ekrana dön)</span>`;
  } else if (st.type === 'callNotifier' || st.type === 'callTTS' || st.type === 'callShare') {
    const label = st.type === 'callTTS' ? 'call TextToSpeech.Speak' : st.type === 'callShare' ? 'call Share.Text' : 'call Notifier.ShowAlert';
    div.innerHTML = `<span>${label}</span>`;
    div.appendChild(makeExprChip(st.expr, project, screen, (nx) => { st.expr = nx; opts.onMutate(); }));
  } else if (st.type === 'callSound') {
    div.innerHTML = `<span>call Sound.Play</span>
      <select class="blk-inline-sel" data-snd>
        <option value="beep">Beep</option><option value="success">Başarı (Melodi)</option>
        <option value="error">Hata</option><option value="chime">Zil (Chime)</option>
      </select>`;
    const sSel = div.querySelector('[data-snd]') as HTMLSelectElement;
    sSel.value = st.preset;
    sSel.onchange = () => { st.preset = sSel.value as SoundPreset; opts.onMutate(); };
  } else if (st.type === 'callVibrate') {
    div.innerHTML = `<span>call Vibrate (ms):</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'blk-inline-inp';
    inp.style.width = '64px';
    inp.value = String(st.durationMs);
    inp.onchange = () => { st.durationMs = Number(inp.value) || 200; opts.onMutate(); };
    div.appendChild(inp);
  } else if (st.type === 'callWebGet') {
    div.innerHTML = `<span>call ${esc(st.targetId)}.Get URL:</span>`;
    div.appendChild(makeExprChip(st.urlExpr, project, screen, (nx) => { st.urlExpr = nx; opts.onMutate(); }));
  } else if (st.type === 'callBarcodeScan' || st.type === 'callCamera' || st.type === 'callSpeech' || st.type === 'callLocation') {
    const names: Record<string, string> = {
      callBarcodeScan: 'DoScan (QR/Barkod)',
      callCamera: 'TakePicture (Kamera)',
      callSpeech: 'GetText (Ses Tanıma)',
      callLocation: 'ReadGPS (Konum)',
    };
    div.innerHTML = `<span>call ${esc(st.targetId)}.${names[st.type]}</span>`;
  } else if (st.type === 'tinyDbStore') {
    div.innerHTML = `<span>call TinyDB.StoreValue tag:</span>`;
    const inp = document.createElement('input');
    inp.className = 'blk-inline-inp';
    inp.style.width = '84px';
    inp.value = st.tag;
    inp.onchange = () => { st.tag = inp.value; opts.onMutate(); };
    div.appendChild(inp);
    div.appendChild(document.createTextNode(' val: '));
    div.appendChild(makeExprChip(st.expr, project, screen, (nx) => { st.expr = nx; opts.onMutate(); }));
  } else if (st.type === 'tinyDbClear') {
    div.innerHTML = `<span>call TinyDB.ClearTag "${esc(st.tag)}"</span>`;
  } else if (st.type === 'listAdd') {
    div.innerHTML = `<span>${esc(st.targetId)}.AddItem</span>`;
    div.appendChild(makeExprChip(st.expr, project, screen, (nx) => { st.expr = nx; opts.onMutate(); }));
  } else if (st.type === 'listRemoveAt') {
    div.innerHTML = `<span>${esc(st.targetId)}.RemoveAt</span>`;
    div.appendChild(makeExprChip(st.indexExpr, project, screen, (nx) => { st.indexExpr = nx; opts.onMutate(); }));
  } else if (st.type === 'listClear') {
    div.innerHTML = `<span>${esc(st.targetId)}.Clear</span>`;
  } else if (st.type === 'chartAddPoint') {
    div.innerHTML = `<span>${esc(st.targetId)}.AddPoint Etiket:</span>`;
    div.appendChild(makeExprChip(st.labelExpr, project, screen, (nx) => { st.labelExpr = nx; opts.onMutate(); }));
    div.appendChild(document.createTextNode(' Değer: '));
    div.appendChild(makeExprChip(st.valueExpr, project, screen, (nx) => { st.valueExpr = nx; opts.onMutate(); }));
  } else if (st.type === 'canvasDraw') {
    div.innerHTML = `<span>${esc(st.targetId)}.Draw(${st.action})</span>`;
    if (st.action !== 'clear' && st.x && st.y) {
      div.appendChild(document.createTextNode(' x:'));
      div.appendChild(makeExprChip(st.x, project, screen, (nx) => { st.x = nx; opts.onMutate(); }));
      div.appendChild(document.createTextNode(' y:'));
      div.appendChild(makeExprChip(st.y, project, screen, (nx) => { st.y = nx; opts.onMutate(); }));
    }
  } else if (st.type === 'ifBlock') {
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
    topRow.innerHTML = '<span>if</span>';
    topRow.appendChild(makeExprChip(st.condition, project, screen, (nx) => { st.condition = nx; opts.onMutate(); }));
    topRow.appendChild(document.createTextNode('then'));
    div.appendChild(topRow);

    const thenHead = document.createElement('div');
    thenHead.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:0.7rem;';
    const thenSlotBtn = document.createElement('button');
    thenSlotBtn.type = 'button';
    thenSlotBtn.className = 'slot-pick-btn';
    const isThenTarget = opts.selectedHatId === hatId && opts.targetPath === `${st.id}:then`;
    thenSlotBtn.textContent = isThenTarget ? '✓ Buraya Eklenecek' : '+ Then İçine Ekle';
    if (isThenTarget) thenSlotBtn.classList.add('active');
    thenSlotBtn.onclick = (e) => { e.stopPropagation(); opts.onSelectHat(hatId, `${st.id}:then`); };
    thenHead.appendChild(thenSlotBtn);
    div.appendChild(thenHead);

    const tBox = document.createElement('div');
    tBox.className = 'nested-body';
    st.thenBody.forEach((c, ci) => tBox.appendChild(renderStmtBlock(c, st.thenBody, ci, hatId, opts)));
    div.appendChild(tBox);

    const elseHead = document.createElement('div');
    elseHead.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:0.7rem;margin-top:3px;';
    elseHead.innerHTML = '<span>else</span>';
    const elseSlotBtn = document.createElement('button');
    elseSlotBtn.type = 'button';
    elseSlotBtn.className = 'slot-pick-btn';
    const isElseTarget = opts.selectedHatId === hatId && opts.targetPath === `${st.id}:else`;
    elseSlotBtn.textContent = isElseTarget ? '✓ Buraya Eklenecek' : '+ Else İçine Ekle';
    if (isElseTarget) elseSlotBtn.classList.add('active');
    elseSlotBtn.onclick = (e) => { e.stopPropagation(); opts.onSelectHat(hatId, `${st.id}:else`); };
    elseHead.appendChild(elseSlotBtn);
    div.appendChild(elseHead);

    const eBox = document.createElement('div');
    eBox.className = 'nested-body';
    st.elseBody.forEach((c, ci) => eBox.appendChild(renderStmtBlock(c, st.elseBody, ci, hatId, opts)));
    div.appendChild(eBox);
  } else if (st.type === 'repeatLoop') {
    div.style.flexDirection = 'column';
    div.style.alignItems = 'stretch';
    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
    topRow.innerHTML = '<span>repeat</span>';
    topRow.appendChild(makeExprChip(st.countExpr, project, screen, (nx) => { st.countExpr = nx; opts.onMutate(); }));
    topRow.appendChild(document.createTextNode('times (sayaç: ' + (st.indexVar || 'i') + ')'));
    const loopBtn = document.createElement('button');
    loopBtn.type = 'button';
    loopBtn.className = 'slot-pick-btn';
    const isLoopTarget = opts.selectedHatId === hatId && opts.targetPath === `${st.id}:loop`;
    loopBtn.textContent = isLoopTarget ? '✓ Buraya Eklenecek' : '+ Döngüye Ekle';
    if (isLoopTarget) loopBtn.classList.add('active');
    loopBtn.onclick = (e) => { e.stopPropagation(); opts.onSelectHat(hatId, `${st.id}:loop`); };
    topRow.appendChild(loopBtn);
    div.appendChild(topRow);

    const lBox = document.createElement('div');
    lBox.className = 'nested-body';
    st.body.forEach((c, ci) => lBox.appendChild(renderStmtBlock(c, st.body, ci, hatId, opts)));
    div.appendChild(lBox);
  }

  // Reorder + Delete controls
  const ctrl = document.createElement('div');
  ctrl.style.cssText = 'margin-left:auto;display:flex;gap:3px;';
  const mkBtn = (txt: string, title: string, fn: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = txt;
    b.title = title;
    b.style.cssText = 'background:rgba(0,0,0,0.28);border:none;color:#fff;border-radius:4px;padding:1px 5px;cursor:pointer;font-size:0.68rem;';
    b.onclick = (e) => { e.stopPropagation(); fn(); };
    return b;
  };
  if (idx > 0) {
    ctrl.appendChild(mkBtn('↑', 'Yukarı taşı', () => {
      [parentArr[idx - 1], parentArr[idx]] = [parentArr[idx], parentArr[idx - 1]];
      opts.onMutate();
    }));
  }
  if (idx < parentArr.length - 1) {
    ctrl.appendChild(mkBtn('↓', 'Aşağı taşı', () => {
      [parentArr[idx + 1], parentArr[idx]] = [parentArr[idx], parentArr[idx + 1]];
      opts.onMutate();
    }));
  }
  ctrl.appendChild(mkBtn('✕', 'Bloğu sil', () => {
    parentArr.splice(idx, 1);
    opts.onMutate();
  }));
  div.appendChild(ctrl);
  return div;
}

export function resolveTargetBody(
  screen: ScreenDef,
  project: StudioProject,
  selectedHatId: string,
  targetPath: string
): StatementBlock[] | null {
  const hat: EventHatBlock | ProcedureDef | undefined =
    screen.events.find((e) => e.id === selectedHatId) ||
    project.procedures.find((p) => p.id === selectedHatId) ||
    screen.events[0];
  if (!hat) return null;
  if (!targetPath || targetPath === 'root') return hat.body;

  const [stmtId, branch] = targetPath.split(':');
  const findNested = (list: StatementBlock[]): StatementBlock[] | null => {
    for (const s of list) {
      if (s.id === stmtId) {
        if (s.type === 'ifBlock') return branch === 'else' ? s.elseBody : s.thenBody;
        if (s.type === 'repeatLoop') return s.body;
      }
      if (s.type === 'ifBlock') {
        const res = findNested(s.thenBody) || findNested(s.elseBody);
        if (res) return res;
      } else if (s.type === 'repeatLoop') {
        const res = findNested(s.body);
        if (res) return res;
      }
    }
    return null;
  };
  return findNested(hat.body) || hat.body;
}

export function renderBlocksWorkspace(opts: BlocksViewOptions): void {
  const { drawerEl, canvasEl, project, screen, drawerQuery } = opts;

  const firstLbl = screen.components.find((c) => c.type === 'Label') || screen.components[0];
  const firstTxt = screen.components.find((c) => c.type === 'TextBox');
  const firstList = screen.components.find((c) => c.type === 'ListView');
  const firstChart = screen.components.find((c) => c.type === 'Chart');
  const firstCanvas = screen.components.find((c) => c.type === 'Canvas');
  const firstWeb = screen.components.find((c) => c.type === 'Web');
  const firstQr = screen.components.find((c) => c.type === 'BarcodeScanner');
  const firstCam = screen.components.find((c) => c.type === 'Camera');
  const firstSpeech = screen.components.find((c) => c.type === 'SpeechRecognizer');
  const firstLoc = screen.components.find((c) => c.type === 'LocationSensor');
  const q = drawerQuery.trim().toLowerCase();

  const evButtons: string[] = [];
  evButtons.push(`<button type="button" class="palette-btn" data-add-ev="${esc(screen.id)}:Initialize" style="border-left:4px solid #B8860B;">⚡ when ${esc(screen.id)}.Initialize</button>`);
  for (const c of screen.components) {
    for (const evName of getComponentEvents(c.type)) {
      evButtons.push(`<button type="button" class="palette-btn" data-add-ev="${esc(c.id)}:${evName}" style="border-left:4px solid #B8860B;">⚡ when ${esc(c.id)}.${evName}</button>`);
    }
  }

  const filterHtml = (html: string) => {
    if (!q) return html;
    return html.toLowerCase().includes(q) ? html : '';
  };

  drawerEl.innerHTML = `
    <input id="blkSearch" class="palette-search" placeholder="Blok ara (örn: QR, Web, Loop, Ses)..." value="${esc(drawerQuery)}" />

    <div class="palette-group-title">1. Olaylar (Events)</div>
    ${evButtons.filter((b) => !q || b.toLowerCase().includes(q)).join('')}

    <div class="palette-group-title">2. Kontrol, Döngü & Ekran</div>
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddIf" style="border-left:4px solid #B18E35;">🟨 if ... then ... else</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddLoop" style="border-left:4px solid #B18E35;">🔁 repeat N times</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddOpenScr" style="border-left:4px solid #B18E35;">📱 open another screen</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddCloseScr" style="border-left:4px solid #B18E35;">↩ close screen</button>')}

    <div class="palette-group-title">3. Bileşen Özellikleri</div>
    ${filterHtml(`<button type="button" class="palette-btn" id="blkAddSetProp" style="border-left:4px solid #42854A;">🟢 set ${esc(firstLbl?.id || 'lbl1')}.Text to ...</button>`)}

    <div class="palette-group-title">4. Listeler, Grafik & Tuval</div>
    ${firstList ? filterHtml(`<button type="button" class="palette-btn" id="blkAddList" style="border-left:4px solid #49A6D4;">🔵 ${esc(firstList.id)}.AddItem</button>`) : ''}
    ${firstList ? filterHtml(`<button type="button" class="palette-btn" id="blkAddListRem" style="border-left:4px solid #49A6D4;">🔵 ${esc(firstList.id)}.RemoveAt</button>`) : ''}
    ${firstChart ? filterHtml(`<button type="button" class="palette-btn" id="blkAddChartPt" style="border-left:4px solid #49A6D4;">📊 ${esc(firstChart.id)}.AddPoint</button>`) : ''}
    ${firstCanvas ? filterHtml(`<button type="button" class="palette-btn" id="blkAddCnvCircle" style="border-left:4px solid #49A6D4;">🎨 ${esc(firstCanvas.id)}.DrawCircle</button>`) : ''}
    ${firstCanvas ? filterHtml(`<button type="button" class="palette-btn" id="blkAddCnvClr" style="border-left:4px solid #49A6D4;">🧹 ${esc(firstCanvas.id)}.Clear</button>`) : ''}

    <div class="palette-group-title">5. Sensör, Medya, Ağ & AI</div>
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddNotif" style="border-left:4px solid #7D5BA6;">🔔 call Notifier.ShowAlert</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddTts" style="border-left:4px solid #7D5BA6;">🔊 call TextToSpeech.Speak</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddSound" style="border-left:4px solid #7D5BA6;">🎵 call Sound.Play</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddVibrate" style="border-left:4px solid #7D5BA6;">📳 call Vibrate</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddTiny" style="border-left:4px solid #7D5BA6;">💾 call TinyDB.StoreValue</button>')}
    ${filterHtml('<button type="button" class="palette-btn" id="blkAddShare" style="border-left:4px solid #7D5BA6;">📤 call Share.Text</button>')}
    ${firstWeb ? filterHtml(`<button type="button" class="palette-btn" id="blkAddWeb" style="border-left:4px solid #7D5BA6;">🌐 call ${esc(firstWeb.id)}.Get (API)</button>`) : ''}
    ${firstQr ? filterHtml(`<button type="button" class="palette-btn" id="blkAddQr" style="border-left:4px solid #7D5BA6;">📷 call ${esc(firstQr.id)}.DoScan</button>`) : ''}
    ${firstCam ? filterHtml(`<button type="button" class="palette-btn" id="blkAddCam" style="border-left:4px solid #7D5BA6;">📸 call ${esc(firstCam.id)}.TakePicture</button>`) : ''}
    ${firstSpeech ? filterHtml(`<button type="button" class="palette-btn" id="blkAddSpeech" style="border-left:4px solid #7D5BA6;">🎤 call ${esc(firstSpeech.id)}.GetText</button>`) : ''}
    ${firstLoc ? filterHtml(`<button type="button" class="palette-btn" id="blkAddLoc" style="border-left:4px solid #7D5BA6;">📍 call ${esc(firstLoc.id)}.ReadGPS</button>`) : ''}

    <div class="palette-group-title">6. Değişkenler & Prosedürler</div>
    <div style="display:flex;gap:4px;margin-bottom:6px;">
      <input id="newVarName" class="prop-input" placeholder="Değişken (örn: puan)" />
      <button type="button" id="addVarBtn" class="hdr-btn primary">+ Var</button>
    </div>
    ${project.variables
      .map(
        (v, vi) => `
      <div class="var-pill-row">
        <span>global <strong>${esc(v.name)}</strong> = "${esc(v.initialValue)}"</span>
        <button type="button" data-del-var="${vi}" title="Sil">✕</button>
      </div>`
      )
      .join('')}
    ${project.variables.length ? '<button type="button" class="palette-btn" id="blkAddSetVar" style="border-left:4px solid #D05F2D;">🟧 set global ...</button>' : ''}
    ${project.variables.length ? '<button type="button" class="palette-btn" id="blkAddChgVar" style="border-left:4px solid #D05F2D;">🟧 change global by ...</button>' : ''}

    <div style="display:flex;gap:4px;margin:8px 0 6px;">
      <input id="newProcName" class="prop-input" placeholder="Prosedür adı (örn: sifirla)" />
      <button type="button" id="addProcBtn" class="hdr-btn primary">+ Fonk</button>
    </div>
    ${project.procedures.length ? '<button type="button" class="palette-btn" id="blkAddCallProc" style="border-left:4px solid #7C5385;">🟣 call procedure ...</button>' : ''}
  `;

  const searchInp = drawerEl.querySelector('#blkSearch') as HTMLInputElement | null;
  searchInp?.addEventListener('input', () => {
    opts.onDrawerQuery(searchInp.value);
  });

  drawerEl.querySelectorAll('[data-add-ev]').forEach((b) => {
    b.addEventListener('click', () => {
      const [t, ev] = (b.getAttribute('data-add-ev') || '').split(':');
      opts.onAddEventHat(t, ev as EventTypeName);
    });
  });

  drawerEl.querySelectorAll('[data-del-var]').forEach((b) => {
    b.addEventListener('click', () => opts.onDeleteGlobalVar(Number(b.getAttribute('data-del-var'))));
  });

  drawerEl.querySelector('#blkAddSetProp')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'setProperty', targetId: firstLbl?.id || 'lbl1', prop: 'text', expr: { kind: 'literal', value: 'Merhaba!' } });
  });
  drawerEl.querySelector('#blkAddIf')?.addEventListener('click', () => {
    const cond: ValueExpr = firstTxt
      ? { kind: 'textOp', op: 'isEmpty', a: { kind: 'prop', targetId: firstTxt.id, prop: 'text' } }
      : { kind: 'compare', op: '>', left: { kind: 'literal', value: '10' }, right: { kind: 'literal', value: '5' } };
    opts.onAddStatement({ id: uid('st'), type: 'ifBlock', condition: cond, thenBody: [], elseBody: [] });
  });
  drawerEl.querySelector('#blkAddLoop')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'repeatLoop', countExpr: { kind: 'literal', value: '5' }, indexVar: 'i', body: [] });
  });
  drawerEl.querySelector('#blkAddOpenScr')?.addEventListener('click', () => {
    const targetScr = project.screens.find((s) => s.id !== screen.id)?.id || screen.id;
    opts.onAddStatement({ id: uid('st'), type: 'openScreen', screenId: targetScr, startValue: { kind: 'literal', value: 'Merhaba' } });
  });
  drawerEl.querySelector('#blkAddCloseScr')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'closeScreen' });
  });
  drawerEl.querySelector('#blkAddNotif')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'callNotifier', mode: 'alert', expr: { kind: 'literal', value: 'İşlem tamamlandı!' } });
  });
  drawerEl.querySelector('#blkAddTts')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'callTTS', expr: { kind: 'literal', value: 'Merhaba öğrenci' } });
  });
  drawerEl.querySelector('#blkAddSound')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'callSound', preset: 'success' });
  });
  drawerEl.querySelector('#blkAddVibrate')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'callVibrate', durationMs: 250 });
  });
  drawerEl.querySelector('#blkAddTiny')?.addEventListener('click', () => {
    opts.onAddStatement({
      id: uid('st'),
      type: 'tinyDbStore',
      tag: 'kayit',
      expr: firstTxt ? { kind: 'prop', targetId: firstTxt.id, prop: 'text' } : { kind: 'literal', value: 'veri' },
    });
  });
  drawerEl.querySelector('#blkAddShare')?.addEventListener('click', () => {
    opts.onAddStatement({ id: uid('st'), type: 'callShare', expr: { kind: 'literal', value: 'KampüsCep uygulamamdan selamlar!' } });
  });
  drawerEl.querySelector('#blkAddList')?.addEventListener('click', () => {
    if (firstList) {
      opts.onAddStatement({
        id: uid('st'),
        type: 'listAdd',
        targetId: firstList.id,
        expr: firstTxt ? { kind: 'prop', targetId: firstTxt.id, prop: 'text' } : { kind: 'literal', value: 'Yeni Madde' },
      });
    }
  });
  drawerEl.querySelector('#blkAddListRem')?.addEventListener('click', () => {
    if (firstList) opts.onAddStatement({ id: uid('st'), type: 'listRemoveAt', targetId: firstList.id, indexExpr: { kind: 'literal', value: '1' } });
  });
  drawerEl.querySelector('#blkAddChartPt')?.addEventListener('click', () => {
    if (firstChart) opts.onAddStatement({ id: uid('st'), type: 'chartAddPoint', targetId: firstChart.id, labelExpr: { kind: 'literal', value: 'Yeni' }, valueExpr: { kind: 'random', min: 20, max: 100 } });
  });
  drawerEl.querySelector('#blkAddCnvCircle')?.addEventListener('click', () => {
    if (firstCanvas) opts.onAddStatement({ id: uid('st'), type: 'canvasDraw', targetId: firstCanvas.id, action: 'circle', x: { kind: 'random', min: 30, max: 250 }, y: { kind: 'random', min: 30, max: 130 }, size: { kind: 'literal', value: '16' } });
  });
  drawerEl.querySelector('#blkAddCnvClr')?.addEventListener('click', () => {
    if (firstCanvas) opts.onAddStatement({ id: uid('st'), type: 'canvasDraw', targetId: firstCanvas.id, action: 'clear' });
  });
  drawerEl.querySelector('#blkAddWeb')?.addEventListener('click', () => {
    if (firstWeb) opts.onAddStatement({ id: uid('st'), type: 'callWebGet', targetId: firstWeb.id, urlExpr: { kind: 'literal', value: 'mock://duyurular' } });
  });
  drawerEl.querySelector('#blkAddQr')?.addEventListener('click', () => {
    if (firstQr) opts.onAddStatement({ id: uid('st'), type: 'callBarcodeScan', targetId: firstQr.id });
  });
  drawerEl.querySelector('#blkAddCam')?.addEventListener('click', () => {
    if (firstCam) opts.onAddStatement({ id: uid('st'), type: 'callCamera', targetId: firstCam.id });
  });
  drawerEl.querySelector('#blkAddSpeech')?.addEventListener('click', () => {
    if (firstSpeech) opts.onAddStatement({ id: uid('st'), type: 'callSpeech', targetId: firstSpeech.id });
  });
  drawerEl.querySelector('#blkAddLoc')?.addEventListener('click', () => {
    if (firstLoc) opts.onAddStatement({ id: uid('st'), type: 'callLocation', targetId: firstLoc.id });
  });
  drawerEl.querySelector('#addVarBtn')?.addEventListener('click', () => {
    const inp = drawerEl.querySelector('#newVarName') as HTMLInputElement;
    const name = inp.value.trim().replace(/\s+/g, '_');
    if (name) opts.onAddGlobalVar(name, '0');
  });
  drawerEl.querySelector('#blkAddSetVar')?.addEventListener('click', () => {
    if (project.variables[0]) opts.onAddStatement({ id: uid('st'), type: 'setVar', name: project.variables[0].name, expr: { kind: 'literal', value: '0' } });
  });
  drawerEl.querySelector('#blkAddChgVar')?.addEventListener('click', () => {
    if (project.variables[0]) opts.onAddStatement({ id: uid('st'), type: 'changeVar', name: project.variables[0].name, delta: 1 });
  });
  drawerEl.querySelector('#addProcBtn')?.addEventListener('click', () => {
    const inp = drawerEl.querySelector('#newProcName') as HTMLInputElement;
    const name = inp.value.trim().replace(/\s+/g, '_');
    if (name) opts.onAddProcedure(name);
  });
  drawerEl.querySelector('#blkAddCallProc')?.addEventListener('click', () => {
    if (project.procedures[0]) opts.onAddStatement({ id: uid('st'), type: 'callProcedure', procName: project.procedures[0].name });
  });

  // Canvas Rendering: Procedures + Screen Event Hats
  canvasEl.innerHTML = '';

  if (!screen.events.length && !project.procedures.length) {
    canvasEl.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted);">Soldan bir Olay Bloğu (when ...Click) veya Prosedür ekleyerek kodlamaya başla!</div>';
    return;
  }

  // Procedures first
  project.procedures.forEach((proc, pIdx) => {
    const hat = document.createElement('div');
    hat.className = 'hat-block proc-hat';
    hat.style.outline = proc.id === opts.selectedHatId ? '3px solid #fd3a25' : 'none';
    hat.onclick = () => opts.onSelectHat(proc.id, 'root');
    const head = document.createElement('div');
    head.className = 'hat-head';
    head.innerHTML = `<span>🟣 to ${esc(proc.name)} do ${proc.id === opts.selectedHatId && opts.targetPath === 'root' ? '(Seçili)' : ''}</span>`;
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = 'Sil';
    delBtn.style.cssText = 'background:rgba(0,0,0,0.28);border:none;color:#fff;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:0.72rem;';
    delBtn.onclick = (e) => { e.stopPropagation(); opts.onDeleteProcedure(pIdx); };
    head.appendChild(delBtn);
    hat.appendChild(head);

    const body = document.createElement('div');
    body.className = 'hat-body';
    if (!proc.body.length) body.innerHTML = '<span style="font-size:0.74rem;opacity:0.85;">Prosedür gövdesi boş — soldan komut ekle...</span>';
    proc.body.forEach((st, si) => body.appendChild(renderStmtBlock(st, proc.body, si, proc.id, opts)));
    hat.appendChild(body);
    canvasEl.appendChild(hat);
  });

  // Event Hats
  screen.events.forEach((ev, eIdx) => {
    const hat = document.createElement('div');
    hat.className = 'hat-block';
    hat.style.outline = ev.id === opts.selectedHatId ? '3px solid #fd3a25' : 'none';
    hat.onclick = () => opts.onSelectHat(ev.id, 'root');
    const head = document.createElement('div');
    head.className = 'hat-head';
    head.innerHTML = `<span>⚡ when ${esc(ev.targetId)}.${esc(ev.event)} do ${ev.id === opts.selectedHatId && opts.targetPath === 'root' ? '(Seçili)' : ''}</span>`;
    const delEv = document.createElement('button');
    delEv.type = 'button';
    delEv.textContent = 'Olayı Sil';
    delEv.style.cssText = 'background:rgba(0,0,0,0.28);border:none;color:#fff;border-radius:4px;padding:2px 7px;cursor:pointer;font-size:0.72rem;';
    delEv.onclick = (e) => { e.stopPropagation(); opts.onDeleteEventHat(eIdx); };
    head.appendChild(delEv);
    hat.appendChild(head);

    const body = document.createElement('div');
    body.className = 'hat-body';
    if (!ev.body.length) body.innerHTML = '<span style="font-size:0.74rem;opacity:0.85;">Bu olayı seç ve soldan komut blokları ekle...</span>';
    ev.body.forEach((st, si) => body.appendChild(renderStmtBlock(st, ev.body, si, ev.id, opts)));
    hat.appendChild(body);
    canvasEl.appendChild(hat);
  });
}
