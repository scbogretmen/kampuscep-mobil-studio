export type ComponentType =
  | 'Row'
  | 'Card'
  | 'Divider'
  | 'Spacer'
  | 'Label'
  | 'Button'
  | 'FAB'
  | 'Badge'
  | 'ProgressBar'
  | 'Image'
  | 'TextBox'
  | 'CheckBox'
  | 'Switch'
  | 'Slider'
  | 'Spinner'
  | 'DatePicker'
  | 'TimePicker'
  | 'RatingBar'
  | 'ListView'
  | 'Chart'
  | 'Canvas'
  | 'Map'
  | 'WebViewer'
  | 'Clock'
  | 'TinyDB'
  | 'Web'
  | 'TextToSpeech'
  | 'SpeechRecognizer'
  | 'Camera'
  | 'BarcodeScanner'
  | 'Sound'
  | 'Accelerometer'
  | 'LocationSensor'
  | 'Notifier'
  | 'Share'
  | 'AIHelper';

export interface ComponentProps {
  text?: string;
  placeholder?: string;
  bgColor?: string;
  textColor?: string;
  fontSize?: number;
  bold?: boolean;
  borderRadius?: number;
  checked?: boolean;
  value?: number;
  min?: number;
  max?: number;
  items?: string;
  imageUrl?: string;
  intervalMs?: number;
  timerEnabled?: boolean;
  numbersOnly?: boolean;
  passwordMode?: boolean;
  multiline?: boolean;
  align?: 'left' | 'center' | 'right';
  isVisible?: boolean;
  padding?: number;
  gap?: number;
  height?: number;
  chartType?: 'bar' | 'line' | 'pie';
  chartLabels?: string;
  chartValues?: string;
  url?: string;
  lat?: number;
  lng?: number;
  zoom?: number;
  strokeColor?: string;
  strokeWidth?: number;
  icon?: string;
}

export interface ComponentInstance {
  id: string;
  type: ComponentType;
  visible: boolean;
  parentId?: string;
  props: ComponentProps;
}

export type BlockCategory =
  | 'event'
  | 'property'
  | 'method'
  | 'control'
  | 'logic'
  | 'math'
  | 'text'
  | 'lists'
  | 'variables'
  | 'procedures';

export type ExprPropName =
  | 'text'
  | 'checked'
  | 'value'
  | 'selection'
  | 'selectionIndex'
  | 'imageUrl'
  | 'lat'
  | 'lng';

export type EventArgName =
  | 'scanResult'
  | 'responseText'
  | 'spokenText'
  | 'imageData'
  | 'selectedItem'
  | 'startValue'
  | 'touchX'
  | 'touchY'
  | 'latitude'
  | 'longitude';

export type ValueExpr =
  | { kind: 'literal'; value: string }
  | { kind: 'var'; name: string }
  | { kind: 'prop'; targetId: string; prop: ExprPropName }
  | { kind: 'eventArg'; arg: EventArgName }
  | {
      kind: 'math';
      op: '+' | '-' | '*' | '/' | '%' | 'pow' | 'round' | 'abs' | 'sqrt';
      left: ValueExpr;
      right?: ValueExpr;
    }
  | { kind: 'compare'; op: '==' | '!=' | '>' | '<' | '>=' | '<='; left: ValueExpr; right: ValueExpr }
  | { kind: 'logic'; op: 'and' | 'or' | 'not'; left: ValueExpr; right?: ValueExpr }
  | { kind: 'textOp'; op: 'join' | 'isEmpty' | 'contains' | 'length' | 'upper' | 'lower' | 'replace'; a: ValueExpr; b?: ValueExpr; c?: ValueExpr }
  | { kind: 'random'; min: number; max: number }
  | { kind: 'tinyDbGet'; tag: string; fallback: string }
  | { kind: 'listOp'; op: 'pickRandom' | 'length' | 'getAt' | 'contains'; sourceId: string; indexOrItem?: ValueExpr }
  | { kind: 'jsonGet'; source: ValueExpr; path: string }
  | { kind: 'clockNow'; format: 'time' | 'date' | 'datetime' | 'timestamp' }
  | { kind: 'aiAnalyze'; mode: 'sentiment' | 'category' | 'summary' | 'reply'; input: ValueExpr };

