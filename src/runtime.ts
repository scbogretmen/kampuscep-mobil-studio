import type { ComponentInstance, EventHatBlock, StatementBlock, StudioProject, ValueExpr } from './types';

export interface RuntimeState {
  components: Record<string, ComponentInstance['props']>;
  variables: Record<string, string>;
  logs: string[];
  toast: string | null;
  dialog: { title: string; message: string } | null;
}

const TINYDB_PREFIX = 'mobilStudio_tinydb_';

export function createRuntimeState(project: StudioProject): RuntimeState {
  const components: Record<string, ComponentInstance['props']> = {};
  for (const c of project.components) {
    components[c.id] = { ...c.props };
  }
  const variables: Record<string, string> = {};
  for (const v of project.variables) {
    variables[v.name] = v.initialValue;
  }
  return {
    components,
    variables,
    logs: ['▶ Test in Web başlatıldı.'],
    toast: null,
    dialog: null,
  };
}

export function evalExpr(expr: ValueExpr, state: RuntimeState, projectName: string): string {
  switch (expr.kind) {
    case 'literal':
      return expr.value;
    case 'var':
      return state.variables[expr.name] ?? '';
    case 'prop': {
      const p = state.components[expr.targetId];
      if (!p) return '';
      if (expr.prop === 'checked') return String(Boolean(p.checked));
      if (expr.prop === 'value') return String(p.value ?? 0);
      if (expr.prop === 'selection') return String(p.text ?? '');
      if (expr.prop === 'selectionIndex') {
        const items = (p.items || '').split(',').map((s) => s.trim());
        const idx = items.indexOf(p.text || '');
        return String(idx >= 0 ? idx + 1 : 0);
      }
      return String(p.text ?? '');
    }
    case 'math': {
      const l = Number(evalExpr(expr.left, state, projectName)) || 0;
      const r = Number(evalExpr(expr.right, state, projectName)) || 0;
      let res = 0;
      if (expr.op === '+') res = l + r;
      else if (expr.op === '-') res = l - r;
      else if (expr.op === '*') res = l * r;
      else if (expr.op === '/') res = r !== 0 ? l / r : 0;
      return Number.isInteger(res) ? String(res) : res.toFixed(2);
    }
    case 'compare': {
      const lRaw = evalExpr(expr.left, state, projectName);
      const rRaw = evalExpr(expr.right, state, projectName);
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
    case 'textOp': {
      const a = evalExpr(expr.a, state, projectName);
      const b = expr.b ? evalExpr(expr.b, state, projectName) : '';
      if (expr.op === 'join') return a + b;
      if (expr.op === 'isEmpty') return String(a.trim().length === 0);
      if (expr.op === 'contains') return String(a.toLowerCase().includes(b.toLowerCase()));
      if (expr.op === 'length') return String(a.length);
      return a;
    }
    case 'random': {
      const min = Math.ceil(expr.min);
      const max = Math.floor(expr.max);
      return String(Math.floor(Math.random() * (max - min + 1)) + min);
    }
    case 'tinyDbGet': {
      try {
        const val = localStorage.getItem(`${TINYDB_PREFIX}${projectName}_${expr.tag}`);
        return val !== null ? val : expr.fallback;
      } catch {
        return expr.fallback;
      }
    }
    case 'listPickRandom': {
      const raw = state.variables[expr.varName] || '';
      const arr = raw.split(',').map((s) => s.trim()).filter(Boolean);
      if (!arr.length) return '';
      return arr[Math.floor(Math.random() * arr.length)];
    }
  }
}

export function executeStatements(
  stmts: StatementBlock[],
  state: RuntimeState,
  projectName: string
): void {
  for (const st of stmts) {
    switch (st.type) {
      case 'setProperty': {
        const target = state.components[st.targetId];
        if (!target) break;
        const val = evalExpr(st.expr, state, projectName);
        if (st.prop === 'isVisible') target.isVisible = val === 'true';
        else if (st.prop === 'checked') target.checked = val === 'true';
        else if (st.prop === 'timerEnabled') target.timerEnabled = val === 'true';
        else if (st.prop === 'value') target.value = Number(val) || 0;
        else if (st.prop === 'bgColor') target.bgColor = val;
        else if (st.prop === 'textColor') target.textColor = val;
        else target.text = val;
        state.logs.unshift(`set ${st.targetId}.${st.prop} = "${val}"`);
        break;
      }
      case 'setVar': {
        const val = evalExpr(st.expr, state, projectName);
        state.variables[st.name] = val;
        state.logs.unshift(`global ${st.name} = "${val}"`);
        break;
      }
      case 'changeVar': {
        const cur = Number(state.variables[st.name] ?? 0) || 0;
        const next = cur + st.delta;
        state.variables[st.name] = String(next);
        break;
      }
      case 'ifBlock': {
        const cond = evalExpr(st.condition, state, projectName) === 'true';
        if (cond) executeStatements(st.thenBody, state, projectName);
        else executeStatements(st.elseBody, state, projectName);
        break;
      }
      case 'callNotifier': {
        const msg = evalExpr(st.expr, state, projectName);
        if (st.mode === 'dialog') {
          state.dialog = { title: 'Bilgi Mesajı', message: msg };
        } else {
          state.toast = msg;
        }
        state.logs.unshift(`Notifier: "${msg}"`);
        break;
      }
      case 'callTTS': {
        const msg = evalExpr(st.expr, state, projectName);
        state.logs.unshift(`🔊 TextToSpeech: "${msg}"`);
        try {
          if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(msg);
            u.lang = 'tr-TR';
            window.speechSynthesis.speak(u);
          }
        } catch {
          // ignore speech errors in headless environments
        }
        break;
      }
      case 'tinyDbStore': {
        const val = evalExpr(st.expr, state, projectName);
        try {
          localStorage.setItem(`${TINYDB_PREFIX}${projectName}_${st.tag}`, val);
          state.logs.unshift(`💾 TinyDB.Store("${st.tag}", "${val}")`);
        } catch {
          // ignore
        }
        break;
      }
      case 'listAdd': {
        const val = evalExpr(st.expr, state, projectName).trim();
        const target = state.components[st.targetId];
        if (target && val) {
          const arr = (target.items || '').split(',').map((s) => s.trim()).filter(Boolean);
          arr.unshift(val);
          target.items = arr.join(',');
          target.text = arr.join(',');
          state.logs.unshift(`📋 ${st.targetId} listesine eklendi: "${val}"`);
        }
        break;
      }
      case 'listClear': {
        const target = state.components[st.targetId];
        if (target) {
          target.items = '';
          target.text = '';
          state.logs.unshift(`🗑️ ${st.targetId} temizlendi.`);
        }
        break;
      }
    }
  }
  if (state.logs.length > 25) state.logs.length = 25;
}

