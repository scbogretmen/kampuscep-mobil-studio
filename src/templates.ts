import type { StudioProject } from './types';
export { COMPONENT_PALETTE } from './palette';

export interface StarterTemplate {
  id: string;
  title: string;
  subtitle: string;
  project: StudioProject;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'blank',
    title: '1. Boş Proje (Kart & Buton)',
    subtitle: 'Sıfırdan başla — Kart yerleşimi, etiket, buton ve uyarı hazır',
    project: {
      version: 2,
      name: 'YeniMobilUygulamam',
      activeScreenId: 'Screen1',
      variables: [],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: 'Ana Ekran',
          accentColor: '#fd3a25',
          bgColor: '#f4f4f5',
          components: [
            { id: 'crd1', type: 'Card', visible: true, props: { bgColor: '#ffffff', padding: 12, gap: 8, borderRadius: 14, isVisible: true } },
            { id: 'bdg1', type: 'Badge', visible: true, parentId: 'crd1', props: { text: 'YENİ PROJE', bgColor: '#ffe4e1', textColor: '#c82312', fontSize: 11, bold: true, borderRadius: 999, isVisible: true } },
            { id: 'lblBaslik', type: 'Label', visible: true, parentId: 'crd1', props: { text: 'Merhaba Bilişim Atölyesi!', fontSize: 18, bold: true, textColor: '#09090b', align: 'left', isVisible: true } },
            { id: 'btnBaslat', type: 'Button', visible: true, parentId: 'crd1', props: { text: 'Selamla ve Ses Çal', fontSize: 14, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'ntfUyari', type: 'Notifier', visible: false, props: {} },
            { id: 'sndEfekt', type: 'Sound', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev1',
              targetId: 'btnBaslat',
              event: 'Click',
              body: [
                { id: 'st1', type: 'callSound', preset: 'success' },
                { id: 'st2', type: 'callNotifier', mode: 'alert', expr: { kind: 'literal', value: 'KampüsCep Studio v2 çalışıyor!' } },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'photocopy',
    title: '2. Fotokopi Maliyet Hesaplayıcı (Row + Ses)',
    subtitle: 'Yatay Row yerleşimi, Matematik, If/Else ve Ses geri bildirimi',
    project: {
      version: 2,
      name: 'FotokopiHesaplayici',
      activeScreenId: 'Screen1',
      variables: [{ name: 'toplam', initialValue: '0' }],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: 'Fotokopi Maliyet Hesabı',
          accentColor: '#09090b',
          bgColor: '#f4f4f5',
          components: [
            { id: 'crdForm', type: 'Card', visible: true, props: { bgColor: '#ffffff', padding: 12, gap: 8, borderRadius: 16, isVisible: true } },
            { id: 'lblBaslik', type: 'Label', visible: true, parentId: 'crdForm', props: { text: 'Sayfa ve kopya adedini girin (1.5 TL/sayfa):', fontSize: 14, bold: true, textColor: '#09090b', isVisible: true } },
            { id: 'rowGiris', type: 'Row', visible: true, parentId: 'crdForm', props: { bgColor: 'transparent', padding: 0, gap: 8, isVisible: true } },
            { id: 'txtSayfa', type: 'TextBox', visible: true, parentId: 'rowGiris', props: { text: '12', placeholder: 'Sayfa', numbersOnly: true, fontSize: 14, bgColor: '#fafafa', textColor: '#09090b', isVisible: true } },
            { id: 'txtKopya', type: 'TextBox', visible: true, parentId: 'rowGiris', props: { text: '25', placeholder: 'Kopya', numbersOnly: true, fontSize: 14, bgColor: '#fafafa', textColor: '#09090b', isVisible: true } },
            { id: 'btnHesapla', type: 'Button', visible: true, parentId: 'crdForm', props: { text: 'Toplam Tutarı Hesapla', fontSize: 14, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'lblSonuc', type: 'Label', visible: true, parentId: 'crdForm', props: { text: 'Sonuç burada görünecek...', fontSize: 17, bold: true, textColor: '#fd3a25', align: 'center', isVisible: true } },
            { id: 'ntfUyari', type: 'Notifier', visible: false, props: {} },
            { id: 'sndUyari', type: 'Sound', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev_calc',
              targetId: 'btnHesapla',
              event: 'Click',
              body: [
                {
                  id: 's1',
                  type: 'ifBlock',
                  condition: { kind: 'textOp', op: 'isEmpty', a: { kind: 'prop', targetId: 'txtSayfa', prop: 'text' } },
                  thenBody: [
                    { id: 's2a', type: 'callSound', preset: 'error' },
                    { id: 's2', type: 'callNotifier', mode: 'alert', expr: { kind: 'literal', value: 'Sayfa sayısı boş bırakılamaz!' } },
                  ],
                  elseBody: [
                    {
                      id: 's3',
                      type: 'setVar',
                      name: 'toplam',
                      expr: {
                        kind: 'math',
                        op: '*',
                        left: {
                          kind: 'math',
                          op: '*',
                          left: { kind: 'prop', targetId: 'txtSayfa', prop: 'text' },
                          right: { kind: 'prop', targetId: 'txtKopya', prop: 'text' },
                        },
                        right: { kind: 'literal', value: '1.5' },
                      },
                    },
                    {
                      id: 's4',
                      type: 'setProperty',
                      targetId: 'lblSonuc',
                      prop: 'text',
                      expr: {
                        kind: 'textOp',
                        op: 'join',
                        a: { kind: 'literal', value: 'Toplam Tutar: ' },
                        b: { kind: 'textOp', op: 'join', a: { kind: 'var', name: 'toplam' }, b: { kind: 'literal', value: ' TL' } },
                      },
                    },
                    { id: 's5', type: 'callSound', preset: 'success' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'campus_qr',
    title: '3. Çoklu Ekranlı Kampüs Rehberi & QR',
    subtitle: '2 Ekran (Screen1 -> Screen2) + QR Okuyucu + Harita',
    project: {
      version: 2,
      name: 'KampusRehberiQR',
      activeScreenId: 'Screen1',
      variables: [],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: 'KampüsCep Rehber',
          accentColor: '#fd3a25',
          bgColor: '#f4f4f5',
          components: [
            { id: 'crd1', type: 'Card', visible: true, props: { bgColor: '#ffffff', padding: 12, gap: 8, borderRadius: 16, isVisible: true } },
            { id: 'lblHos', type: 'Label', visible: true, parentId: 'crd1', props: { text: 'Atölye QR kodunu okut veya haritayı aç', fontSize: 15, bold: true, textColor: '#09090b', isVisible: true } },
            { id: 'btnQr', type: 'Button', visible: true, parentId: 'crd1', props: { text: '📷 Atölye QR Kodu Okut', fontSize: 14, bgColor: '#09090b', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'lblQrSonuc', type: 'Label', visible: true, parentId: 'crd1', props: { text: 'Henüz kod okutulmadı.', fontSize: 13, textColor: '#52525b', isVisible: true } },
            { id: 'btnHaritaEkran', type: 'Button', visible: true, parentId: 'crd1', props: { text: '🗺️ Konum Ekranına Geç (Screen2)', fontSize: 14, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'qr1', type: 'BarcodeScanner', visible: false, props: {} },
            { id: 'tts1', type: 'TextToSpeech', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev_qr_btn',
              targetId: 'btnQr',
              event: 'Click',
              body: [{ id: 'q1', type: 'callBarcodeScan', targetId: 'qr1' }],
            },
            {
              id: 'ev_qr_done',
              targetId: 'qr1',
              event: 'AfterScan',
              body: [
                {
                  id: 'q2',
                  type: 'setProperty',
                  targetId: 'lblQrSonuc',
                  prop: 'text',
                  expr: { kind: 'textOp', op: 'join', a: { kind: 'literal', value: 'Bulunan Birim: ' }, b: { kind: 'eventArg', arg: 'scanResult' } },
                },
                { id: 'q3', type: 'callTTS', expr: { kind: 'eventArg', arg: 'scanResult' } },
              ],
            },
            {
              id: 'ev_go_s2',
              targetId: 'btnHaritaEkran',
              event: 'Click',
              body: [{ id: 'q4', type: 'openScreen', screenId: 'Screen2', startValue: { kind: 'prop', targetId: 'lblQrSonuc', prop: 'text' } }],
            },
          ],
        },
        {
          id: 'Screen2',
          title: 'Birim Konumu & Harita',
          accentColor: '#09090b',
          bgColor: '#f4f4f5',
          components: [
            { id: 'lblGelen', type: 'Label', visible: true, props: { text: 'Aktarılan Bilgi', fontSize: 14, bold: true, textColor: '#fd3a25', isVisible: true } },
            { id: 'mapOkul', type: 'Map', visible: true, props: { lat: 39.9255, lng: 32.8663, zoom: 15, height: 210, text: 'Bilişim Teknolojileri Binası', isVisible: true } },
            { id: 'btnGeri', type: 'Button', visible: true, props: { text: '← Ana Ekrana Dön', fontSize: 14, bgColor: '#09090b', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
          ],
          events: [
            {
              id: 'ev_s2_init',
              targetId: 'Screen2',
              event: 'Initialize',
              body: [{ id: 's2_1', type: 'setProperty', targetId: 'lblGelen', prop: 'text', expr: { kind: 'eventArg', arg: 'startValue' } }],
            },
            {
              id: 'ev_s2_back',
              targetId: 'btnGeri',
              event: 'Click',
              body: [{ id: 's2_2', type: 'closeScreen' }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'homework_ai',
    title: '4. Sesli Ödev & AI Asistan Defteri',
    subtitle: 'TinyDB + Ses Tanıma + AI Duygu/Kategori Analizi + Paylaşım',
    project: {
      version: 2,
      name: 'AkilliOdevDefterim',
      activeScreenId: 'Screen1',
      variables: [],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: 'Akıllı Ödev Defteri',
          accentColor: '#7c3aed',
          bgColor: '#f4f4f5',
          components: [
            { id: 'txtOdev', type: 'TextBox', visible: true, props: { text: '', placeholder: 'Ödev veya not yaz / sesle ekle...', fontSize: 14, bgColor: '#ffffff', textColor: '#09090b', isVisible: true } },
            { id: 'rowBtn', type: 'Row', visible: true, props: { padding: 0, gap: 6, isVisible: true } },
            { id: 'btnEkle', type: 'Button', visible: true, parentId: 'rowBtn', props: { text: '+ Ekle', fontSize: 13, bgColor: '#7c3aed', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'btnSes', type: 'Button', visible: true, parentId: 'rowBtn', props: { text: '🎤 Sesle Yaz', fontSize: 13, bgColor: '#09090b', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'lblAi', type: 'Label', visible: true, props: { text: 'AI Kategori: Bekleniyor...', fontSize: 13, bold: true, textColor: '#7c3aed', isVisible: true } },
            { id: 'lvwOdevler', type: 'ListView', visible: true, props: { items: 'C# WinForms Hesap Makinesi,App Inventor TinyDB Uygulaması', fontSize: 14, bgColor: '#ffffff', textColor: '#09090b', isVisible: true } },
            { id: 'btnPaylas', type: 'Button', visible: true, props: { text: '📤 Ödev Listesini Paylaş', fontSize: 13, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'tdbDepo', type: 'TinyDB', visible: false, props: {} },
            { id: 'spr1', type: 'SpeechRecognizer', visible: false, props: {} },
            { id: 'tts1', type: 'TextToSpeech', visible: false, props: {} },
            { id: 'ai1', type: 'AIHelper', visible: false, props: {} },
            { id: 'shr1', type: 'Share', visible: false, props: {} },
            { id: 'ntf1', type: 'Notifier', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev_add',
              targetId: 'btnEkle',
              event: 'Click',
              body: [
                {
                  id: 'a1',
                  type: 'ifBlock',
                  condition: { kind: 'textOp', op: 'isEmpty', a: { kind: 'prop', targetId: 'txtOdev', prop: 'text' } },
                  thenBody: [{ id: 'a2', type: 'callNotifier', mode: 'alert', expr: { kind: 'literal', value: 'Lütfen bir ödev yazın!' } }],
                  elseBody: [
                    { id: 'a3', type: 'listAdd', targetId: 'lvwOdevler', expr: { kind: 'prop', targetId: 'txtOdev', prop: 'text' } },
                    {
                      id: 'a4',
                      type: 'setProperty',
                      targetId: 'lblAi',
                      prop: 'text',
                      expr: {
                        kind: 'textOp',
                        op: 'join',
                        a: { kind: 'literal', value: 'AI Analizi: ' },
                        b: { kind: 'aiAnalyze', mode: 'category', input: { kind: 'prop', targetId: 'txtOdev', prop: 'text' } },
                      },
                    },
                    { id: 'a5', type: 'tinyDbStore', tag: 'odevler', expr: { kind: 'prop', targetId: 'lvwOdevler', prop: 'text' } },
                    { id: 'a6', type: 'setProperty', targetId: 'txtOdev', prop: 'text', expr: { kind: 'literal', value: '' } },
                  ],
                },
              ],
            },
            {
              id: 'ev_mic',
              targetId: 'btnSes',
              event: 'Click',
              body: [{ id: 'm1', type: 'callSpeech', targetId: 'spr1' }],
            },
            {
              id: 'ev_mic_done',
              targetId: 'spr1',
              event: 'AfterGettingText',
              body: [{ id: 'm2', type: 'setProperty', targetId: 'txtOdev', prop: 'text', expr: { kind: 'eventArg', arg: 'spokenText' } }],
            },
            {
              id: 'ev_lv_sel',
              targetId: 'lvwOdevler',
              event: 'AfterSelecting',
              body: [{ id: 'lv1', type: 'callTTS', expr: { kind: 'eventArg', arg: 'selectedItem' } }],
            },
            {
              id: 'ev_share',
              targetId: 'btnPaylas',
              event: 'Click',
              body: [{ id: 'sh1', type: 'callShare', expr: { kind: 'prop', targetId: 'lvwOdevler', prop: 'text' } }],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'chart_web',
    title: '5. Canlı Grafik & Okul Duyuru API (Web + JSON)',
    subtitle: 'Chart + RatingBar + Web.Get + JSON Parse + Clock Saat',
    project: {
      version: 2,
      name: 'OkulAnalitikPanosu',
      activeScreenId: 'Screen1',
      variables: [],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: 'Performans & Duyuru Panosu',
          accentColor: '#fd3a25',
          bgColor: '#f4f4f5',
          components: [
            { id: 'lblSaat', type: 'Label', visible: true, props: { text: 'Saat yükleniyor...', fontSize: 13, bold: true, textColor: '#52525b', align: 'right', isVisible: true } },
            { id: 'cht1', type: 'Chart', visible: true, props: { chartType: 'bar', chartLabels: 'Algoritma,Tasarım,Blok,Test', chartValues: '75,85,90,95', bgColor: '#fd3a25', height: 155, isVisible: true } },
            { id: 'rowVeri', type: 'Row', visible: true, props: { padding: 0, gap: 6, isVisible: true } },
            { id: 'txtEtiket', type: 'TextBox', visible: true, parentId: 'rowVeri', props: { text: 'Sunum', placeholder: 'Ders/Etiket', fontSize: 13, bgColor: '#ffffff', textColor: '#09090b', isVisible: true } },
            { id: 'sldPuan', type: 'Slider', visible: true, props: { value: 88, min: 0, max: 100, isVisible: true } },
            { id: 'btnGrafigeEkle', type: 'Button', visible: true, props: { text: '📊 Grafiğe Yeni Veri Ekle', fontSize: 13, bgColor: '#09090b', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'btnDuyuruCek', type: 'Button', visible: true, props: { text: '🌐 Okul Duyurusunu Çek (JSON API)', fontSize: 13, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 10, isVisible: true } },
            { id: 'lblDuyuru', type: 'Label', visible: true, props: { text: 'Duyuru çekmek için yukarıdaki butona tıkla.', fontSize: 13, textColor: '#09090b', isVisible: true } },
            { id: 'web1', type: 'Web', visible: false, props: { url: 'mock://duyurular' } },
            { id: 'tmr1', type: 'Clock', visible: false, props: { intervalMs: 1000, timerEnabled: true } },
            { id: 'snd1', type: 'Sound', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev_init',
              targetId: 'Screen1',
              event: 'Initialize',
              body: [{ id: 'i1', type: 'setProperty', targetId: 'lblSaat', prop: 'text', expr: { kind: 'clockNow', format: 'datetime' } }],
            },
            {
              id: 'ev_tick',
              targetId: 'tmr1',
              event: 'Timer',
              body: [{ id: 'tk1', type: 'setProperty', targetId: 'lblSaat', prop: 'text', expr: { kind: 'clockNow', format: 'datetime' } }],
            },
            {
              id: 'ev_add_pt',
              targetId: 'btnGrafigeEkle',
              event: 'Click',
              body: [
                { id: 'cp1', type: 'chartAddPoint', targetId: 'cht1', labelExpr: { kind: 'prop', targetId: 'txtEtiket', prop: 'text' }, valueExpr: { kind: 'prop', targetId: 'sldPuan', prop: 'value' } },
                { id: 'cp2', type: 'callSound', preset: 'chime' },
              ],
            },
            {
              id: 'ev_web',
              targetId: 'btnDuyuruCek',
              event: 'Click',
              body: [{ id: 'w1', type: 'callWebGet', targetId: 'web1', urlExpr: { kind: 'literal', value: 'mock://duyurular' } }],
            },
            {
              id: 'ev_web_got',
              targetId: 'web1',
              event: 'GotText',
              body: [
                {
                  id: 'w2',
                  type: 'setProperty',
                  targetId: 'lblDuyuru',
                  prop: 'text',
                  expr: { kind: 'jsonGet', source: { kind: 'eventArg', arg: 'responseText' }, path: 'items.0.baslik' },
                },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'canvas_sensor',
    title: '6. 2D Çizim Tahtası & Salla-Temizle',
    subtitle: 'Canvas2D + Dokunma Çizimi + İvmeölçer (Shaking)',
    project: {
      version: 2,
      name: 'CizimTahtasi2D',
      activeScreenId: 'Screen1',
      variables: [],
      procedures: [],
      screens: [
        {
          id: 'Screen1',
          title: '2D Çizim Atölyesi',
          accentColor: '#09090b',
          bgColor: '#f4f4f5',
          components: [
            { id: 'lblBilgi', type: 'Label', visible: true, props: { text: 'Tuvale parmağınla çiz! Temizlemek için Salla.', fontSize: 14, bold: true, textColor: '#09090b', isVisible: true } },
            { id: 'cnvCizim', type: 'Canvas', visible: true, props: { bgColor: '#ffffff', strokeColor: '#fd3a25', strokeWidth: 5, height: 220, isVisible: true } },
            { id: 'rowRenk', type: 'Row', visible: true, props: { padding: 0, gap: 6, isVisible: true } },
            { id: 'btnKirmizi', type: 'Button', visible: true, parentId: 'rowRenk', props: { text: 'Kırmızı', fontSize: 12, bgColor: '#fd3a25', textColor: '#ffffff', bold: true, borderRadius: 8, isVisible: true } },
            { id: 'btnMavi', type: 'Button', visible: true, parentId: 'rowRenk', props: { text: 'Mavi', fontSize: 12, bgColor: '#2563eb', textColor: '#ffffff', bold: true, borderRadius: 8, isVisible: true } },
            { id: 'btnTemizle', type: 'Button', visible: true, parentId: 'rowRenk', props: { text: 'Temizle', fontSize: 12, bgColor: '#09090b', textColor: '#ffffff', bold: true, borderRadius: 8, isVisible: true } },
            { id: 'acc1', type: 'Accelerometer', visible: false, props: {} },
            { id: 'snd1', type: 'Sound', visible: false, props: {} },
          ],
          events: [
            {
              id: 'ev_red',
              targetId: 'btnKirmizi',
              event: 'Click',
              body: [{ id: 'r1', type: 'setProperty', targetId: 'cnvCizim', prop: 'strokeColor', expr: { kind: 'literal', value: '#fd3a25' } }],
            },
            {
              id: 'ev_blue',
              targetId: 'btnMavi',
              event: 'Click',
              body: [{ id: 'b1', type: 'setProperty', targetId: 'cnvCizim', prop: 'strokeColor', expr: { kind: 'literal', value: '#2563eb' } }],
            },
            {
              id: 'ev_clr',
              targetId: 'btnTemizle',
              event: 'Click',
              body: [{ id: 'c1', type: 'canvasDraw', targetId: 'cnvCizim', action: 'clear' }],
            },
            {
              id: 'ev_shake',
              targetId: 'acc1',
              event: 'Shaking',
              body: [
                { id: 'sh1', type: 'canvasDraw', targetId: 'cnvCizim', action: 'clear' },
                { id: 'sh2', type: 'callVibrate', durationMs: 250 },
                { id: 'sh3', type: 'callSound', preset: 'beep' },
              ],
            },
          ],
        },
      ],
    },
  },
];
