import type {
  ComponentProps,
  EventTypeName,
  SoundPreset,
  StatementBlock,
  StudioProject,
  ValueExpr,
} from './types';

export interface LogEntry {
  time: string;
  level: 'info' | 'event' | 'net' | 'warn';
  text: string;
}

export interface CanvasOp {
  action: 'circle' | 'rect' | 'text' | 'line';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  size: number;
  color: string;
  text?: string;
}

export type PendingSensor =
  | null
  | { kind: 'qr' | 'camera' | 'speech' | 'location'; targetId: string };

export interface RuntimeState {
  currentScreenId: string;
  screenStack: string[];
  startValue: string;
  screens: Record<string, Record<string, ComponentProps>>;
  variables: Record<string, string>;
  eventArgs: Record<string, string>;
  logs: LogEntry[];
  toast: string | null;
  dialog: { title: string; message: string } | null;
  shaking: boolean;
  canvasOps: Record<string, CanvasOp[]>;
  pendingSensor: PendingSensor;
}

export interface RuntimeCallbacks {
  onUpdate?: () => void;
}

export const TINYDB_PREFIX = 'mobilStudio_tinydb_';

const MOCK_ENDPOINTS: Record<string, unknown> = {
  'mock://duyurular': {
    okul: 'MTAL Bilişim Teknolojileri',
    guncelleme: '2026-12-16',
    items: [
      { id: 1, baslik: 'TÜBİTAK 4006 Bilim Fuarı başvuruları başladı!', kategori: 'Etkinlik' },
      { id: 2, baslik: 'Mobil Uygulamalar dersi dönem projesi teslimi Cuma 17:00', kategori: 'Ders' },
      { id: 3, baslik: 'Atölye B bilgisayarlarına Android Studio & Studio v2 kuruldu', kategori: 'Duyuru' },
    ],
  },
  'mock://yemekhane': {
    gun: 'Çarşamba',
    kalori: 740,
    corba: 'Mercimek Çorbası',
    anaYemek: 'Izgara Köfte & Pilav',
    tatli: 'Sütlaç',
  },
  'mock://havadurumu': {
    sehir: 'Ankara',
    sicaklik: 12,
    durum: 'Parçalı Bulutlu',
    nem: '%54',
  },
  'mock://sozluk': {
    terim: 'TinyDB',
    aciklama: 'Verileri cihaz hafızasında kalıcı olarak saklayan anahtar-değer veritabanı bileşeni.',
  },
};

function nowStamp(): string {
  const d = new Date();
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function pushLog(state: RuntimeState, level: LogEntry['level'], text: string): void {
  state.logs.unshift({ time: nowStamp(), level, text });
  if (state.logs.length > 60) state.logs.length = 60;
}

export function createRuntimeState(project: StudioProject): RuntimeState {
  const screens: Record<string, Record<string, ComponentProps>> = {};
  for (const sc of project.screens) {
    const map: Record<string, ComponentProps> = {};
    for (const c of sc.components) {
      map[c.id] = { ...c.props };
    }
    screens[sc.id] = map;
  }
  const variables: Record<string, string> = {};
  for (const v of project.variables) {
    variables[v.name] = v.initialValue;
  }
  const firstScreen = project.screens.some((s) => s.id === project.activeScreenId)
    ? project.activeScreenId
    : project.screens[0]?.id || 'Screen1';

  return {
    currentScreenId: firstScreen,
    screenStack: [],
    startValue: '',
    screens,
    variables,
    eventArgs: {},
    logs: [{ time: nowStamp(), level: 'info', text: `Test in Web başlatıldı (${firstScreen}).` }],
    toast: null,
    dialog: null,
    shaking: false,
    canvasOps: {},
    pendingSensor: null,
  };
}

export function getScreenPropsMap(state: RuntimeState, screenId?: string): Record<string, ComponentProps> {
  const sid = screenId || state.currentScreenId;
  if (!state.screens[sid]) state.screens[sid] = {};
  return state.screens[sid];
}

export function getTinyDbEntries(projectName: string): Array<{ key: string; tag: string; value: string }> {
  const prefix = `${TINYDB_PREFIX}${projectName}_`;
  const out: Array<{ key: string; tag: string; value: string }> = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        out.push({ key: k, tag: k.slice(prefix.length), value: localStorage.getItem(k) ?? '' });
      }
    }
  } catch {
    // ignore storage errors
  }
  return out.sort((a, b) => a.tag.localeCompare(b.tag, 'tr'));
}

export function playSound(preset: SoundPreset, freq = 660, durationMs = 180): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playNote = (f: number, delay: number, dur: number, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(f, ctx.currentTime + delay);
      gain.gain.setValueAtTime(0.14, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + dur / 1000 + 0.02);
    };

    if (preset === 'success') {
      playNote(523.25, 0, 120, 'triangle');
      playNote(659.25, 0.1, 120, 'triangle');
      playNote(783.99, 0.2, 200, 'triangle');
    } else if (preset === 'error') {
      playNote(220, 0, 140, 'sawtooth');
      playNote(175, 0.14, 220, 'sawtooth');
    } else if (preset === 'chime') {
      playNote(880, 0, 160, 'sine');
      playNote(1174.66, 0.12, 260, 'sine');
    } else if (preset === 'tone') {
      playNote(freq, 0, durationMs, 'sine');
    } else {
      playNote(720, 0, 140, 'sine');
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore audio restrictions
  }
}

