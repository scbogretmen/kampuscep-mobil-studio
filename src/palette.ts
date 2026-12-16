import type { ComponentPaletteSpec, ComponentType, EventTypeName } from './types';

export const COMPONENT_PALETTE: ComponentPaletteSpec[] = [
  // 1. Yerleşim (4)
  {
    type: 'Row',
    labelTr: 'Yatay Satır',
    labelEn: 'HorizontalRow',
    prefix: 'row',
    group: 'Yerleşim',
    icon: '◫',
    visible: true,
    defaultProps: { bgColor: 'transparent', padding: 4, gap: 6, borderRadius: 10, isVisible: true },
  },
  {
    type: 'Card',
    labelTr: 'Kart Kutusu',
    labelEn: 'CardContainer',
    prefix: 'crd',
    group: 'Yerleşim',
    icon: '🃏',
    visible: true,
    defaultProps: { bgColor: '#ffffff', padding: 10, gap: 6, borderRadius: 14, isVisible: true },
  },
  {
    type: 'Divider',
    labelTr: 'Ayırıcı Çizgi',
    labelEn: 'HorizontalDivider',
    prefix: 'div',
    group: 'Yerleşim',
    icon: '➖',
    visible: true,
    defaultProps: { bgColor: '#e4e4e7', isVisible: true },
  },
  {
    type: 'Spacer',
    labelTr: 'Boşluk',
    labelEn: 'Spacer',
    prefix: 'spc',
    group: 'Yerleşim',
    icon: '↕️',
    visible: true,
    defaultProps: { height: 14, isVisible: true },
  },

  // 2. Arayüz (6)
  {
    type: 'Label',
    labelTr: 'Etiket',
    labelEn: 'Label',
    prefix: 'lbl',
    group: 'Arayüz',
    icon: '🔤',
    visible: true,
    defaultProps: { text: 'Yeni Etiket', fontSize: 15, textColor: '#09090b', bgColor: 'transparent', bold: false, align: 'left', isVisible: true },
  },
  {
    type: 'Button',
    labelTr: 'Düğme',
    labelEn: 'Button',
    prefix: 'btn',
    group: 'Arayüz',
    icon: '🔘',
    visible: true,
    defaultProps: { text: 'Tıkla', fontSize: 14, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true },
  },
  {
    type: 'FAB',
    labelTr: 'Yüzen Buton',
    labelEn: 'FloatingButton',
    prefix: 'fab',
    group: 'Arayüz',
    icon: '➕',
    visible: true,
    defaultProps: { text: '+', bgColor: '#fd3a25', textColor: '#ffffff', fontSize: 22, bold: true, isVisible: true },
  },
  {
    type: 'Badge',
    labelTr: 'Durum Rozeti',
    labelEn: 'StatusBadge',
    prefix: 'bdg',
    group: 'Arayüz',
    icon: '🏷️',
    visible: true,
    defaultProps: { text: 'YENİ', bgColor: '#ffe4e1', textColor: '#c82312', fontSize: 12, bold: true, borderRadius: 999, isVisible: true },
  },
  {
    type: 'ProgressBar',
    labelTr: 'İlerleme Çubuğu',
    labelEn: 'LinearProgress',
    prefix: 'prg',
    group: 'Arayüz',
    icon: '▬',
    visible: true,
    defaultProps: { value: 45, min: 0, max: 100, bgColor: '#fd3a25', isVisible: true },
  },
  {
    type: 'Image',
    labelTr: 'Görsel',
    labelEn: 'Image',
    prefix: 'img',
    group: 'Arayüz',
    icon: '🖼️',
    visible: true,
    defaultProps: { imageUrl: '/logo.svg', borderRadius: 12, height: 96, isVisible: true },
  },

  // 3. Giriş & Seçim (8)
  {
    type: 'TextBox',
    labelTr: 'Metin Kutusu',
    labelEn: 'TextBox',
    prefix: 'txt',
    group: 'Giriş & Seçim',
    icon: '⌨️',
    visible: true,
    defaultProps: { text: '', placeholder: 'Buraya yazın...', fontSize: 14, bgColor: '#ffffff', textColor: '#09090b', numbersOnly: false, passwordMode: false, multiline: false, isVisible: true },
  },
  {
    type: 'CheckBox',
    labelTr: 'Onay Kutusu',
    labelEn: 'CheckBox',
    prefix: 'chk',
    group: 'Giriş & Seçim',
    icon: '☑️',
    visible: true,
    defaultProps: { text: 'Seçenek', checked: false, fontSize: 14, textColor: '#09090b', isVisible: true },
  },
  {
    type: 'Switch',
    labelTr: 'Anahtar',
    labelEn: 'Switch',
    prefix: 'swt',
    group: 'Giriş & Seçim',
    icon: '🔀',
    visible: true,
    defaultProps: { text: 'Açık / Kapalı', checked: false, fontSize: 14, textColor: '#09090b', isVisible: true },
  },
  {
    type: 'Slider',
    labelTr: 'Kaydırıcı',
    labelEn: 'Slider',
    prefix: 'sld',
    group: 'Giriş & Seçim',
    icon: '🎚️',
    visible: true,
    defaultProps: { value: 50, min: 0, max: 100, isVisible: true },
  },
  {
    type: 'Spinner',
    labelTr: 'Açılır Liste',
    labelEn: 'Spinner',
    prefix: 'spn',
    group: 'Giriş & Seçim',
    icon: '▾',
    visible: true,
    defaultProps: { items: 'Pazartesi,Salı,Çarşamba,Perşembe,Cuma', text: 'Pazartesi', fontSize: 14, isVisible: true },
  },
  {
    type: 'DatePicker',
    labelTr: 'Tarih Seçici',
    labelEn: 'DatePicker',
    prefix: 'dtp',
    group: 'Giriş & Seçim',
    icon: '📅',
    visible: true,
    defaultProps: { text: '2026-12-16', fontSize: 14, isVisible: true },
  },
  {
    type: 'TimePicker',
    labelTr: 'Saat Seçici',
    labelEn: 'TimePicker',
    prefix: 'tmp',
    group: 'Giriş & Seçim',
    icon: '🕒',
    visible: true,
    defaultProps: { text: '09:30', fontSize: 14, isVisible: true },
  },
  {
    type: 'RatingBar',
    labelTr: 'Yıldız Puanlama',
    labelEn: 'RatingBar',
    prefix: 'rtg',
    group: 'Giriş & Seçim',
    icon: '⭐',
    visible: true,
    defaultProps: { value: 4, max: 5, textColor: '#f59e0b', isVisible: true },
  },

  // 4. Grafik, Çizim & Web (5)
  {
    type: 'ListView',
    labelTr: 'Liste Görünümü',
    labelEn: 'ListView',
    prefix: 'lvw',
    group: 'Grafik, Çizim & Web',
    icon: '📋',
    visible: true,
    defaultProps: { items: 'Örnek Madde 1,Örnek Madde 2', fontSize: 14, bgColor: '#f4f4f5', textColor: '#09090b', isVisible: true },
  },
  {
    type: 'Chart',
    labelTr: 'Canlı Grafik',
    labelEn: 'Chart',
    prefix: 'cht',
    group: 'Grafik, Çizim & Web',
    icon: '📊',
    visible: true,
    defaultProps: { chartType: 'bar', chartLabels: 'Pzt,Sal,Çar,Per', chartValues: '65,80,72,95', bgColor: '#fd3a25', height: 150, isVisible: true },
  },
  {
    type: 'Canvas',
    labelTr: 'Çizim Tuvali',
    labelEn: 'Canvas2D',
    prefix: 'cnv',
    group: 'Grafik, Çizim & Web',
    icon: '🎨',
    visible: true,
    defaultProps: { bgColor: '#ffffff', strokeColor: '#fd3a25', strokeWidth: 4, height: 170, isVisible: true },
  },
  {
    type: 'Map',
    labelTr: 'Harita',
    labelEn: 'Map',
    prefix: 'map',
    group: 'Grafik, Çizim & Web',
    icon: '🗺️',
    visible: true,
    defaultProps: { lat: 39.9255, lng: 32.8663, zoom: 14, height: 150, text: 'Okul Konumu', isVisible: true },
  },
  {
    type: 'WebViewer',
    labelTr: 'Web Tarayıcı',
    labelEn: 'WebViewer',
    prefix: 'wbv',
    group: 'Grafik, Çizim & Web',
    icon: '🌍',
    visible: true,
    defaultProps: { url: 'https://mobilapp.mehmetkarahan.com', height: 160, isVisible: true },
  },

  // 5. Sensör, Medya & Veri (13 - Non-visible)
  {
    type: 'Clock',
    labelTr: 'Zamanlayıcı',
    labelEn: 'Clock',
    prefix: 'tmr',
    group: 'Sensör, Medya & Veri',
    icon: '⏱️',
    visible: false,
    defaultProps: { intervalMs: 1000, timerEnabled: false },
  },
  {
    type: 'TinyDB',
    labelTr: 'Yerel Veritabanı',
    labelEn: 'TinyDB',
    prefix: 'tdb',
    group: 'Sensör, Medya & Veri',
    icon: '💾',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Web',
    labelTr: 'Web API / JSON',
    labelEn: 'WebClient',
    prefix: 'web',
    group: 'Sensör, Medya & Veri',
    icon: '🌐',
    visible: false,
    defaultProps: { url: 'mock://duyurular' },
  },
  {
    type: 'TextToSpeech',
    labelTr: 'Sesli Okuma',
    labelEn: 'TextToSpeech',
    prefix: 'tts',
    group: 'Sensör, Medya & Veri',
    icon: '🔊',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'SpeechRecognizer',
    labelTr: 'Ses Tanıma',
    labelEn: 'SpeechRecognizer',
    prefix: 'spr',
    group: 'Sensör, Medya & Veri',
    icon: '🎤',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Camera',
    labelTr: 'Kamera',
    labelEn: 'Camera',
    prefix: 'cam',
    group: 'Sensör, Medya & Veri',
    icon: '📸',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'BarcodeScanner',
    labelTr: 'QR / Barkod',
    labelEn: 'BarcodeScanner',
    prefix: 'qr',
    group: 'Sensör, Medya & Veri',
    icon: '📷',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Sound',
    labelTr: 'Ses Sentezleyici',
    labelEn: 'SoundFX',
    prefix: 'snd',
    group: 'Sensör, Medya & Veri',
    icon: '🎵',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Accelerometer',
    labelTr: 'İvmeölçer (Salla)',
    labelEn: 'Accelerometer',
    prefix: 'acc',
    group: 'Sensör, Medya & Veri',
    icon: '📳',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'LocationSensor',
    labelTr: 'Konum / GPS',
    labelEn: 'LocationSensor',
    prefix: 'loc',
    group: 'Sensör, Medya & Veri',
    icon: '📍',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Notifier',
    labelTr: 'Uyarı Penceresi',
    labelEn: 'Notifier',
    prefix: 'ntf',
    group: 'Sensör, Medya & Veri',
    icon: '🔔',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'Share',
    labelTr: 'Paylaşım',
    labelEn: 'Sharing',
    prefix: 'shr',
    group: 'Sensör, Medya & Veri',
    icon: '📤',
    visible: false,
    defaultProps: {},
  },
  {
    type: 'AIHelper',
    labelTr: 'Akıllı AI Asistan',
    labelEn: 'AIHelper',
    prefix: 'ai',
    group: 'Sensör, Medya & Veri',
    icon: '🤖',
    visible: false,
    defaultProps: {},
  },
];

export function getComponentEvents(type: ComponentType): EventTypeName[] {
  switch (type) {
    case 'Button':
    case 'FAB':
      return ['Click'];
    case 'CheckBox':
    case 'Switch':
    case 'Slider':
    case 'DatePicker':
    case 'TimePicker':
    case 'RatingBar':
    case 'TextBox':
      return ['Changed'];
    case 'Spinner':
    case 'ListView':
      return ['AfterSelecting'];
    case 'Canvas':
      return ['Touched'];
    case 'Clock':
      return ['Timer'];
    case 'BarcodeScanner':
      return ['AfterScan'];
    case 'Camera':
      return ['AfterPicture'];
    case 'SpeechRecognizer':
      return ['AfterGettingText'];
    case 'Web':
      return ['GotText'];
    case 'Accelerometer':
      return ['Shaking'];
    case 'LocationSensor':
      return ['LocationChanged'];
    default:
      return [];
  }
}

export function isContainerType(type: ComponentType): boolean {
  return type === 'Row' || type === 'Card';
}