export function triggerEvent(
  events: EventHatBlock[],
  targetId: string,
  event: EventHatBlock['event'],
  state: RuntimeState,
  projectName: string
): void {
  const matching = events.filter((e) => e.targetId === targetId && e.event === event);
  for (const ev of matching) {
    executeStatements(ev.body, state, projectName);
  }
}

export function exprToReadable(expr: ValueExpr): string {
  switch (expr.kind) {
    case 'literal':
      return `"${expr.value}"`;
    case 'var':
      return `global.${expr.name}`;
    case 'prop':
      return `${expr.targetId}.${expr.prop}`;
    case 'math':
      return `(${exprToReadable(expr.left)} ${expr.op} ${exprToReadable(expr.right)})`;
    case 'compare':
      return `(${exprToReadable(expr.left)} ${expr.op} ${exprToReadable(expr.right)})`;
    case 'textOp':
      if (expr.op === 'isEmpty') return `isEmpty(${exprToReadable(expr.a)})`;
      if (expr.op === 'length') return `${exprToReadable(expr.a)}.length`;
      if (expr.op === 'contains') return `${exprToReadable(expr.a)}.includes(${expr.b ? exprToReadable(expr.b) : '""'})`;
      return `${exprToReadable(expr.a)} + ${expr.b ? exprToReadable(expr.b) : '""'}`;
    case 'random':
      return `randomInt(${expr.min}, ${expr.max})`;
    case 'tinyDbGet':
      return `TinyDB.get("${expr.tag}", "${expr.fallback}")`;
    case 'listPickRandom':
      return `pickRandom(${expr.varName})`;
  }
}