export function runAiAnalyze(mode: 'sentiment' | 'category' | 'summary' | 'reply', text: string): string {
  const clean = text.trim();
  if (!clean) return 'Metin boş.';
  const lower = clean.toLowerCase();

  if (mode === 'sentiment') {
    const posWords = ['harika', 'güzel', 'süper', 'başarılı', 'mutlu', 'teşekkür', 'iyi', 'kolay', 'mükemmel', 'sevdim'];
    const negWords = ['kötü', 'zor', 'hata', 'bozuk', 'arıza', 'üzgün', 'sorun', 'geç', 'eksik', 'çalışmıyor'];
    let score = 0;
    posWords.forEach((w) => { if (lower.includes(w)) score++; });
    negWords.forEach((w) => { if (lower.includes(w)) score--; });
    if (score > 0) return 'Pozitif 😊';
    if (score < 0) return 'Negatif 😟';
    return 'Nötr 😐';
  }

  if (mode === 'category') {
    if (/(sınav|yazılı|quiz|test|puan|not)/.test(lower)) return '📝 Sınav & Değerlendirme';
    if (/(ödev|proje|teslim|sunum|araştırma)/.test(lower)) return '📚 Ödev & Proje';
    if (/(c#|kod|program|döngü|blok|app|html|css|js|python)/.test(lower)) return '💻 Yazılım & Kodlama';
    if (/(arıza|bozuk|tamir|kablo|klavye|ekran|ağ|internet)/.test(lower)) return '🔧 Teknik Destek & Donanım';
    if (/(etkinlik|şenlik|fuar|kulüp|toplantı|gezi)/.test(lower)) return '🎉 Okul Etkinliği';
    return '📌 Genel Bilişim Notu';
  }

  if (mode === 'summary') {
    const words = clean.split(/\s+/);
    return words.length <= 7 ? clean : `${words.slice(0, 7).join(' ')}... (${words.length} kelime)`;
  }

  // reply
  if (lower.includes('merhaba') || lower.includes('selam')) {
    return 'Merhaba! Bilişim asistanın hazır. Ödev, kodlama veya okul planlaman için yardımcı olabilirim.';
  }
  if (lower.includes('hata') || lower.includes('sorun')) {
    return 'İpucu: Önce bloklardaki değişken adlarını ve bileşen özelliklerini kontrol etmeyi dene.';
  }
  return `"${clean.slice(0, 32)}${clean.length > 32 ? '...' : ''}" notun incelendi ve önceliklendirildi.`;
}

function lookupJsonPath(raw: string, path: string): string {
  try {
    const parsed = JSON.parse(raw) as unknown;
    const parts = path.split('.').map((p) => p.trim()).filter(Boolean);
    let cur: unknown = parsed;
    for (const part of parts) {
      if (cur === null || cur === undefined) return '';
      if (Array.isArray(cur)) {
        const idx = Number(part);
        cur = Number.isInteger(idx) ? cur[idx] : undefined;
      } else if (typeof cur === 'object') {
        cur = (cur as Record<string, unknown>)[part];
      } else {
        return '';
      }
    }
    if (cur === null || cur === undefined) return '';
    return typeof cur === 'object' ? JSON.stringify(cur) : String(cur);
  } catch {
    return '';
  }
}

export function evalExpr(expr: ValueExpr, state: RuntimeState, project: StudioProject): string {
  const compMap = getScreenPropsMap(state);
  switch (expr.kind) {
    case 'literal':
      return expr.value;
    case 'var':
      return state.variables[expr.name] ?? '';
    case 'eventArg':
      if (expr.arg === 'startValue') return state.startValue;
      return state.eventArgs[expr.arg] ?? '';
    case 'prop': {
      const p = compMap[expr.targetId];
      if (!p) return '';
      if (expr.prop === 'checked') return String(Boolean(p.checked));
      if (expr.prop === 'value') return String(p.value ?? 0);
      if (expr.prop === 'imageUrl') return String(p.imageUrl ?? '');
      if (expr.prop === 'lat') return String(p.lat ?? 0);
      if (expr.prop === 'lng') return String(p.lng ?? 0);
      if (expr.prop === 'selection') return String(p.text ?? '');
      if (expr.prop === 'selectionIndex') {
        const items = (p.items || '').split(',').map((s) => s.trim());
        const idx = items.indexOf(p.text || '');
        return String(idx >= 0 ? idx + 1 : 0);
      }
      return String(p.text ?? '');
    }
    case 'math': {
      const l = Number(evalExpr(expr.left, state, project)) || 0;
      const r = expr.right ? Number(evalExpr(expr.right, state, project)) || 0 : 0;
      let res = 0;
      if (expr.op === '+') res = l + r;
      else if (expr.op === '-') res = l - r;
      else if (expr.op === '*') res = l * r;
      else if (expr.op === '/') res = r !== 0 ? l / r : 0;
      else if (expr.op === '%') res = r !== 0 ? l % r : 0;
      else if (expr.op === 'pow') res = Math.pow(l, r);
      else if (expr.op === 'round') res = Math.round(l);
      else if (expr.op === 'abs') res = Math.abs(l);
      else if (expr.op === 'sqrt') res = l >= 0 ? Math.sqrt(l) : 0;
      return Number.isInteger(res) ? String(res) : Number(res.toFixed(2)).toString();
    }
    case 'compare': {
      const lRaw = evalExpr(expr.left, state, project);
      const rRaw = evalExpr(expr.right, state, project);
      const lNum = Number(lRaw);
      const rNum = Number(rRaw);
      const bothNum = lRaw.trim() !== '' && rRaw.trim() !== '' && !isNaN(lNum) && !isNaN(rNum);
      if (expr.op === '==') return String(bothNum ? lNum === rNum : lRaw === rRaw);
      if (expr.op === '!=') return String(bothNum ? lNum !== rNum : lRaw !== rRaw);
      if (expr.op === '>') return String(lNum > rNum);
      if (expr.op === '<') return String(lNum < rNum);
      if (expr.op === '>=') return String(lNum >= rNum);
      if (expr.op === '<=') return String(lNum <= rNum);
      return 'false';
    }
    case 'logic': {
      const l = evalExpr(expr.left, state, project) === 'true';
      if (expr.op === 'not') return String(!l);
      const r = expr.right ? evalExpr(expr.right, state, project) === 'true' : false;
      if (expr.op === 'and') return String(l && r);
      return String(l || r);
    }
    case 'textOp': {
      const a = evalExpr(expr.a, state, project);
      const b = expr.b ? evalExpr(expr.b, state, project) : '';
      const c = expr.c ? evalExpr(expr.c, state, project) : '';
      if (expr.op === 'join') return a + b;
      if (expr.op === 'isEmpty') return String(a.trim().length === 0);
      if (expr.op === 'contains') return String(a.toLowerCase().includes(b.toLowerCase()));
      if (expr.op === 'length') return String(a.length);
      if (expr.op === 'upper') return a.toLocaleUpperCase('tr-TR');
      if (expr.op === 'lower') return a.toLocaleLowerCase('tr-TR');
      if (expr.op === 'replace') return a.split(b).join(c);
      return a;
    }
    case 'random': {
      const min = Math.ceil(expr.min);
      const max = Math.floor(expr.max);
      return String(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    case 'tinyDbGet': {
      try {
        const val = localStorage.getItem(`${TINYDB_PREFIX}${project.name}_${expr.tag}`);
        return val !== null ? val : expr.fallback;
      } catch {
        return expr.fallback;
      }
    }
    case 'listOp': {
      const compItems = compMap[expr.sourceId]?.items;
      const raw = compItems !== undefined ? compItems : state.variables[expr.sourceId] || '';
      const arr = raw.split(',').map((s) => s.trim()).filter(Boolean);
      if (expr.op === 'length') return String(arr.length);
      if (expr.op === 'pickRandom') {
        return arr.length ? arr[Math.floor(Math.random() * arr.length)] : '';
      }
      if (expr.op === 'getAt') {
        const idx = (Number(expr.indexOrItem ? evalExpr(expr.indexOrItem, state, project) : '1') || 1) - 1;
        return arr[idx] ?? '';
      }
      if (expr.op === 'contains') {
        const needle = expr.indexOrItem ? evalExpr(expr.indexOrItem, state, project).trim().toLowerCase() : '';
        return String(arr.some((x) => x.toLowerCase() === needle));
      }
      return '';
    }
    case 'jsonGet': {
      const src = evalExpr(expr.source, state, project);
      return lookupJsonPath(src, expr.path);
    }
    case 'clockNow': {
      const d = new Date();
      if (expr.format === 'time') return d.toLocaleTimeString('tr-TR');
      if (expr.format === 'date') return d.toLocaleDateString('tr-TR');
      if (expr.format === 'timestamp') return String(Date.now());
      return `${d.toLocaleDateString('tr-TR')} ${d.toLocaleTimeString('tr-TR')}`;
    }
    case 'aiAnalyze': {
      const inp = evalExpr(expr.input, state, project);
      return runAiAnalyze(expr.mode, inp);
    }
  }
}

export function executeStatements(
  stmts: StatementBlock[],
  state: RuntimeState,
  project: StudioProject,
  callbacks: RuntimeCallbacks = {},
  depth = 0
): void {
  if (depth > 15) {
    pushLog(state, 'warn', 'Maksimum prosedür derinliğine (15) ulaşıldı.');
    return;
  }

  for (const st of stmts) {
    const compMap = getScreenPropsMap(state);

    switch (st.type) {
      case 'setProperty': {
        const target = compMap[st.targetId];
        if (!target) break;
        const val = evalExpr(st.expr, state, project);
        if (st.prop === 'isVisible') target.isVisible = val === 'true';
        else if (st.prop === 'checked') target.checked = val === 'true';
        else if (st.prop === 'timerEnabled') target.timerEnabled = val === 'true';
        else if (st.prop === 'value') target.value = Number(val) || 0;
        else if (st.prop === 'lat') target.lat = Number(val) || 0;
        else if (st.prop === 'lng') target.lng = Number(val) || 0;
        else if (st.prop === 'bgColor') target.bgColor = val;
        else if (st.prop === 'textColor') target.textColor = val;
        else if (st.prop === 'strokeColor') target.strokeColor = val;
        else if (st.prop === 'imageUrl') target.imageUrl = val;
        else if (st.prop === 'url') target.url = val;
        else if (st.prop === 'chartValues') target.chartValues = val;
        else if (st.prop === 'chartLabels') target.chartLabels = val;
        else target.text = val;
        pushLog(state, 'info', `${st.targetId}.${st.prop} = "${val.slice(0, 60)}"`);
        break;
      }
      case 'setVar': {
        const val = evalExpr(st.expr, state, project);
        state.variables[st.name] = val;
        pushLog(state, 'info', `global ${st.name} = "${val}"`);
        break;
      }
      case 'changeVar': {
        const cur = Number(state.variables[st.name] ?? 0) || 0;
        const delta = st.deltaExpr ? Number(evalExpr(st.deltaExpr, state, project)) || 0 : st.delta;
        state.variables[st.name] = String(cur + delta);
        break;
      }
      case 'ifBlock': {
        const cond = evalExpr(st.condition, state, project) === 'true';
        executeStatements(cond ? st.thenBody : st.elseBody, state, project, callbacks, depth);
        break;
      }
      case 'repeatLoop': {
        const rawCount = Math.floor(Number(evalExpr(st.countExpr, state, project)) || 0);
        const count = Math.max(0, Math.min(200, rawCount));
        for (let i = 1; i <= count; i++) {
          if (st.indexVar) state.variables[st.indexVar] = String(i);
          executeStatements(st.body, state, project, callbacks, depth);
        }
        break;
      }
      case 'callProcedure': {
        const proc = project.procedures.find((p) => p.name === st.procName);
        if (proc) {
          pushLog(state, 'event', `Prosedür çağrıldı: ${proc.name}()`);
          executeStatements(proc.body, state, project, callbacks, depth + 1);
        }
        break;
      }
      case 'openScreen': {
        if (project.screens.some((s) => s.id === st.screenId)) {
          state.screenStack.push(state.currentScreenId);
          state.startValue = evalExpr(st.startValue, state, project);
          state.currentScreenId = st.screenId;
          pushLog(state, 'event', `Ekran açıldı: ${st.screenId} (veri: "${state.startValue}")`);
          triggerEvent(project, st.screenId, 'Initialize', state, callbacks, { startValue: state.startValue });
        }
        break;
      }
      case 'closeScreen': {
        const prev = state.screenStack.pop();
        if (prev) {
          state.currentScreenId = prev;
          pushLog(state, 'event', `Önceki ekrana dönüldü: ${prev}`);
        }
        break;
      }
      case 'callNotifier': {
        const msg = evalExpr(st.expr, state, project);
        if (st.mode === 'dialog') {
          state.dialog = { title: 'Bilgi Mesajı', message: msg };
        } else {
          state.toast = msg;
        }
        pushLog(state, 'info', `Notifier: "${msg}"`);
        break;
      }
      case 'callTTS': {
        const msg = evalExpr(st.expr, state, project);
        pushLog(state, 'info', `🔊 TTS: "${msg}"`);
        try {
          if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(msg);
            u.lang = 'tr-TR';
            window.speechSynthesis.speak(u);
          }
        } catch {
          // ignore
        }
        break;
      }
      case 'callSound': {
        playSound(st.preset, st.freq, st.durationMs);
        pushLog(state, 'info', `🎵 Ses çalındı (${st.preset})`);
        break;
      }
      case 'callVibrate': {
        state.shaking = true;
        try {
          if ('vibrate' in navigator) navigator.vibrate(st.durationMs || 200);
        } catch {
          // ignore
        }
        pushLog(state, 'info', `📳 Titreşim (${st.durationMs || 200} ms)`);
        window.setTimeout(() => {
          state.shaking = false;
          callbacks.onUpdate?.();
        }, 420);
        break;
      }
      case 'callWebGet': {
        const url = evalExpr(st.urlExpr, state, project).trim();
        pushLog(state, 'net', `🌐 GET ${url}`);
        if (url in MOCK_ENDPOINTS) {
          const text = JSON.stringify(MOCK_ENDPOINTS[url], null, 2);
          window.setTimeout(() => {
            pushLog(state, 'net', `✓ 200 OK (Örnek Sınıf API): ${url}`);
            triggerEvent(project, st.targetId, 'GotText', state, callbacks, { responseText: text });
            callbacks.onUpdate?.();
          }, 120);
        } else {
          fetch(url)
            .then((res) => res.text())
            .then((text) => {
              pushLog(state, 'net', `✓ Yanıt alındı (${text.length} bayt)`);
              triggerEvent(project, st.targetId, 'GotText', state, callbacks, { responseText: text });
              callbacks.onUpdate?.();
            })
            .catch((err) => {
              const msg = JSON.stringify({ error: String(err) });
              pushLog(state, 'warn', `Ağ hatası: ${String(err)}`);
              triggerEvent(project, st.targetId, 'GotText', state, callbacks, { responseText: msg });
              callbacks.onUpdate?.();
            });
        }
        break;
      }
      case 'callBarcodeScan': {
        state.pendingSensor = { kind: 'qr', targetId: st.targetId };
        pushLog(state, 'event', `📷 QR tarayıcı açıldı (${st.targetId})`);
        break;
      }
      case 'callCamera': {
        state.pendingSensor = { kind: 'camera', targetId: st.targetId };
        pushLog(state, 'event', `📸 Kamera açıldı (${st.targetId})`);
        break;
      }
      case 'callSpeech': {
        state.pendingSensor = { kind: 'speech', targetId: st.targetId };
        pushLog(state, 'event', `🎤 Ses dinleme açıldı (${st.targetId})`);
        break;
      }
      case 'callLocation': {
        state.pendingSensor = { kind: 'location', targetId: st.targetId };
        pushLog(state, 'event', `📍 Konum sensörü okunuyor (${st.targetId})`);
        break;
      }
      case 'tinyDbStore': {
        const val = evalExpr(st.expr, state, project);
        try {
          localStorage.setItem(`${TINYDB_PREFIX}${project.name}_${st.tag}`, val);
          pushLog(state, 'info', `💾 TinyDB["${st.tag}"] = "${val.slice(0, 40)}"`);
        } catch {
          // ignore
        }
        break;
      }
      case 'tinyDbClear': {
        try {
          localStorage.removeItem(`${TINYDB_PREFIX}${project.name}_${st.tag}`);
          pushLog(state, 'info', `🗑️ TinyDB["${st.tag}"] silindi`);
        } catch {
          // ignore
        }
        break;
      }
      case 'listAdd': {
        const val = evalExpr(st.expr, state, project).trim();
        const target = compMap[st.targetId];
        if (target && val) {
          const arr = (target.items || '').split(',').map((s) => s.trim()).filter(Boolean);
          arr.unshift(val);
          target.items = arr.join(',');
          target.text = arr.join(',');
          pushLog(state, 'info', `📋 ${st.targetId} + "${val}"`);
        } else if (st.targetId in state.variables && val) {
          const arr = (state.variables[st.targetId] || '').split(',').map((s) => s.trim()).filter(Boolean);
          arr.push(val);
          state.variables[st.targetId] = arr.join(',');
        }
        break;
      }
      case 'listRemoveAt': {
        const idx = (Number(evalExpr(st.indexExpr, state, project)) || 1) - 1;
        const target = compMap[st.targetId];
        if (target) {
          const arr = (target.items || '').split(',').map((s) => s.trim()).filter(Boolean);
          if (idx >= 0 && idx < arr.length) {
            const removed = arr.splice(idx, 1);
            target.items = arr.join(',');
            target.text = arr.join(',');
            pushLog(state, 'info', `📋 ${st.targetId} silindi: "${removed[0]}"`);
          }
        }
        break;
      }
      case 'listClear': {
        const target = compMap[st.targetId];
        if (target) {
          target.items = '';
          target.text = '';
          pushLog(state, 'info', `🗑️ ${st.targetId} temizlendi`);
        }
        break;
      }
      case 'canvasDraw': {
        if (st.action === 'clear') {
          state.canvasOps[st.targetId] = [];
          pushLog(state, 'info', `🎨 ${st.targetId} tuvali temizlendi`);
        } else {
          if (!state.canvasOps[st.targetId]) state.canvasOps[st.targetId] = [];
          const x = Number(st.x ? evalExpr(st.x, state, project) : '120') || 120;
          const y = Number(st.y ? evalExpr(st.y, state, project) : '80') || 80;
          const size = Number(st.size ? evalExpr(st.size, state, project) : '18') || 18;
          const color = st.color || compMap[st.targetId]?.strokeColor || '#fd3a25';
          const text = st.text ? evalExpr(st.text, state, project) : '';
          state.canvasOps[st.targetId].push({ action: st.action, x, y, size, color, text });
          pushLog(state, 'info', `🎨 ${st.targetId}.Draw(${st.action})`);
        }
        break;
      }
      case 'chartAddPoint': {
        const target = compMap[st.targetId];
        if (target) {
          const lbl = evalExpr(st.labelExpr, state, project).trim() || 'Veri';
          const num = Number(evalExpr(st.valueExpr, state, project)) || 0;
          const labels = (target.chartLabels || '').split(',').map((s) => s.trim()).filter(Boolean);
          const vals = (target.chartValues || '').split(',').map((s) => s.trim()).filter(Boolean);
          labels.push(lbl);
          vals.push(String(num));
          target.chartLabels = labels.join(',');
          target.chartValues = vals.join(',');
          pushLog(state, 'info', `📊 ${st.targetId} + (${lbl}: ${num})`);
        }
        break;
      }
      case 'callShare': {
        const text = evalExpr(st.expr, state, project);
        pushLog(state, 'info', `📤 Paylaşıldı: "${text.slice(0, 40)}"`);
        if (navigator.share) {
          navigator.share({ title: project.name, text }).catch(() => {
            state.dialog = { title: 'Paylaşım Önizlemesi', message: text };
            callbacks.onUpdate?.();
          });
        } else {
          state.dialog = { title: 'Paylaşım (Panoya Hazır)', message: text };
        }
        break;
      }
    }
  }
}

export function triggerEvent(
  project: StudioProject,
  targetId: string,
  event: EventTypeName,
  state: RuntimeState,
  callbacks: RuntimeCallbacks = {},
  args: Record<string, string> = {}
): void {
  const screen = project.screens.find((s) => s.id === state.currentScreenId);
  if (!screen) return;
  const matching = screen.events.filter((e) => e.targetId === targetId && e.event === event);
  if (!matching.length) return;
  const prevArgs = state.eventArgs;
  state.eventArgs = { ...prevArgs, ...args };
  if (event !== 'Timer') {
    pushLog(state, 'event', `⚡ ${targetId}.${event}`);
  }
  for (const ev of matching) {
    executeStatements(ev.body, state, project, callbacks, 0);
  }
  state.eventArgs = prevArgs;
}

export function exprToReadable(expr: ValueExpr): string {
  switch (expr.kind) {
    case 'literal':
      return `"${expr.value}"`;
    case 'var':
      return `global.${expr.name}`;
    case 'eventArg':
      return `olay.${expr.arg}`;
    case 'prop':
      return `${expr.targetId}.${expr.prop}`;
    case 'math':
      if (!expr.right) return `${expr.op}(${exprToReadable(expr.left)})`;
      return `(${exprToReadable(expr.left)} ${expr.op} ${exprToReadable(expr.right)})`;
    case 'compare':
      return `(${exprToReadable(expr.left)} ${expr.op} ${exprToReadable(expr.right)})`;
    case 'logic':
      if (expr.op === 'not') return `DEĞİL(${exprToReadable(expr.left)})`;
      return `(${exprToReadable(expr.left)} ${expr.op === 'and' ? 'VE' : 'VEYA'} ${expr.right ? exprToReadable(expr.right) : 'false'})`;
    case 'textOp':
      if (expr.op === 'isEmpty') return `boşMu(${exprToReadable(expr.a)})`;
      if (expr.op === 'length') return `uzunluk(${exprToReadable(expr.a)})`;
      if (expr.op === 'upper') return `BÜYÜK(${exprToReadable(expr.a)})`;
      if (expr.op === 'lower') return `küçük(${exprToReadable(expr.a)})`;
      if (expr.op === 'contains') return `içerir(${exprToReadable(expr.a)}, ${expr.b ? exprToReadable(expr.b) : '""'})`;
      if (expr.op === 'replace') return `değiştir(${exprToReadable(expr.a)}, ${expr.b ? exprToReadable(expr.b) : '""'} → ${expr.c ? exprToReadable(expr.c) : '""'})`;
      return `${exprToReadable(expr.a)} + ${expr.b ? exprToReadable(expr.b) : '""'}`;
    case 'random':
      return `rastgele(${expr.min}..${expr.max})`;
    case 'tinyDbGet':
      return `TinyDB.oku("${expr.tag}")`;
    case 'listOp':
      if (expr.op === 'length') return `listeUzunluk(${expr.sourceId})`;
      if (expr.op === 'getAt') return `${expr.sourceId}[${expr.indexOrItem ? exprToReadable(expr.indexOrItem) : '1'}]`;
      if (expr.op === 'contains') return `listedeVarMı(${expr.sourceId}, ${expr.indexOrItem ? exprToReadable(expr.indexOrItem) : '""'})`;
      return `rastgeleÖğe(${expr.sourceId})`;
    case 'jsonGet':
      return `JSON(${exprToReadable(expr.source)}).${expr.path}`;
    case 'clockNow':
      return `Şimdi(${expr.format})`;
    case 'aiAnalyze':
      return `AI.${expr.mode}(${exprToReadable(expr.input)})`;
  }
}

export function generateJsPreview(project: StudioProject): string {
  const lines: string[] = [];
  lines.push(`// Proje: ${project.name} (KampüsCep Studio v2 -> ES6 JavaScript)`);
  for (const v of project.variables) {
    lines.push(`let ${v.name} = ${JSON.stringify(v.initialValue)};`);
  }
  if (project.variables.length) lines.push('');

  const renderStmts = (stmts: StatementBlock[], indent = '  '): string[] => {
    const out: string[] = [];
    for (const s of stmts) {
      if (s.type === 'setProperty') out.push(`${indent}${s.targetId}.${s.prop} = ${exprToReadable(s.expr)};`);
      else if (s.type === 'setVar') out.push(`${indent}${s.name} = ${exprToReadable(s.expr)};`);
      else if (s.type === 'changeVar') out.push(`${indent}${s.name} += ${s.deltaExpr ? exprToReadable(s.deltaExpr) : s.delta};`);
      else if (s.type === 'callProcedure') out.push(`${indent}${s.procName}();`);
      else if (s.type === 'openScreen') out.push(`${indent}openScreen("${s.screenId}", ${exprToReadable(s.startValue)});`);
      else if (s.type === 'closeScreen') out.push(`${indent}closeScreen();`);
      else if (s.type === 'callNotifier') out.push(`${indent}notify(${exprToReadable(s.expr)});`);
      else if (s.type === 'callTTS') out.push(`${indent}speechSynthesis.speak(${exprToReadable(s.expr)});`);
      else if (s.type === 'callSound') out.push(`${indent}playSound("${s.preset}");`);
      else if (s.type === 'callVibrate') out.push(`${indent}navigator.vibrate(${s.durationMs});`);
      else if (s.type === 'callWebGet') out.push(`${indent}fetch(${exprToReadable(s.urlExpr)}).then(r => r.text());`);
      else if (s.type === 'callBarcodeScan') out.push(`${indent}${s.targetId}.scan();`);
      else if (s.type === 'callCamera') out.push(`${indent}${s.targetId}.takePicture();`);
      else if (s.type === 'callSpeech') out.push(`${indent}${s.targetId}.listen();`);
      else if (s.type === 'callLocation') out.push(`${indent}navigator.geolocation.getCurrentPosition(...);`);
      else if (s.type === 'tinyDbStore') out.push(`${indent}localStorage.setItem("${s.tag}", ${exprToReadable(s.expr)});`);
      else if (s.type === 'tinyDbClear') out.push(`${indent}localStorage.removeItem("${s.tag}");`);
      else if (s.type === 'listAdd') out.push(`${indent}${s.targetId}.items.unshift(${exprToReadable(s.expr)});`);
      else if (s.type === 'listRemoveAt') out.push(`${indent}${s.targetId}.items.splice((${exprToReadable(s.indexExpr)}) - 1, 1);`);
      else if (s.type === 'listClear') out.push(`${indent}${s.targetId}.items = [];`);
      else if (s.type === 'canvasDraw') out.push(`${indent}${s.targetId}.draw("${s.action}");`);
      else if (s.type === 'chartAddPoint') out.push(`${indent}${s.targetId}.addPoint(${exprToReadable(s.labelExpr)}, ${exprToReadable(s.valueExpr)});`);
      else if (s.type === 'callShare') out.push(`${indent}navigator.share({ text: ${exprToReadable(s.expr)} });`);
      else if (s.type === 'ifBlock') {
        out.push(`${indent}if (${exprToReadable(s.condition)}) {`);
        out.push(...renderStmts(s.thenBody, indent + '  '));
        if (s.elseBody.length) {
          out.push(`${indent}} else {`);
          out.push(...renderStmts(s.elseBody, indent + '  '));
        }
        out.push(`${indent}}`);
      } else if (s.type === 'repeatLoop') {
        const iv = s.indexVar || 'i';
        out.push(`${indent}for (let ${iv} = 1; ${iv} <= ${exprToReadable(s.countExpr)}; ${iv}++) {`);
        out.push(...renderStmts(s.body, indent + '  '));
        out.push(`${indent}}`);
      }
    }
    return out;
  };

  for (const proc of project.procedures) {
    lines.push(`function ${proc.name}() {`);
    lines.push(...renderStmts(proc.body));
    lines.push('}\n');
  }

  for (const sc of project.screens) {
    lines.push(`// === Ekran: ${sc.id} (${sc.title}) ===`);
    for (const ev of sc.events) {
      lines.push(`on("${ev.targetId}.${ev.event}", () => {`);
      lines.push(...renderStmts(ev.body));
      lines.push('});\n');
    }
  }
  return lines.join('\n');
}

export function generatePythonPreview(project: StudioProject): string {
  const lines: string[] = [];
  lines.push(`# Proje: ${project.name} (KampüsCep Studio v2 -> Python Eşdeğeri)`);
  for (const v of project.variables) {
    lines.push(`${v.name} = ${JSON.stringify(v.initialValue)}`);
  }
  if (project.variables.length) lines.push('');

  const renderStmts = (stmts: StatementBlock[], indent = '    '): string[] => {
    const out: string[] = [];
    if (!stmts.length) return [`${indent}pass`];
    for (const s of stmts) {
      if (s.type === 'setProperty') out.push(`${indent}${s.targetId}.${s.prop} = ${exprToReadable(s.expr)}`);
      else if (s.type === 'setVar') out.push(`${indent}${s.name} = ${exprToReadable(s.expr)}`);
      else if (s.type === 'changeVar') out.push(`${indent}${s.name} += ${s.deltaExpr ? exprToReadable(s.deltaExpr) : s.delta}`);
      else if (s.type === 'callProcedure') out.push(`${indent}${s.procName}()`);
      else if (s.type === 'openScreen') out.push(`${indent}open_screen("${s.screenId}", ${exprToReadable(s.startValue)})`);
      else if (s.type === 'closeScreen') out.push(`${indent}close_screen()`);
      else if (s.type === 'callNotifier') out.push(`${indent}print("BİLDİRİM:", ${exprToReadable(s.expr)})`);
      else if (s.type === 'callTTS') out.push(`${indent}tts_speak(${exprToReadable(s.expr)})`);
      else if (s.type === 'callSound') out.push(`${indent}play_sound("${s.preset}")`);
      else if (s.type === 'callVibrate') out.push(`${indent}vibrate(${s.durationMs})`);
      else if (s.type === 'callWebGet') out.push(`${indent}requests.get(${exprToReadable(s.urlExpr)})`);
      else if (s.type === 'callBarcodeScan') out.push(`${indent}${s.targetId}.scan_qr()`);
      else if (s.type === 'callCamera') out.push(`${indent}${s.targetId}.take_picture()`);
      else if (s.type === 'callSpeech') out.push(`${indent}${s.targetId}.listen_speech()`);
      else if (s.type === 'callLocation') out.push(`${indent}${s.targetId}.get_gps()`);
      else if (s.type === 'tinyDbStore') out.push(`${indent}tinydb.store("${s.tag}", ${exprToReadable(s.expr)})`);
      else if (s.type === 'tinyDbClear') out.push(`${indent}tinydb.delete("${s.tag}")`);
      else if (s.type === 'listAdd') out.push(`${indent}${s.targetId}.insert(0, ${exprToReadable(s.expr)})`);
      else if (s.type === 'listRemoveAt') out.push(`${indent}${s.targetId}.pop((${exprToReadable(s.indexExpr)}) - 1)`);
      else if (s.type === 'listClear') out.push(`${indent}${s.targetId}.clear()`);
      else if (s.type === 'canvasDraw') out.push(`${indent}${s.targetId}.draw("${s.action}")`);
      else if (s.type === 'chartAddPoint') out.push(`${indent}${s.targetId}.append(${exprToReadable(s.labelExpr)}, ${exprToReadable(s.valueExpr)})`);
      else if (s.type === 'callShare') out.push(`${indent}share_text(${exprToReadable(s.expr)})`);
      else if (s.type === 'ifBlock') {
        out.push(`${indent}if ${exprToReadable(s.condition)}:`);
        out.push(...renderStmts(s.thenBody, indent + '    '));
        if (s.elseBody.length) {
          out.push(`${indent}else:`);
          out.push(...renderStmts(s.elseBody, indent + '    '));
        }
      } else if (s.type === 'repeatLoop') {
        const iv = s.indexVar || 'i';
        out.push(`${indent}for ${iv} in range(1, int(${exprToReadable(s.countExpr)}) + 1):`);
        out.push(...renderStmts(s.body, indent + '    '));
      }
    }
    return out;
  };

  for (const proc of project.procedures) {
    lines.push(`def ${proc.name}():`);
    lines.push(...renderStmts(proc.body));
    lines.push('');
  }

  for (const sc of project.screens) {
    lines.push(`# === Ekran: ${sc.id} (${sc.title}) ===`);
    for (const ev of sc.events) {
      lines.push(`@when("${ev.targetId}.${ev.event}")`);
      lines.push(`def on_${ev.targetId}_${ev.event}():`);
      lines.push(...renderStmts(ev.body));
      lines.push('');
    }
  }
  return lines.join('\n');
}

export function exportStandaloneHtml(project: StudioProject): string {
  const safeJson = JSON.stringify(project).replace(/</g, '\\u003c');
  const firstScreen = project.screens[0];
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<title>${firstScreen?.title || project.name}</title>
<style>
  *{box-sizing:border-box;}
  body{margin:0;font-family:'Urbanist','Segoe UI',Arial,sans-serif;background:#09090b;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:12px;}
  .phone{width:100%;max-width:400px;background:#f4f4f5;border-radius:26px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.5);border:6px solid #27272a;position:relative;}
  .bar{color:#fff;padding:14px 16px;font-weight:700;font-size:1.05rem;display:flex;justify-content:space-between;align-items:center;}
  .body{padding:14px;display:flex;flex-direction:column;gap:8px;min-height:520px;max-height:78vh;overflow-y:auto;}
  input,select,textarea{width:100%;padding:9px 11px;border:1px solid #d4d4d8;border-radius:10px;font-size:14px;font-family:inherit;}
  button{border:none;padding:10px 14px;cursor:pointer;font-family:inherit;}
  .list-item{background:#fff;border:1px solid #e4e4e7;padding:8px 10px;border-radius:8px;font-size:14px;cursor:pointer;}
  .toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:#09090b;color:#fef08a;padding:10px 16px;border-radius:999px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:99;}
  .card{box-shadow:0 2px 8px rgba(0,0,0,.06);border:1px solid #e4e4e7;display:flex;flex-direction:column;}
  .row{display:flex;flex-wrap:wrap;align-items:center;}
  .row > *{flex:1;min-width:90px;}
</style>
</head>
<body>
<div class="phone" id="phone">
  <div class="bar" id="bar"><span id="barTitle"></span><span style="font-size:11px;opacity:.8;">PWA Ready</span></div>
  <div class="body" id="app"></div>
</div>
<script>
const P=${safeJson};
const MOCK=${JSON.stringify(MOCK_ENDPOINTS).replace(/</g, '\\u003c')};
const S={sid:P.activeScreenId||P.screens[0].id,stack:[],startVal:'',c:{},v:{},ea:{},cops:{}};
P.screens.forEach(sc=>{S.c[sc.id]={};sc.components.forEach(x=>S.c[sc.id][x.id]=Object.assign({},x.props));});
P.variables.forEach(x=>S.v[x.name]=x.initialValue);
function snd(pr){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const x=new C(),o=x.createOscillator(),g=x.createGain();o.frequency.value=pr==='error'?200:pr==='success'?680:740;g.gain.value=0.12;o.connect(g);g.connect(x.destination);o.start();o.stop(x.currentTime+0.18);}catch(e){}}
function ai(m,t){const l=t.toLowerCase();if(m==='sentiment')return /harika|güzel|iyi|başarılı/.test(l)?'Pozitif 😊':/kötü|hata|sorun|bozuk/.test(l)?'Negatif 😟':'Nötr 😐';if(m==='category')return /ödev|proje/.test(l)?'📚 Ödev & Proje':/sınav|test/.test(l)?'📝 Sınav':'💻 Bilişim Notu';return t.slice(0,40);}
function jget(r,p){try{let c=JSON.parse(r);for(const k of p.split('.')){if(c==null)return '';c=Array.isArray(c)?c[+k]:c[k];}return c==null?'':typeof c==='object'?JSON.stringify(c):String(c);}catch{return '';}}
function evExpr(e){
  const cm=S.c[S.sid]||{};
  if(!e)return '';
  if(e.kind==='literal')return e.value;
  if(e.kind==='var')return S.v[e.name]??'';
  if(e.kind==='eventArg')return e.arg==='startValue'?S.startVal:(S.ea[e.arg]??'');
  if(e.kind==='prop'){const p=cm[e.targetId]||{};return e.prop==='checked'?String(!!p.checked):e.prop==='value'?String(p.value??0):String(p.text??'');}
  if(e.kind==='math'){const l=Number(evExpr(e.left))||0,r=e.right?Number(evExpr(e.right))||0:0;return String(e.op==='+'?l+r:e.op==='-'?l-r:e.op==='*'?l*r:e.op==='/'?(r?+(l/r).toFixed(2):0):e.op==='%'?(r?l%r:0):e.op==='round'?Math.round(l):e.op==='abs'?Math.abs(l):Math.sqrt(Math.max(0,l)));}
  if(e.kind==='compare'){const l=evExpr(e.left),r=evExpr(e.right),ln=+l,rn=+r,n=l!==''&&r!==''&&!isNaN(ln)&&!isNaN(rn);return String(e.op==='=='?(n?ln===rn:l===r):e.op==='!='?(n?ln!==rn:l!==r):e.op==='>'?ln>rn:e.op==='<'?ln<rn:e.op==='>='?ln>=rn:ln<=rn);}
  if(e.kind==='logic'){const l=evExpr(e.left)==='true';if(e.op==='not')return String(!l);const r=e.right?evExpr(e.right)==='true':false;return String(e.op==='and'?l&&r:l||r);}
  if(e.kind==='textOp'){const a=evExpr(e.a),b=e.b?evExpr(e.b):'';return e.op==='isEmpty'?String(!a.trim()):e.op==='join'?a+b:e.op==='length'?String(a.length):e.op==='upper'?a.toUpperCase():e.op==='lower'?a.toLowerCase():e.op==='contains'?String(a.toLowerCase().includes(b.toLowerCase())):a;}
  if(e.kind==='random')return String(Math.floor(Math.random()*(e.max-e.min+1))+e.min);
  if(e.kind==='tinyDbGet')return localStorage.getItem('mobilStudio_tinydb_'+P.name+'_'+e.tag)??e.fallback;
  if(e.kind==='listOp'){const raw=(cm[e.sourceId]?.items)||S.v[e.sourceId]||'';const a=raw.split(',').filter(Boolean);if(e.op==='length')return String(a.length);if(e.op==='pickRandom')return a[Math.floor(Math.random()*a.length)]||'';return '';}
  if(e.kind==='jsonGet')return jget(evExpr(e.source),e.path);
  if(e.kind==='clockNow')return new Date().toLocaleTimeString('tr-TR');
  if(e.kind==='aiAnalyze')return ai(e.mode,evExpr(e.input));
  return '';
}
function run(stmts,d=0){
  if(d>15)return;
  const cm=S.c[S.sid]||{};
  stmts.forEach(s=>{
    if(s.type==='setProperty'&&cm[s.targetId]){const v=evExpr(s.expr);if(s.prop==='isVisible'||s.prop==='checked'||s.prop==='timerEnabled')cm[s.targetId][s.prop]=v==='true';else if(s.prop==='value'||s.prop==='lat'||s.prop==='lng')cm[s.targetId][s.prop]=Number(v)||0;else cm[s.targetId][s.prop]=v;}
    else if(s.type==='setVar')S.v[s.name]=evExpr(s.expr);
    else if(s.type==='changeVar')S.v[s.name]=String((Number(S.v[s.name])||0)+(s.deltaExpr?Number(evExpr(s.deltaExpr))||0:s.delta));
    else if(s.type==='ifBlock')run(evExpr(s.condition)==='true'?s.thenBody:s.elseBody,d);
    else if(s.type==='repeatLoop'){const n=Math.min(200,Math.max(0,+evExpr(s.countExpr)||0));for(let i=1;i<=n;i++){if(s.indexVar)S.v[s.indexVar]=String(i);run(s.body,d);}}
    else if(s.type==='callProcedure'){const p=P.procedures.find(x=>x.name===s.procName);if(p)run(p.body,d+1);}
    else if(s.type==='openScreen'){S.stack.push(S.sid);S.startVal=evExpr(s.startValue);S.sid=s.screenId;fire(S.sid,'Initialize');}
    else if(s.type==='closeScreen'){const prev=S.stack.pop();if(prev)S.sid=prev;}
    else if(s.type==='callNotifier'){const d=document.createElement('div');d.className='toast';d.textContent=evExpr(s.expr);document.body.appendChild(d);setTimeout(()=>d.remove(),2600);}
    else if(s.type==='callTTS'&&'speechSynthesis'in window){const u=new SpeechSynthesisUtterance(evExpr(s.expr));u.lang='tr-TR';speechSynthesis.speak(u);}
    else if(s.type==='callSound')snd(s.preset);
    else if(s.type==='callWebGet'){const u=evExpr(s.urlExpr);if(MOCK[u])fire(s.targetId,'GotText',{responseText:JSON.stringify(MOCK[u])});else fetch(u).then(r=>r.text()).then(t=>fire(s.targetId,'GotText',{responseText:t})).catch(()=>{});}
    else if(s.type==='callBarcodeScan'){const v=prompt('QR / Barkod İçeriği:', 'Atölye-B-104');if(v!==null)fire(s.targetId,'AfterScan',{scanResult:v});}
    else if(s.type==='callSpeech'){const v=prompt('Sesli Komut Metni:', 'Yarın yazılım sınavı var');if(v!==null)fire(s.targetId,'AfterGettingText',{spokenText:v});}
    else if(s.type==='tinyDbStore')localStorage.setItem('mobilStudio_tinydb_'+P.name+'_'+s.tag,evExpr(s.expr));
    else if(s.type==='listAdd'&&cm[s.targetId]){const a=(cm[s.targetId].items||'').split(',').filter(Boolean);a.unshift(evExpr(s.expr));cm[s.targetId].items=a.join(',');cm[s.targetId].text=cm[s.targetId].items;}
    else if(s.type==='listClear'&&cm[s.targetId]){cm[s.targetId].items='';cm[s.targetId].text='';}
    else if(s.type==='chartAddPoint'&&cm[s.targetId]){cm[s.targetId].chartLabels=(cm[s.targetId].chartLabels?cm[s.targetId].chartLabels+',':'')+evExpr(s.labelExpr);cm[s.targetId].chartValues=(cm[s.targetId].chartValues?cm[s.targetId].chartValues+',':'')+evExpr(s.valueExpr);}
    else if(s.type==='canvasDraw'&&s.action==='clear'){S.cops[s.targetId]=[];}
    else if(s.type==='callShare'){const t=evExpr(s.expr);if(navigator.share)navigator.share({text:t}).catch(()=>{});else alert(t);}
  });
}
function fire(id,ev,ea){const sc=P.screens.find(x=>x.id===S.sid);if(!sc)return;const prev=S.ea;S.ea=Object.assign({},prev,ea||{});sc.events.filter(x=>x.targetId===id&&x.event===ev).forEach(x=>run(x.body));S.ea=prev;draw();}
function renderComp(c,sc,parentEl){
  const p=S.c[sc.id][c.id];if(p.isVisible===false)return;
  if(c.type==='Row'||c.type==='Card'){
    const box=document.createElement('div');
    box.className=c.type==='Row'?'row':'card';
    box.style.cssText='background:'+(p.bgColor||'transparent')+';padding:'+(p.padding||0)+'px;gap:'+(p.gap||6)+'px;border-radius:'+(p.borderRadius||12)+'px;';
    sc.components.filter(ch=>ch.visible&&ch.parentId===c.id).forEach(ch=>renderComp(ch,sc,box));
    parentEl.appendChild(box);
  }else if(c.type==='Label'){const d=document.createElement('div');d.textContent=p.text||'';d.style.cssText='font-size:'+(p.fontSize||15)+'px;color:'+(p.textColor||'#09090b')+';font-weight:'+(p.bold?700:400)+';text-align:'+(p.align||'left');parentEl.appendChild(d);}
  else if(c.type==='Badge'){const d=document.createElement('span');d.textContent=p.text||'';d.style.cssText='display:inline-block;align-self:flex-start;padding:3px 10px;border-radius:999px;font-size:'+(p.fontSize||11)+'px;font-weight:700;background:'+(p.bgColor||'#ffe4e1')+';color:'+(p.textColor||'#c82312');parentEl.appendChild(d);}
  else if(c.type==='Button'||c.type==='FAB'){const b=document.createElement('button');b.textContent=p.text||'Buton';b.style.cssText='background:'+(p.bgColor||'#fd3a25')+';color:'+(p.textColor||'#fff')+';border-radius:'+(c.type==='FAB'?'999px':(p.borderRadius||10)+'px')+';font-weight:700;font-size:'+(p.fontSize||14)+'px;';b.onclick=()=>fire(c.id,'Click');parentEl.appendChild(b);}
  else if(c.type==='TextBox'){const i=document.createElement('input');i.type=p.passwordMode?'password':p.numbersOnly?'number':'text';i.value=p.text||'';i.placeholder=p.placeholder||'';i.oninput=e=>{p.text=e.target.value;};parentEl.appendChild(i);}
  else if(c.type==='DatePicker'||c.type==='TimePicker'){const i=document.createElement('input');i.type=c.type==='DatePicker'?'date':'time';i.value=p.text||'';i.onchange=e=>{p.text=e.target.value;fire(c.id,'Changed');};parentEl.appendChild(i);}
  else if(c.type==='Slider'){const i=document.createElement('input');i.type='range';i.min=p.min??0;i.max=p.max??100;i.value=p.value??50;i.oninput=e=>{p.value=+e.target.value;fire(c.id,'Changed');};parentEl.appendChild(i);}
  else if(c.type==='ProgressBar'){const w=document.createElement('div');w.style.cssText='height:12px;background:#e4e4e7;border-radius:99px;overflow:hidden;';const pct=Math.min(100,Math.max(0,((p.value||0)/(p.max||100))*100));w.innerHTML='<div style="height:100%;width:'+pct+'%;background:'+(p.bgColor||'#fd3a25')+'"></div>';parentEl.appendChild(w);}
  else if(c.type==='ListView'){const w=document.createElement('div');w.style.cssText='display:flex;flex-direction:column;gap:4px;';(p.items||'').split(',').filter(Boolean).forEach(it=>{const d=document.createElement('div');d.className='list-item';d.textContent=it;d.onclick=()=>{p.text=it;fire(c.id,'AfterSelecting',{selectedItem:it});};w.appendChild(d);});parentEl.appendChild(w);}
  else if(c.type==='Chart'){const w=document.createElement('div');const lbs=(p.chartLabels||'').split(',');const vs=(p.chartValues||'').split(',').map(v=>+v||0);const mx=Math.max(1,...vs);w.innerHTML='<svg viewBox="0 0 280 120" style="width:100%;background:#fff;border-radius:10px;border:1px solid #e4e4e7;">'+vs.map((v,i)=>{const h=(v/mx)*80,bw=Math.max(16,220/Math.max(1,vs.length)),x=20+i*(bw+8);return '<rect x="'+x+'" y="'+(95-h)+'" width="'+bw+'" height="'+h+'" rx="4" fill="'+(p.bgColor||'#fd3a25')+'"/><text x="'+(x+bw/2)+'" y="112" font-size="9" text-anchor="middle" fill="#52525b">'+(lbs[i]||'')+'</text>';}).join('')+'</svg>';parentEl.appendChild(w);}
  else if(c.type==='Canvas'){const cv=document.createElement('canvas');cv.width=320;cv.height=p.height||160;cv.style.cssText='width:100%;border-radius:10px;border:1px solid #e4e4e7;background:'+(p.bgColor||'#fff')+';touch-action:none;';const ctx=cv.getContext('2d');let dr=false;cv.onpointerdown=e=>{dr=true;ctx.beginPath();ctx.moveTo(e.offsetX,e.offsetY);};cv.onpointermove=e=>{if(!dr)return;ctx.strokeStyle=p.strokeColor||'#fd3a25';ctx.lineWidth=p.strokeWidth||4;ctx.lineCap='round';ctx.lineTo(e.offsetX,e.offsetY);ctx.stroke();};cv.onpointerup=()=>{dr=false;};parentEl.appendChild(cv);}
  else if(c.type==='Map'){const f=document.createElement('iframe');const lat=p.lat||39.92,lng=p.lng||32.86;f.src='https://www.openstreetmap.org/export/embed.html?bbox='+(lng-0.01)+','+(lat-0.01)+','+(lng+0.01)+','+(lat+0.01)+'&layer=mapnik&marker='+lat+','+lng;f.style.cssText='width:100%;height:'+(p.height||150)+'px;border:1px solid #e4e4e7;border-radius:10px;';parentEl.appendChild(f);}
  else if(c.type==='RatingBar'){const w=document.createElement('div');w.style.cssText='display:flex;gap:4px;font-size:22px;cursor:pointer;';for(let i=1;i<=(p.max||5);i++){const sp=document.createElement('span');sp.textContent=i<=(p.value||0)?'★':'☆';sp.style.color=p.textColor||'#f59e0b';sp.onclick=()=>{p.value=i;fire(c.id,'Changed');};w.appendChild(sp);}parentEl.appendChild(w);}
}
function draw(){
  const sc=P.screens.find(x=>x.id===S.sid);if(!sc)return;
  document.getElementById('bar').style.background=sc.accentColor;
  document.getElementById('barTitle').textContent=sc.title;
  const root=document.getElementById('app');root.style.background=sc.bgColor;root.innerHTML='';
  sc.components.filter(c=>c.visible&&!c.parentId).forEach(c=>renderComp(c,sc,root));
}
setInterval(()=>{const sc=P.screens.find(x=>x.id===S.sid);if(!sc)return;sc.components.filter(c=>c.type==='Clock'&&S.c[sc.id][c.id]?.timerEnabled).forEach(c=>fire(c.id,'Timer'));},1000);
fire(S.sid,'Initialize');draw();
</script>
</body>
</html>`;
}
