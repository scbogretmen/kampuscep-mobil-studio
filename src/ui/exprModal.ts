import { exprToReadable } from '../runtime';
import type { EventArgName, ExprPropName, ScreenDef, StudioProject, ValueExpr } from '../types';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function simpleExprToInput(e: ValueExpr | undefined): { kind: 'literal' | 'var' | 'prop'; val: string; targetId?: string; prop?: ExprPropName } {
  if (!e) return { kind: 'literal', val: '' };
  if (e.kind === 'var') return { kind: 'var', val: e.name };
  if (e.kind === 'prop') return { kind: 'prop', val: e.targetId, targetId: e.targetId, prop: e.prop };
  if (e.kind === 'literal') return { kind: 'literal', val: e.value };
  return { kind: 'literal', val: exprToReadable(e) };
}

/** Visual Expression Builder modal supporting all 14 ValueExpr kinds. */
export function openExprModal(
  initial: ValueExpr,
  project: StudioProject,
  activeScreen: ScreenDef,
  onSave: (nextExpr: ValueExpr) => void
): void {
  const existing = document.getElementById('exprBuilderBackdrop');
  if (existing) existing.remove();

  let draft: ValueExpr = structuredClone(initial);

  const backdrop = document.createElement('div');
  backdrop.id = 'exprBuilderBackdrop';
  backdrop.className = 'tiw-modal-backdrop';

  const compOpts = activeScreen.components
    .map((c) => `<option value="${esc(c.id)}">${esc(c.id)} (${c.type})</option>`)
    .join('');

  const varOpts = project.variables.length
    ? project.variables.map((v) => `<option value="${esc(v.name)}">${esc(v.name)}</option>`).join('')
    : '<option value="sayac">sayac (Önce değişken ekle)</option>';

  const renderSlotControls = (slotName: string, cur: ValueExpr | undefined) => {
    const info = simpleExprToInput(cur);
    return `
      <div class="expr-subslot" data-slot="${slotName}">
        <select class="prop-input" data-slot-mode="${slotName}">
          <option value="literal" ${info.kind === 'literal' ? 'selected' : ''}>Sabit Değer / Metin</option>
          <option value="prop" ${info.kind === 'prop' ? 'selected' : ''}>Bileşen Özelliği</option>
          <option value="var" ${info.kind === 'var' ? 'selected' : ''}>Global Değişken</option>
        </select>
        <input class="prop-input" data-slot-lit="${slotName}" value="${esc(info.kind === 'literal' ? info.val : '')}" placeholder="Değer..." style="display:${info.kind === 'literal' ? 'block' : 'none'};" />
        <select class="prop-input" data-slot-comp="${slotName}" style="display:${info.kind === 'prop' ? 'block' : 'none'};">${compOpts}</select>
        <select class="prop-input" data-slot-cprop="${slotName}" style="display:${info.kind === 'prop' ? 'block' : 'none'};">
          <option value="text">text</option><option value="value">value</option><option value="checked">checked</option><option value="selection">selection</option>
        </select>
        <select class="prop-input" data-slot-var="${slotName}" style="display:${info.kind === 'var' ? 'block' : 'none'};">${varOpts}</select>
      </div>
    `;
  };

  const readSlot = (slotName: string): ValueExpr => {
    const mode = (backdrop.querySelector(`[data-slot-mode="${slotName}"]`) as HTMLSelectElement)?.value;
    if (mode === 'var') {
      const name = (backdrop.querySelector(`[data-slot-var="${slotName}"]`) as HTMLSelectElement)?.value || 'sayac';
      return { kind: 'var', name };
    }
    if (mode === 'prop') {
      const targetId = (backdrop.querySelector(`[data-slot-comp="${slotName}"]`) as HTMLSelectElement)?.value || activeScreen.components[0]?.id || 'lbl1';
      const prop = ((backdrop.querySelector(`[data-slot-cprop="${slotName}"]`) as HTMLSelectElement)?.value || 'text') as ExprPropName;
      return { kind: 'prop', targetId, prop };
    }
    const value = (backdrop.querySelector(`[data-slot-lit="${slotName}"]`) as HTMLInputElement)?.value ?? '';
    return { kind: 'literal', value };
  };

  const wireSlot = (slotName: string, cur: ValueExpr | undefined) => {
    const info = simpleExprToInput(cur);
    const mSel = backdrop.querySelector(`[data-slot-mode="${slotName}"]`) as HTMLSelectElement | null;
    const litEl = backdrop.querySelector(`[data-slot-lit="${slotName}"]`) as HTMLInputElement | null;
    const compEl = backdrop.querySelector(`[data-slot-comp="${slotName}"]`) as HTMLSelectElement | null;
    const cpEl = backdrop.querySelector(`[data-slot-cprop="${slotName}"]`) as HTMLSelectElement | null;
    const varEl = backdrop.querySelector(`[data-slot-var="${slotName}"]`) as HTMLSelectElement | null;
    if (info.kind === 'prop' && compEl && cpEl) {
      if (info.targetId) compEl.value = info.targetId;
      if (info.prop) cpEl.value = info.prop;
    } else if (info.kind === 'var' && varEl) {
      varEl.value = info.val;
    }
    if (mSel) {
      mSel.onchange = () => {
        const m = mSel.value;
        if (litEl) litEl.style.display = m === 'literal' ? 'block' : 'none';
        if (compEl) compEl.style.display = m === 'prop' ? 'block' : 'none';
        if (cpEl) cpEl.style.display = m === 'prop' ? 'block' : 'none';
        if (varEl) varEl.style.display = m === 'var' ? 'block' : 'none';
      };
    }
  };

  const renderBody = () => {
    let fieldsHtml = '';
    if (draft.kind === 'literal') {
      fieldsHtml = `<div class="prop-field"><label>Sabit Metin veya Sayı</label><input id="ebLit" class="prop-input" value="${esc(draft.value)}" /></div>`;
    } else if (draft.kind === 'var') {
      fieldsHtml = `<div class="prop-field"><label>Global Değişken</label><select id="ebVar" class="prop-input">${varOpts}</select></div>`;
    } else if (draft.kind === 'prop') {
      fieldsHtml = `
        <div class="prop-field"><label>Bileşen</label><select id="ebComp" class="prop-input">${compOpts}</select></div>
        <div class="prop-field"><label>Özellik</label>
          <select id="ebCompProp" class="prop-input">
            <option value="text">Text (Yazı)</option><option value="value">Value (Değer)</option><option value="checked">Checked (İşaretli)</option>
            <option value="selection">Selection (Seçim)</option><option value="selectionIndex">SelectionIndex</option>
            <option value="imageUrl">ImageUrl</option><option value="lat">Enlem (Lat)</option><option value="lng">Boylam (Lng)</option>
          </select>
        </div>`;
    } else if (draft.kind === 'eventArg') {
      fieldsHtml = `
        <div class="prop-field"><label>Olaydan Gelen Değer</label>
          <select id="ebArg" class="prop-input">
            <option value="scanResult">QR Sonucu (scanResult)</option>
            <option value="responseText">Web Yanıtı (responseText)</option>
            <option value="spokenText">Sesli Metin (spokenText)</option>
            <option value="selectedItem">Seçilen Liste Öğesi (selectedItem)</option>
            <option value="imageData">Çekilen Fotoğraf (imageData)</option>
            <option value="startValue">Ekran Açılış Verisi (startValue)</option>
            <option value="touchX">Tuval Dokunma X (touchX)</option>
            <option value="touchY">Tuval Dokunma Y (touchY)</option>
            <option value="latitude">GPS Enlem (latitude)</option>
            <option value="longitude">GPS Boylam (longitude)</option>
          </select>
        </div>`;
    } else if (draft.kind === 'math') {
      fieldsHtml = `
        <div class="prop-field"><label>Matematik İşlemi</label>
          <select id="ebMathOp" class="prop-input">
            <option value="+">+ (Toplama)</option><option value="-">- (Çıkarma)</option><option value="*">× (Çarpma)</option>
            <option value="/">÷ (Bölme)</option><option value="%">% (Mod/Kalan)</option><option value="pow">Üs (x^y)</option>
            <option value="round">Yuvarla</option><option value="abs">Mutlak Değer</option><option value="sqrt">Karekök</option>
          </select>
        </div>
        <div class="prop-field"><label>Sol Değer</label>${renderSlotControls('mL', draft.left)}</div>
        <div class="prop-field"><label>Sağ Değer (Tek parametreli işlemlerde gerekmez)</label>${renderSlotControls('mR', draft.right)}</div>`;
    } else if (draft.kind === 'compare') {
      fieldsHtml = `
        <div class="prop-field"><label>Karşılaştırma</label>
          <select id="ebCmpOp" class="prop-input">
            <option value="==">== (Eşittir)</option><option value="!=">!= (Eşit Değildir)</option>
            <option value=">">&gt; (Büyüktür)</option><option value="<">&lt; (Küçüktür)</option>
            <option value=">=">&gt;= (Büyük Eşit)</option><option value="<=">&lt;= (Küçük Eşit)</option>
          </select>
        </div>
        <div class="prop-field"><label>Sol</label>${renderSlotControls('cL', draft.left)}</div>
        <div class="prop-field"><label>Sağ</label>${renderSlotControls('cR', draft.right)}</div>`;
    } else if (draft.kind === 'logic') {
      fieldsHtml = `
        <div class="prop-field"><label>Mantık Operatörü</label>
          <select id="ebLogOp" class="prop-input">
            <option value="and">VE (AND)</option><option value="or">VEYA (OR)</option><option value="not">DEĞİL (NOT)</option>
          </select>
        </div>
        <div class="prop-field"><label>1. Koşul</label>${renderSlotControls('lL', draft.left)}</div>
        <div class="prop-field"><label>2. Koşul</label>${renderSlotControls('lR', draft.right)}</div>`;
    } else if (draft.kind === 'textOp') {
      fieldsHtml = `
        <div class="prop-field"><label>Metin İşlemi</label>
          <select id="ebTxtOp" class="prop-input">
            <option value="join">Birleştir (join A + B)</option><option value="isEmpty">Boş mu? (isEmpty)</option>
            <option value="contains">İçeriyor mu? (contains)</option><option value="length">Uzunluk (length)</option>
            <option value="upper">BÜYÜK HARF</option><option value="lower">küçük harf</option>
          </select>
        </div>
        <div class="prop-field"><label>Metin A</label>${renderSlotControls('tA', draft.a)}</div>
        <div class="prop-field"><label>Metin B</label>${renderSlotControls('tB', draft.b)}</div>`;
    } else if (draft.kind === 'random') {
      fieldsHtml = `
        <div class="prop-field"><label>Minimum Tam Sayı</label><input id="ebRMin" type="number" class="prop-input" value="${draft.min}" /></div>
        <div class="prop-field"><label>Maksimum Tam Sayı</label><input id="ebRMax" type="number" class="prop-input" value="${draft.max}" /></div>`;
    } else if (draft.kind === 'tinyDbGet') {
      fieldsHtml = `
        <div class="prop-field"><label>Etiket (Tag)</label><input id="ebTdbTag" class="prop-input" value="${esc(draft.tag)}" /></div>
        <div class="prop-field"><label>Yoksa Varsayılan Değer</label><input id="ebTdbFb" class="prop-input" value="${esc(draft.fallback)}" /></div>`;
    } else if (draft.kind === 'listOp') {
      fieldsHtml = `
        <div class="prop-field"><label>Liste İşlemi</label>
          <select id="ebLstOp" class="prop-input">
            <option value="pickRandom">Rastgele Öğe Seç</option><option value="length">Liste Uzunluğu</option>
            <option value="getAt">Sıradaki Öğeyi Al (1-tabanlı)</option><option value="contains">İçinde Var mı?</option>
          </select>
        </div>
        <div class="prop-field"><label>ListView veya Değişken Adı</label><input id="ebLstSrc" class="prop-input" value="${esc(draft.sourceId)}" /></div>
        <div class="prop-field"><label>Sıra / Aranan</label>${renderSlotControls('lstIdx', draft.indexOrItem)}</div>`;
    } else if (draft.kind === 'jsonGet') {
      fieldsHtml = `
        <div class="prop-field"><label>JSON Metni Kaynağı</label>${renderSlotControls('jSrc', draft.source)}</div>
        <div class="prop-field"><label>Alan Yolu (örn: items.0.baslik veya sicaklik)</label><input id="ebJPath" class="prop-input" value="${esc(draft.path)}" /></div>`;
    } else if (draft.kind === 'clockNow') {
      fieldsHtml = `
        <div class="prop-field"><label>Saat / Tarih Biçimi</label>
          <select id="ebClkFmt" class="prop-input">
            <option value="time">Saat (HH:MM:SS)</option><option value="date">Tarih (GG.AA.YYYY)</option>
            <option value="datetime">Tarih + Saat</option><option value="timestamp">Zaman Damgası (ms)</option>
          </select>
        </div>`;
    } else if (draft.kind === 'aiAnalyze') {
      fieldsHtml = `
        <div class="prop-field"><label>Yapay Zekâ Görevi</label>
          <select id="ebAiMode" class="prop-input">
            <option value="sentiment">Duygu Analizi (Pozitif/Negatif)</option><option value="category">Kategori Tahmini</option>
            <option value="summary">Kısa Özet</option><option value="reply">Akıllı Yanıt Üret</option>
          </select>
        </div>
        <div class="prop-field"><label>İncelenecek Metin</label>${renderSlotControls('aiIn', draft.input)}</div>`;
    }

    backdrop.innerHTML = `
      <div class="tiw-window expr-modal">
        <div class="tiw-titlebar">
          <span>🧩 İfade / Değer Oluşturucu</span>
          <button type="button" class="hdr-btn" id="ebClose">✕</button>
        </div>
        <div style="padding:1rem;max-height:76vh;overflow-y:auto;">
          <div style="background:var(--bg-subtle);padding:0.55rem 0.75rem;border-radius:10px;font-family:var(--font-mono);font-size:0.8rem;margin-bottom:0.8rem;">
            Önizleme: <strong>${esc(exprToReadable(draft))}</strong>
          </div>
          <div class="prop-field">
            <label>İfade Türü</label>
            <select id="ebKind" class="prop-input">
              <option value="literal" ${draft.kind === 'literal' ? 'selected' : ''}>Sabit Metin / Sayı</option>
              <option value="prop" ${draft.kind === 'prop' ? 'selected' : ''}>Bileşen Özelliği (Text, Value...)</option>
              <option value="var" ${draft.kind === 'var' ? 'selected' : ''}>Global Değişken</option>
              <option value="eventArg" ${draft.kind === 'eventArg' ? 'selected' : ''}>Olay Verisi (QR, Web, Ses, Ekran Verisi)</option>
              <option value="math" ${draft.kind === 'math' ? 'selected' : ''}>Matematik (+, -, *, /, %, √)</option>
              <option value="compare" ${draft.kind === 'compare' ? 'selected' : ''}>Karşılaştırma (==, &gt;, &lt;...)</option>
              <option value="logic" ${draft.kind === 'logic' ? 'selected' : ''}>Mantık (VE, VEYA, DEĞİL)</option>
              <option value="textOp" ${draft.kind === 'textOp' ? 'selected' : ''}>Metin İşlemleri (Birleştir, Boş mu...)</option>
              <option value="random" ${draft.kind === 'random' ? 'selected' : ''}>Rastgele Sayı</option>
              <option value="tinyDbGet" ${draft.kind === 'tinyDbGet' ? 'selected' : ''}>TinyDB Veri Oku</option>
              <option value="listOp" ${draft.kind === 'listOp' ? 'selected' : ''}>Liste İşlemleri</option>
              <option value="jsonGet" ${draft.kind === 'jsonGet' ? 'selected' : ''}>JSON Veri Ayrıştır (API)</option>
              <option value="clockNow" ${draft.kind === 'clockNow' ? 'selected' : ''}>Şu Anki Saat / Tarih</option>
              <option value="aiAnalyze" ${draft.kind === 'aiAnalyze' ? 'selected' : ''}>AI Asistan Analizi</option>
            </select>
          </div>
          ${fieldsHtml}
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:1rem;">
            <button type="button" class="hdr-btn" style="color:var(--text-main);border-color:var(--border-strong);" id="ebCancel">İptal</button>
            <button type="button" class="hdr-btn primary" id="ebSave">✓ Bloğa Uygula</button>
          </div>
        </div>
      </div>
    `;

    // Sync select values
    if (draft.kind === 'var') (backdrop.querySelector('#ebVar') as HTMLSelectElement).value = draft.name;
    if (draft.kind === 'prop') {
      (backdrop.querySelector('#ebComp') as HTMLSelectElement).value = draft.targetId;
      (backdrop.querySelector('#ebCompProp') as HTMLSelectElement).value = draft.prop;
    }
    if (draft.kind === 'eventArg') (backdrop.querySelector('#ebArg') as HTMLSelectElement).value = draft.arg;
    if (draft.kind === 'math') {
      (backdrop.querySelector('#ebMathOp') as HTMLSelectElement).value = draft.op;
      wireSlot('mL', draft.left);
      wireSlot('mR', draft.right);
    }
    if (draft.kind === 'compare') {
      (backdrop.querySelector('#ebCmpOp') as HTMLSelectElement).value = draft.op;
      wireSlot('cL', draft.left);
      wireSlot('cR', draft.right);
    }
    if (draft.kind === 'logic') {
      (backdrop.querySelector('#ebLogOp') as HTMLSelectElement).value = draft.op;
      wireSlot('lL', draft.left);
      wireSlot('lR', draft.right);
    }
    if (draft.kind === 'textOp') {
      (backdrop.querySelector('#ebTxtOp') as HTMLSelectElement).value = draft.op;
      wireSlot('tA', draft.a);
      wireSlot('tB', draft.b);
    }
    if (draft.kind === 'listOp') {
      (backdrop.querySelector('#ebLstOp') as HTMLSelectElement).value = draft.op;
      wireSlot('lstIdx', draft.indexOrItem);
    }
    if (draft.kind === 'jsonGet') wireSlot('jSrc', draft.source);
    if (draft.kind === 'clockNow') (backdrop.querySelector('#ebClkFmt') as HTMLSelectElement).value = draft.format;
    if (draft.kind === 'aiAnalyze') {
      (backdrop.querySelector('#ebAiMode') as HTMLSelectElement).value = draft.mode;
      wireSlot('aiIn', draft.input);
    }

    backdrop.querySelector('#ebClose')?.addEventListener('click', () => backdrop.remove());
    backdrop.querySelector('#ebCancel')?.addEventListener('click', () => backdrop.remove());
    backdrop.querySelector('#ebKind')?.addEventListener('change', (e) => {
      const k = (e.target as HTMLSelectElement).value as ValueExpr['kind'];
      const firstId = activeScreen.components[0]?.id || 'lbl1';
      const firstVar = project.variables[0]?.name || 'sayac';
      if (k === 'literal') draft = { kind: 'literal', value: '' };
      else if (k === 'var') draft = { kind: 'var', name: firstVar };
      else if (k === 'prop') draft = { kind: 'prop', targetId: firstId, prop: 'text' };
      else if (k === 'eventArg') draft = { kind: 'eventArg', arg: 'scanResult' };
      else if (k === 'math') draft = { kind: 'math', op: '+', left: { kind: 'literal', value: '10' }, right: { kind: 'literal', value: '5' } };
      else if (k === 'compare') draft = { kind: 'compare', op: '>', left: { kind: 'var', name: firstVar }, right: { kind: 'literal', value: '0' } };
      else if (k === 'logic') draft = { kind: 'logic', op: 'and', left: { kind: 'literal', value: 'true' }, right: { kind: 'literal', value: 'true' } };
      else if (k === 'textOp') draft = { kind: 'textOp', op: 'join', a: { kind: 'literal', value: 'Sonuç: ' }, b: { kind: 'var', name: firstVar } };
      else if (k === 'random') draft = { kind: 'random', min: 1, max: 100 };
      else if (k === 'tinyDbGet') draft = { kind: 'tinyDbGet', tag: 'kayit', fallback: '' };
      else if (k === 'listOp') draft = { kind: 'listOp', op: 'pickRandom', sourceId: firstId };
      else if (k === 'jsonGet') draft = { kind: 'jsonGet', source: { kind: 'eventArg', arg: 'responseText' }, path: 'items.0.baslik' };
      else if (k === 'clockNow') draft = { kind: 'clockNow', format: 'datetime' };
      else draft = { kind: 'aiAnalyze', mode: 'sentiment', input: { kind: 'prop', targetId: firstId, prop: 'text' } };
      renderBody();
    });

    backdrop.querySelector('#ebSave')?.addEventListener('click', () => {
      if (draft.kind === 'literal') draft.value = (backdrop.querySelector('#ebLit') as HTMLInputElement).value;
      else if (draft.kind === 'var') draft.name = (backdrop.querySelector('#ebVar') as HTMLSelectElement).value;
      else if (draft.kind === 'prop') {
        draft.targetId = (backdrop.querySelector('#ebComp') as HTMLSelectElement).value;
        draft.prop = (backdrop.querySelector('#ebCompProp') as HTMLSelectElement).value as ExprPropName;
      } else if (draft.kind === 'eventArg') {
        draft.arg = (backdrop.querySelector('#ebArg') as HTMLSelectElement).value as EventArgName;
      } else if (draft.kind === 'math') {
        draft.op = (backdrop.querySelector('#ebMathOp') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'math' }>['op'];
        draft.left = readSlot('mL');
        draft.right = readSlot('mR');
      } else if (draft.kind === 'compare') {
        draft.op = (backdrop.querySelector('#ebCmpOp') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'compare' }>['op'];
        draft.left = readSlot('cL');
        draft.right = readSlot('cR');
      } else if (draft.kind === 'logic') {
        draft.op = (backdrop.querySelector('#ebLogOp') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'logic' }>['op'];
        draft.left = readSlot('lL');
        draft.right = readSlot('lR');
      } else if (draft.kind === 'textOp') {
        draft.op = (backdrop.querySelector('#ebTxtOp') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'textOp' }>['op'];
        draft.a = readSlot('tA');
        draft.b = readSlot('tB');
      } else if (draft.kind === 'random') {
        draft.min = Number((backdrop.querySelector('#ebRMin') as HTMLInputElement).value) || 0;
        draft.max = Number((backdrop.querySelector('#ebRMax') as HTMLInputElement).value) || 100;
      } else if (draft.kind === 'tinyDbGet') {
        draft.tag = (backdrop.querySelector('#ebTdbTag') as HTMLInputElement).value;
        draft.fallback = (backdrop.querySelector('#ebTdbFb') as HTMLInputElement).value;
      } else if (draft.kind === 'listOp') {
        draft.op = (backdrop.querySelector('#ebLstOp') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'listOp' }>['op'];
        draft.sourceId = (backdrop.querySelector('#ebLstSrc') as HTMLInputElement).value;
        draft.indexOrItem = readSlot('lstIdx');
      } else if (draft.kind === 'jsonGet') {
        draft.source = readSlot('jSrc');
        draft.path = (backdrop.querySelector('#ebJPath') as HTMLInputElement).value;
      } else if (draft.kind === 'clockNow') {
        draft.format = (backdrop.querySelector('#ebClkFmt') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'clockNow' }>['format'];
      } else if (draft.kind === 'aiAnalyze') {
        draft.mode = (backdrop.querySelector('#ebAiMode') as HTMLSelectElement).value as Extract<ValueExpr, { kind: 'aiAnalyze' }>['mode'];
        draft.input = readSlot('aiIn');
      }
      backdrop.remove();
      onSave(draft);
    });
  };

  renderBody();
  document.body.appendChild(backdrop);
}