export function generateJsPreview(project: StudioProject): string {
  const lines: string[] = [];
  lines.push(`// Proje: ${project.name} (Otomatik Üretilen JS Kodu)`);
  for (const v of project.variables) {
    lines.push(`let ${v.name} = ${JSON.stringify(v.initialValue)};`);
  }
  if (project.variables.length) lines.push('');

  const renderStmts = (stmts: StatementBlock[], indent = '  '): string[] => {
    const out: string[] = [];
    for (const s of stmts) {
      if (s.type === 'setProperty') out.push(`${indent}${s.targetId}.${s.prop} = ${exprToReadable(s.expr)};`);
      else if (s.type === 'setVar') out.push(`${indent}${s.name} = ${exprToReadable(s.expr)};`);
      else if (s.type === 'changeVar') out.push(`${indent}${s.name} += ${s.delta};`);
      else if (s.type === 'callNotifier') out.push(`${indent}alert(${exprToReadable(s.expr)});`);
      else if (s.type === 'callTTS') out.push(`${indent}speak(${exprToReadable(s.expr)});`);
      else if (s.type === 'tinyDbStore') out.push(`${indent}localStorage.setItem("${s.tag}", ${exprToReadable(s.expr)});`);
      else if (s.type === 'listAdd') out.push(`${indent}${s.targetId}.items.unshift(${exprToReadable(s.expr)});`);
      else if (s.type === 'listClear') out.push(`${indent}${s.targetId}.items = [];`);
      else if (s.type === 'ifBlock') {
        out.push(`${indent}if (${exprToReadable(s.condition)}) {`);
        out.push(...renderStmts(s.thenBody, indent + '  '));
        if (s.elseBody.length) {
          out.push(`${indent}} else {`);
          out.push(...renderStmts(s.elseBody, indent + '  '));
        }
        out.push(`${indent}}`);
      }
    }
    return out;
  };

  for (const ev of project.events) {
    lines.push(`on("${ev.targetId}.${ev.event}", () => {`);
    lines.push(...renderStmts(ev.body));
    lines.push('});\n');
  }
  return lines.join('\n');
}