export type SettablePropName =
  | 'text'
  | 'bgColor'
  | 'textColor'
  | 'isVisible'
  | 'value'
  | 'checked'
  | 'timerEnabled'
  | 'imageUrl'
  | 'url'
  | 'chartValues'
  | 'chartLabels'
  | 'lat'
  | 'lng'
  | 'strokeColor';

export type SoundPreset = 'beep' | 'success' | 'error' | 'chime' | 'tone';

export type StatementBlock =
  | {
      id: string;
      type: 'setProperty';
      targetId: string;
      prop: SettablePropName;
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'setVar';
      name: string;
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'changeVar';
      name: string;
      delta: number;
      deltaExpr?: ValueExpr;
    }
  | {
      id: string;
      type: 'ifBlock';
      condition: ValueExpr;
      thenBody: StatementBlock[];
      elseBody: StatementBlock[];
    }
  | {
      id: string;
      type: 'repeatLoop';
      countExpr: ValueExpr;
      indexVar: string;
      body: StatementBlock[];
    }
  | {
      id: string;
      type: 'callProcedure';
      procName: string;
    }
  | {
      id: string;
      type: 'openScreen';
      screenId: string;
      startValue: ValueExpr;
    }
  | {
      id: string;
      type: 'closeScreen';
    }
  | {
      id: 'string' extends never ? never : string;
      type: 'callNotifier';
      mode: 'alert' | 'dialog';
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'callTTS';
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'callSound';
      preset: SoundPreset;
      freq?: number;
      durationMs?: number;
    }
  | {
      id: string;
      type: 'callVibrate';
      durationMs: number;
    }
  | {
      id: string;
      type: 'callWebGet';
      targetId: string;
      urlExpr: ValueExpr;
    }
  | {
      id: string;
      type: 'callBarcodeScan';
      targetId: string;
    }
  | {
      id: string;
      type: 'callCamera';
      targetId: string;
    }
  | {
      id: string;
      type: 'callSpeech';
      targetId: string;
    }
  | {
      id: string;
      type: 'callLocation';
      targetId: string;
    }
  | {
      id: string;
      type: 'tinyDbStore';
      tag: string;
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'tinyDbClear';
      tag: string;
    }
  | {
      id: string;
      type: 'listAdd';
      targetId: string;
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'listRemoveAt';
      targetId: string;
      indexExpr: ValueExpr;
    }
  | {
      id: string;
      type: 'listClear';
      targetId: string;
    }
  | {
      id: string;
      type: 'canvasDraw';
      targetId: string;
      action: 'clear' | 'circle' | 'rect' | 'text';
      x?: ValueExpr;
      y?: ValueExpr;
      size?: ValueExpr;
      color?: string;
      text?: ValueExpr;
    }
  | {
      id: string;
      type: 'chartAddPoint';
      targetId: string;
      labelExpr: ValueExpr;
      valueExpr: ValueExpr;
    }
  | {
      id: string;
      type: 'callShare';
      expr: ValueExpr;
    };

export type EventTypeName =
  | 'Initialize'
  | 'Click'
  | 'Changed'
  | 'Timer'
  | 'AfterSelecting'
  | 'AfterScan'
  | 'AfterPicture'
  | 'AfterGettingText'
  | 'GotText'
  | 'Shaking'
  | 'LocationChanged'
  | 'Touched';

export interface EventHatBlock {
  id: string;
  targetId: string;
  event: EventTypeName;
  body: StatementBlock[];
}

export interface GlobalVarDef {
  name: string;
  initialValue: string;
}

export interface ProcedureDef {
  id: string;
  name: string;
  body: StatementBlock[];
}

