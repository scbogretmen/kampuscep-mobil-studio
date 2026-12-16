export type ComponentType =
  | 'Label'
  | 'Button'
  | 'TextBox'
  | 'CheckBox'
  | 'Switch'
  | 'Slider'
  | 'ProgressBar'
  | 'Spinner'
  | 'ListView'
  | 'Image'
  | 'Divider'
  | 'Clock'
  | 'TinyDB'
  | 'TextToSpeech'
  | 'Notifier';

export interface ComponentInstance {
  id: string; // e.g. btnHesapla, lblSonuc
  type: ComponentType;
  visible: boolean; // false for non-visible components (Clock, TinyDB, TextToSpeech, Notifier)
  props: {
    text?: string;
    hint?: string;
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
    items?: string; // comma-separated for Spinner / ListView
    imageUrl?: string;
    intervalMs?: number;
    timerEnabled?: boolean;
    numbersOnly?: boolean;
    align?: 'left' | 'center' | 'right';
    isVisible?: boolean;
  };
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
  | 'variables';

export type ValueExpr =
  | { kind: 'literal'; value: string }
  | { kind: 'prop'; targetId: string; prop: 'text' | 'checked' | 'value' | 'selection' | 'selectionIndex' }
  | { kind: 'var'; name: string }
  | { kind: 'math'; op: '+' | '-' | '*' | '/'; left: ValueExpr; right: ValueExpr }
  | { kind: 'compare'; op: '==' | '!=' | '>' | '<' | '>=' | '<='; left: ValueExpr; right: ValueExpr }
  | { kind: 'textOp'; op: 'join' | 'isEmpty' | 'contains' | 'length'; a: ValueExpr; b?: ValueExpr }
  | { kind: 'random'; min: number; max: number }
  | { kind: 'tinyDbGet'; tag: string; fallback: string }
  | { kind: 'listPickRandom'; varName: string };

export type StatementBlock =
  | {
      id: string;
      type: 'setProperty';
      targetId: string;
      prop: 'text' | 'bgColor' | 'textColor' | 'isVisible' | 'value' | 'checked' | 'timerEnabled';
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
      type: 'tinyDbStore';
      tag: string;
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'listAdd';
      targetId: string; // ListView id or varName
      expr: ValueExpr;
    }
  | {
      id: string;
      type: 'listClear';
      targetId: string;
    };

export interface EventHatBlock {
  id: string;
  targetId: string; // e.g. 'Screen1', 'btnHesapla', 'tmrSayac', 'chk1'
  event: 'Initialize' | 'Click' | 'Changed' | 'Timer' | 'AfterSelecting';
  body: StatementBlock[];
}

export interface GlobalVarDef {
  name: string;
  initialValue: string;
}

export interface StudioProject {
  name: string;
  screenTitle: string;
  accentColor: string;
  bgColor: string;
  components: ComponentInstance[];
  variables: GlobalVarDef[];
  events: EventHatBlock[];
}

export interface ComponentPaletteSpec {
  type: ComponentType;
  labelTr: string;
  labelEn: string;
  prefix: string;
  group: 'Arayüz' | 'Giriş & Seçim' | 'Liste & Görsel' | 'Görünmeyen (Sensör & Veri)';
  icon: string;
  visible: boolean;
  defaultProps: ComponentInstance['props'];
}