export function exportStandaloneHtml(project: StudioProject): string {
  const safeJson = JSON.stringify(project).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${project.screenTitle}</title>
<style>
  body{margin:0;font-family:'Segoe UI',Arial,sans-serif;background:#0f172a;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;}
  .phone{width:100%;max-width:380px;background:${project.bgColor};border-radius:24px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.45);border:6px solid #1e293b;}
  .bar{background:${project.accentColor};color:#fff;padding:14px 16px;font-weight:700;font-size:1.05rem;}
  .body{padding:14px;display:flex;flex-direction:column;gap:10px;}
  input,select{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;}
  button{border:none;padding:10px 14px;cursor:pointer;font-family:inherit;}
  .list-item{background:#f8fafc;border:1px solid #e2e8f0;padding:8px 10px;border-radius:8px;font-size:14px;}
  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fef08a;padding:10px 16px;border-radius:10px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.3);}
</style>
</head>
<body>
<div class="phone">
  <div class="bar">${project.screenTitle}</div>
  <div class="body" id="app"></div>
</div>
<script>
const P=${safeJson};
const S={c:{},v:{}};
P.components.forEach(x=>S.c[x.id]=Object.assign({},x.props));
P.variables.forEach(x=>S.v[x.name]=x.initialValue);
function evExpr(e){
  if(e.kind==='literal')return e.value;
  if(e.kind==='var')return S.v[e.name]??'';
  if(e.kind==='prop'){const p=S.c[e.targetId]||{};return e.prop==='checked'?String(!!p.checked):e.prop==='value'?String(p.value??0):String(p.text??'');}
  if(e.kind==='math'){const l=Number(evExpr(e.left))||0,r=Number(evExpr(e.right))||0;return String(e.op==='+'?l+r:e.op==='-'?l-r:e.op==='*'?l*r:r?+(l/r).toFixed(2):0);}
  if(e.kind==='compare'){const l=Number(evExpr(e.left)),r=Number(evExpr(e.right));return String(e.op==='>'?l>r:e.op==='<'?l<r:e.op==='=='?l==r:l!=r);}
  if(e.kind==='textOp'){const a=evExpr(e.a),b=e.b?evExpr(e.b):'';return e.op==='isEmpty'?String(!a.trim()):e.op==='join'?a+b:a;}
  if(e.kind==='tinyDbGet')return localStorage.getItem('ms_'+P.name+'_'+e.tag)??e.fallback;
  return '';
}
function run(stmts){
  stmts.forEach(s=>{
    if(s.type==='setProperty'&&S.c[s.targetId]){const v=evExpr(s.expr);if(s.prop==='isVisible')S.c[s.targetId].isVisible=v==='true';else if(s.prop==='value')S.c[s.targetId].value=Number(v)||0;else if(s.prop==='timerEnabled')S.c[s.targetId].timerEnabled=v==='true';else S.c[s.targetId][s.prop]=v;}
    else if(s.type==='setVar')S.v[s.name]=evExpr(s.expr);
    else if(s.type==='changeVar')S.v[s.name]=String((Number(S.v[s.name])||0)+s.delta);
    else if(s.type==='ifBlock')run(evExpr(s.condition)==='true'?s.thenBody:s.elseBody);
    else if(s.type==='callNotifier'){const d=document.createElement('div');d.className='toast';d.textContent=evExpr(s.expr);document.body.appendChild(d);setTimeout(()=>d.remove(),2600);}
    else if(s.type==='callTTS'&&'speechSynthesis'in window){const u=new SpeechSynthesisUtterance(evExpr(s.expr));u.lang='tr-TR';speechSynthesis.speak(u);}
    else if(s.type==='tinyDbStore')localStorage.setItem('ms_'+P.name+'_'+s.tag,evExpr(s.expr));
    else if(s.type==='listAdd'&&S.c[s.targetId]){const a=(S.c[s.targetId].items||'').split(',').filter(Boolean);a.unshift(evExpr(s.expr));S.c[s.targetId].items=a.join(',');}
    else if(s.type==='listClear'&&S.c[s.targetId])S.c[s.targetId].items='';
  });
}
function fire(id,ev){P.events.filter(x=>x.targetId===id&&x.event===ev).forEach(x=>run(x.body));draw();}
function draw(){
  const root=document.getElementById('app');root.innerHTML='';
  P.components.filter(c=>c.visible).forEach(c=>{
    const p=S.c[c.id];if(p.isVisible===false)return;
    if(c.type==='Label'){const d=document.createElement('div');d.textContent=p.text||'';d.style.cssText='font-size:'+(p.fontSize||15)+'px;color:'+(p.textColor||'#0f172a')+';font-weight:'+(p.bold?700:400)+';text-align:'+(p.align||'left');root.appendChild(d);}
    else if(c.type==='Button'){const b=document.createElement('button');b.textContent=p.text||'Buton';b.style.cssText='background:'+(p.bgColor||'#0f766e')+';color:'+(p.textColor||'#fff')+';border-radius:'+(p.borderRadius||8)+'px;font-weight:700;font-size:'+(p.fontSize||15)+'px;';b.onclick=()=>fire(c.id,'Click');root.appendChild(b);}
    else if(c.type==='TextBox'){const i=document.createElement('input');i.type=p.numbersOnly?'number':'text';i.value=p.text||'';i.placeholder=p.placeholder||'';i.oninput=e=>p.text=e.target.value;root.appendChild(i);}
    else if(c.type==='ProgressBar'){const w=document.createElement('div');w.style.cssText='height:12px;background:#e2e8f0;border-radius:99px;overflow:hidden;';const f=document.createElement('div');const pct=Math.min(100,Math.max(0,((p.value||0)/(p.max||100))*100));f.style.cssText='height:100%;width:'+pct+'%;background:'+(p.bgColor||'#0f766e');w.appendChild(f);root.appendChild(w);}
    else if(c.type==='ListView'){const w=document.createElement('div');w.style.cssText='display:flex;flex-direction:column;gap:5px;';(p.items||'').split(',').filter(Boolean).forEach(it=>{const d=document.createElement('div');d.className='list-item';d.textContent=it;w.appendChild(d);});root.appendChild(w);}
  });
}
setInterval(()=>{P.components.filter(c=>c.type==='Clock'&&S.c[c.id].timerEnabled).forEach(c=>fire(c.id,'Timer'));},1000);
fire('Screen1','Initialize');draw();
</script>
</body>
</html>`;
}