export interface ScreenDef {
  id: string;
  title: string;
  accentColor: string;
  bgColor: string;
  components: ComponentInstance[];
  events: EventHatBlock[];
}

export interface StudioProject {
  version: 2;
  name: string;
  activeScreenId: string;
  screens: ScreenDef[];
  variables: GlobalVarDef[];
  procedures: ProcedureDef[];
}

export type PaletteGroup =
  | 'Yerleşim'
  | 'Arayüz'
  | 'Giriş & Seçim'
  | 'Grafik, Çizim & Web'
  | 'Sensör, Medya & Veri';

export interface ComponentPaletteSpec {
  type: ComponentType;
  labelTr: string;
  labelEn: string;
  prefix: string;
  group: PaletteGroup;
  icon: string;
  visible: boolean;
  defaultProps: ComponentProps;
}

function migrateValueExpr(raw: unknown): ValueExpr {
  if (!raw || typeof raw !== 'object') return { kind: 'literal', value: '' };
  const obj = raw as Record<string, unknown>;
  if (obj.kind === 'listPickRandom') {
    return {
      kind: 'listOp',
      op: 'pickRandom',
      sourceId: String(obj.varName ?? ''),
    };
  }
  return obj as unknown as ValueExpr;
}

function migrateStatements(rawList: unknown): StatementBlock[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.map((raw) => {
    const st = { ...(raw as Record<string, unknown>) };
    if (st.expr) st.expr = migrateValueExpr(st.expr);
    if (st.condition) st.condition = migrateValueExpr(st.condition);
    if (Array.isArray(st.thenBody)) st.thenBody = migrateStatements(st.thenBody);
    if (Array.isArray(st.elseBody)) st.elseBody = migrateStatements(st.elseBody);
    if (Array.isArray(st.body)) st.body = migrateStatements(st.body);
    return st as unknown as StatementBlock;
  });
}

/** Converts v1 or partial JSON projects cleanly into the v2 StudioProject structure. */
export function migrateProject(raw: unknown): StudioProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (obj.version === 2 && Array.isArray(obj.screens) && obj.screens.length > 0) {
    const screens = (obj.screens as ScreenDef[]).map((s, idx) => ({
      id: s.id || `Screen${idx + 1}`,
      title: s.title || s.id || `Screen${idx + 1}`,
      accentColor: s.accentColor || '#fd3a25',
      bgColor: s.bgColor || '#ffffff',
      components: Array.isArray(s.components) ? s.components : [],
      events: Array.isArray(s.events) ? s.events : [],
    }));
    const activeScreenId = screens.some((s) => s.id === obj.activeScreenId)
      ? String(obj.activeScreenId)
      : screens[0].id;
    return {
      version: 2,
      name: String(obj.name || 'MobilProjem'),
      activeScreenId,
      screens,
      variables: Array.isArray(obj.variables) ? (obj.variables as GlobalVarDef[]) : [],
      procedures: Array.isArray(obj.procedures) ? (obj.procedures as ProcedureDef[]) : [],
    };
  }

  // Legacy v1 format: { name, screenTitle, accentColor, bgColor, components, variables, events }
  if (Array.isArray(obj.components)) {
    const legacyEvents = Array.isArray(obj.events)
      ? (obj.events as EventHatBlock[]).map((ev) => ({
          ...ev,
          body: migrateStatements(ev.body),
        }))
      : [];
    return {
      version: 2,
      name: String(obj.name || 'MobilProjem'),
      activeScreenId: 'Screen1',
      screens: [
        {
          id: 'Screen1',
          title: String(obj.screenTitle || 'Screen1'),
          accentColor: String(obj.accentColor || '#fd3a25'),
          bgColor: String(obj.bgColor || '#ffffff'),
          components: obj.components as ComponentInstance[],
          events: legacyEvents,
        },
      ],
      variables: Array.isArray(obj.variables) ? (obj.variables as GlobalVarDef[]) : [],
      procedures: [],
    };
  }

  return null;
}
