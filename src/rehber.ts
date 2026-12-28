import { COMPONENT_PALETTE } from './palette';
import { getScreenPropsMap, type RuntimeState } from './runtime';
import type { ComponentInstance, ComponentType, ScreenDef, StatementBlock, StudioProject, ValueExpr } from './types';

/**
 * Adım Adım Yap: öğrenci uygulamayı kendisi kurar, rehber projeye bakarak adımın yapılıp yapılmadığını söyler.
 * Rehber hiçbir bloğu öğrencinin yerine eklemez.
 */
interface Durum {
  project: StudioProject;
  runtime: RuntimeState;
}
interface Adim {
  baslik: string;
  yap: string;
  neden: string;
  ipucu: string;
  /** Ekranda çerçevelenecek yer */
  hedef?: () => Element | null | undefined;
  tamam: (d: Durum) => boolean;
}
interface Rehber {
  id: string;
  ad: string;
  duzey: string;
  ozet: string;
  adimlar: Adim[];
}

const KAYIT = 'kampuscep_studio_rehber_v1';

const ekran = (d: Durum): ScreenDef => d.project.screens[0];
const bul = (d: Durum, t: ComponentType): ComponentInstance | undefined => ekran(d).components.find((c) => c.type === t);
const varsayilan = (t: ComponentType) => COMPONENT_PALETTE.find((p) => p.type === t)?.defaultProps.text ?? '';
const yaziDegisti = (d: Durum, t: ComponentType) => {
  const yazi = (bul(d, t)?.props.text ?? '').trim();
  return yazi !== '' && yazi !== varsayilan(t);
};
const tikGovde = (d: Durum): StatementBlock[] =>
  ekran(d).events.filter((e) => e.event === 'Click' && e.targetId === bul(d, 'Button')?.id).flatMap((e) => e.body);
const etiketeYaz = (d: Durum, govde: StatementBlock[]) =>
  govde.filter(
    (s): s is Extract<StatementBlock, { type: 'setProperty' }> =>
      s.type === 'setProperty' && s.prop === 'text' && s.targetId === bul(d, 'Label')?.id
  );
const icerir = (e: ValueExpr | undefined, kosul: (x: ValueExpr) => boolean): boolean => {
  if (!e) return false;
  if (kosul(e)) return true;
  if (e.kind === 'textOp') return icerir(e.a, kosul) || icerir(e.b, kosul);
  if (e.kind === 'math') return icerir(e.left, kosul) || icerir(e.right, kosul);
  return false;
};
const kutuyuOkur = (d: Durum) => (x: ValueExpr) => x.kind === 'prop' && x.targetId === bul(d, 'TextBox')?.id && x.prop === 'text';
const calisan = (d: Durum, t: ComponentType) => (getScreenPropsMap(d.runtime, ekran(d).id)[bul(d, t)?.id ?? '']?.text ?? '').trim();

const palet = (en: string) => () =>
  [...document.querySelectorAll('#leftMount .palette-btn')].find((b) => b.querySelector('.palette-en')?.textContent === en) ??
  document.querySelector('[data-tab="designer"]:not(.active)') ??
  document.getElementById('subTabPal');
const blokta = (secici: string) => () => document.querySelector(secici) ?? document.querySelector('[data-tab="blocks"]:not(.active)');
const yaziKutusu = () => document.getElementById('propText') ?? document.querySelector('[data-tab="designer"]:not(.active)');
const telefon = () => document.getElementById('runnerMountSide');
const sonIfade = () => {
  const c = document.querySelectorAll('#blocksCanvasMount .expr-chip');
  return c[c.length - 1] ?? document.querySelector('[data-tab="blocks"]:not(.active)');
};

const bilesen = (t: ComponentType, tr: string, neden: string): Adim => ({
  baslik: `${tr} ekle`,
  yap: `Soldaki paletten ${tr} (${t}) bileşenine tıkla.`,
  neden,
  ipucu: `Palet görünmüyorsa üstten 🎨 Designer sekmesine, sonra soldan Palet'e geç. Arama kutusuna "${t}" yazabilirsin.`,
  hedef: palet(t),
  tamam: (d) => Boolean(bul(d, t)),
});
const tikOlayi: Adim = {
  baslik: 'Tıklama olayını ekle',
  yap: 'Üstten 🧩 Blocks sekmesine geç. Soldaki Olaylar bölümünden "when btn1.Click" bloğuna tıkla.',
  neden: 'Bu bloğun içine koyduğun her şey, düğmeye basılınca çalışır.',
  ipucu: 'Blok ara kutusuna "Click" yaz. Düğmenin adı btn1 değilse kendi düğmenin adını seç.',
  hedef: blokta('[data-add-ev^="btn"][data-add-ev$=":Click"]'),
  tamam: (d) => ekran(d).events.some((e) => e.event === 'Click' && e.targetId === bul(d, 'Button')?.id),
};

const REHBERLER: Rehber[] = [
  {
    id: 'sayac',
    ad: 'Sayaç',
    duzey: 'Başlangıç',
    ozet: 'Düğmeye bastıkça artan sayı. Değişkeni öğrenirsin.',
    adimlar: [
      bilesen('Label', 'Etiket', 'Sayıyı ekranda gösterecek bir yazı alanına ihtiyacımız var.'),
      bilesen('Button', 'Düğme', 'Kullanıcının basacağı yer.'),
      {
        baslik: 'Düğmenin yazısını değiştir',
        yap: 'Düğme seçiliyken sağdaki "Yazı / Başlık (Text)" kutusuna Artır yaz.',
        neden: '"Tıkla" ne olacağını anlatmaz; iyi bir düğme yaptığı işi söyler.',
        ipucu: 'Kutu görünmüyorsa telefon ekranındaki düğmeye bir kez tıklayıp seç.',
        hedef: yaziKutusu,
        tamam: (d) => yaziDegisti(d, 'Button'),
      },
      {
        baslik: 'Sayıyı tutacak değişkeni oluştur',
        yap: '🧩 Blocks sekmesine geç. Soldaki "Değişkenler" bölümünde kutuya sayac yaz ve + Var düğmesine bas.',
        neden: 'Değişken, uygulamanın aklında tuttuğu değerdir. Başlangıçta 0 olur.',
        ipucu: 'Değişkenler bölümü blok çekmecesinin en altında; aşağı kaydır.',
        hedef: blokta('#newVarName'),
        tamam: (d) => d.project.variables.length > 0,
      },
      tikOlayi,
      {
        baslik: 'Sayacı artır',
        yap: 'Soldan "change global by" bloğuna tıkla. Blok, olayın içine eklenir.',
        neden: 'Her tıklamada sayaca 1 eklenir.',
        ipucu: 'Blok yanlış yere giderse önce "when btn1.Click" bloğuna tıklayıp seç.',
        hedef: blokta('#blkAddChgVar'),
        tamam: (d) => tikGovde(d).some((s) => s.type === 'changeVar'),
      },
      {
        baslik: 'Etiketi güncelle',
        yap: 'Soldan "set lbl1.Text to" bloğuna tıkla.',
        neden: 'Değişken arttı ama ekran bunu bilmiyor; yazıyı bizim değiştirmemiz gerekir.',
        ipucu: 'Blok "Bileşen Özellikleri" bölümünde.',
        hedef: blokta('#blkAddSetProp'),
        tamam: (d) => etiketeYaz(d, tikGovde(d)).length > 0,
      },
      {
        baslik: 'Etikete değişkeni bağla',
        yap: 'Eklediğin bloktaki "Merhaba!" ifadesine tıkla. İfade Türü olarak Global Değişken seç, sonra ✓ Bloğa Uygula de.',
        neden: 'Sabit yazı yerine sayacın o anki değeri görünsün.',
        ipucu: 'İfade, "to" sözcüğünden sonra gelen açık renkli kutucuktur.',
        hedef: sonIfade,
        tamam: (d) => etiketeYaz(d, tikGovde(d)).some((s) => icerir(s.expr, (x) => x.kind === 'var')),
      },
      {
        baslik: 'Dene',
        yap: 'Sağdaki telefonda düğmeye 3 kez bas.',
        neden: 'Yazdığın her uygulamayı çalıştırarak doğrularsın.',
        ipucu: 'Sayı hep bir geriden geliyorsa önce "change", sonra "set" bloğu gelmeli; ↑ ↓ ile sırala.',
        hedef: telefon,
        tamam: (d) => Number(calisan(d, 'Label')) >= 3,
      },
    ],
  },
  {
    id: 'selam',
    ad: 'Adınla Selamla',
    duzey: 'Temel',
    ozet: 'Yazılan adı okuyup selam verir. Girdi ve metin birleştirmeyi öğrenirsin.',
    adimlar: [
      bilesen('Label', 'Etiket', 'Selam mesajı burada görünecek.'),
      bilesen('TextBox', 'Metin Kutusu', 'Kullanıcı adını buraya yazacak: bu bizim girdimiz.'),
      bilesen('Button', 'Düğme', 'Selam mesajını bu düğme oluşturacak.'),
      tikOlayi,
      {
        baslik: 'Etiketi değiştiren bloğu ekle',
        yap: 'Soldan "set lbl1.Text to" bloğuna tıkla.',
        neden: 'Düğmeye basılınca etiketin yazısı değişecek: bu bizim çıktımız.',
        ipucu: 'Blok "Bileşen Özellikleri" bölümünde.',
        hedef: blokta('#blkAddSetProp'),
        tamam: (d) => etiketeYaz(d, tikGovde(d)).length > 0,
      },
      {
        baslik: 'İki metni birleştir',
        yap: '"Merhaba!" ifadesine tıkla, İfade Türü olarak Metin İşlemleri seç. Metin A: Merhaba yaz. Metin B: Bileşen Özelliği seçip metin kutunu (txt1) göster. Sonra ✓ Bloğa Uygula de.',
        neden: 'Selamın yarısı sabit, yarısı kullanıcıdan geliyor.',
        ipucu: 'İşlem "Birleştir (join A + B)" olmalı. A kutusunda "Merhaba" sözcüğünden sonra bir boşluk bırak.',
        hedef: sonIfade,
        tamam: (d) =>
          etiketeYaz(d, tikGovde(d)).some(
            (s) => s.expr.kind === 'textOp' && s.expr.op === 'join' && icerir(s.expr, kutuyuOkur(d))
          ),
      },
      {
        baslik: 'Dene',
        yap: 'Sağdaki telefonda kutuya adını yaz ve düğmeye bas.',
        neden: 'Girdi → işlem → çıktı akışını çalışırken görürsün.',
        ipucu: 'Ad görünmüyorsa ifadede txt1 ve text özelliğinin seçili olduğuna bak.',
        hedef: telefon,
        tamam: (d) => {
          const ad = calisan(d, 'TextBox');
          return ad !== '' && calisan(d, 'Label').includes(ad) && calisan(d, 'Label') !== ad;
        },
      },
    ],
  },
  {
    id: 'karar',
    ad: 'Boş Bırakma!',
    duzey: 'Orta',
    ozet: 'Kutu boşsa uyarır, doluysa yazıyı gösterir. Karar yapısını öğrenirsin.',
    adimlar: [
      bilesen('Label', 'Etiket', 'Sonuç burada görünecek.'),
      bilesen('TextBox', 'Metin Kutusu', 'Denetleyeceğimiz girdi.'),
      bilesen('Button', 'Düğme', 'Denetimi başlatacak.'),
      tikOlayi,
      {
        baslik: 'Koşul bloğunu ekle',
        yap: 'Soldan "if ... then ... else" bloğuna tıkla. Koşul kendiliğinden "kutu boş mu?" olarak gelir.',
        neden: 'Uygulama iki yoldan birini seçecek.',
        ipucu: 'Blok "Kontrol, Döngü & Ekran" bölümünde.',
        hedef: blokta('#blkAddIf'),
        tamam: (d) => tikGovde(d).some((s) => s.type === 'ifBlock'),
      },
      {
        baslik: 'Boşsa uyar',
        yap: 'Koşuldaki "+ Then İçine Ekle" düğmesine bas, sonra soldan "call Notifier.ShowAlert" bloğuna tıkla.',
        neden: 'then bölümü, koşul doğruysa çalışır: kutu boşsa uyarı çıkar.',
        ipucu: 'Uyarı bloğu "Sensör, Medya, Ağ & AI" bölümünde. Düğmede "✓ Buraya Eklenecek" yazmalı.',
        hedef: () => document.querySelector('.slot-pick-btn.active') ? document.getElementById('blkAddNotif') : document.querySelector('.slot-pick-btn'),
        tamam: (d) => tikGovde(d).some((s) => s.type === 'ifBlock' && s.thenBody.some((x) => x.type === 'callNotifier')),
      },
      {
        baslik: 'Doluysa etikete yaz',
        yap: '"+ Else İçine Ekle" düğmesine bas, sonra soldan "set lbl1.Text to" bloğuna tıkla.',
        neden: 'else bölümü, koşul yanlışsa çalışır: kutu doluysa.',
        ipucu: 'Bloğu yanlış bölüme eklediysen ✕ ile silip yeniden ekle.',
        hedef: () => document.querySelectorAll('.slot-pick-btn')[1],
        tamam: (d) => tikGovde(d).some((s) => s.type === 'ifBlock' && etiketeYaz(d, s.elseBody).length > 0),
      },
      {
        baslik: 'Etikete kutudaki yazıyı bağla',
        yap: '"Merhaba!" ifadesine tıkla, Bileşen Özelliği seç, bileşen olarak metin kutunu (txt1) göster ve ✓ Bloğa Uygula de.',
        neden: 'Sabit yazı yerine kullanıcının yazdığı görünsün.',
        ipucu: 'Özellik olarak "Text (Yazı)" seçili kalmalı.',
        hedef: sonIfade,
        tamam: (d) =>
          tikGovde(d).some((s) => s.type === 'ifBlock' && etiketeYaz(d, s.elseBody).some((x) => icerir(x.expr, kutuyuOkur(d)))),
      },
      {
        baslik: 'Boşken dene',
        yap: 'Sağdaki telefonda kutuyu boşalt ve düğmeye bas.',
        neden: 'then yolunu sınıyoruz.',
        ipucu: 'Kutuda hazır yazı varsa sil. Uyarı çıkmıyorsa koşulun "boş mu" olduğuna bak.',
        hedef: telefon,
        tamam: (d) => calisan(d, 'TextBox') === '' && Boolean(d.runtime.toast || d.runtime.dialog),
      },
      {
        baslik: 'Doluyken dene',
        yap: 'Kutuya bir şey yaz ve düğmeye yeniden bas.',
        neden: 'else yolunu da sınamadan "çalışıyor" diyemeyiz.',
        ipucu: 'Etiket değişmiyorsa else bölümündeki bloğu denetle.',
        hedef: telefon,
        tamam: (d) => calisan(d, 'TextBox') !== '' && calisan(d, 'Label') === calisan(d, 'TextBox'),
      },
    ],
  },
];

const BOS_PROJE: StudioProject = {
  version: 2,
  name: 'AdimAdimUygulamam',
  activeScreenId: 'Screen1',
  variables: [],
  procedures: [],
  screens: [{ id: 'Screen1', title: 'Uygulamam', accentColor: '#fd3a25', bgColor: '#f4f4f5', components: [], events: [] }],
};

interface Kayit {
  acik: boolean;
  id: string;
  adim: number;
  yapilan: number[];
  ipucu: number[];
  atlanan: number[];
  biten: string[];
}

export function kurRehber(al: () => Durum, projeyiAc: (p: StudioProject) => void) {
  const kutu = document.createElement('section');
  kutu.id = 'rehber';
  kutu.setAttribute('aria-label', 'Adım Adım Yap');
  document.getElementById('app')?.after(kutu);

  let k: Kayit = { acik: false, id: '', adim: 0, yapilan: [], ipucu: [], atlanan: [], biten: [] };
  try {
    k = { ...k, ...JSON.parse(localStorage.getItem(KAYIT) || '{}') };
  } catch {
    // bozuk kayıt: baştan
  }
  let imza = '';
  let ipucuAcik = false;

  const kaydet = () => {
    try {
      localStorage.setItem(KAYIT, JSON.stringify(k));
    } catch {
      // depolama kapalı
    }
  };
  const rehber = () => REHBERLER.find((r) => r.id === k.id);
  const dugme = (metin: string, sinif: string, fn: () => void, kapali = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `rh-btn ${sinif}`;
    b.textContent = metin;
    b.disabled = kapali;
    b.onclick = fn;
    return b;
  };
  const el = (etiket: string, sinif: string, metin = '') => {
    const e = document.createElement(etiket);
    e.className = sinif;
    e.textContent = metin;
    return e;
  };

  function baslat(id: string) {
    k = { ...k, id, adim: 0, yapilan: [], ipucu: [], atlanan: [] };
    ipucuAcik = false;
    kaydet();
    projeyiAc(structuredClone(BOS_PROJE));
    guncelle();
  }
  function git(n: number) {
    k.adim = n;
    ipucuAcik = false;
    const r = rehber();
    if (r && n >= r.adimlar.length && !k.biten.includes(r.id)) k.biten.push(r.id);
    kaydet();
    guncelle();
  }

  function secim() {
    kutu.append(el('strong', 'rh-baslik', 'Adım Adım Yap: hangisini kuralım?'));
    const sira = el('div', 'rh-kartlar');
    for (const r of REHBERLER) {
      const b = dugme('', 'rh-kart', () => baslat(r.id));
      b.append(el('strong', '', `${k.biten.includes(r.id) ? '✓ ' : ''}${r.ad}`), el('small', '', `${r.duzey} · ${r.adimlar.length} adım`), el('span', '', r.ozet));
      sira.append(b);
    }
    kutu.append(sira, el('p', 'rh-not', 'Başlayınca boş bir proje açılır. Şu anki projene ↩ (Ctrl+Z) ile dönebilirsin.'));
  }

  function bitis(r: Rehber) {
    const zor = [...new Set([...k.ipucu, ...k.atlanan])].sort((a, b) => a - b);
    kutu.append(
      el('strong', 'rh-baslik', `🎉 ${r.ad} tamamlandı`),
      el(
        'p',
        '',
        zor.length
          ? `İpucu aldığın ya da atladığın adımlar: ${zor.map((i) => `${i + 1}. ${r.adimlar[i].baslik}`).join(', ')}. Aynı uygulamayı bir kez daha kurup bu adımları kendin yapmayı dene.`
          : 'Bütün adımları ipucu almadan yaptın. Bir sonraki uygulamaya geçebilirsin.'
      )
    );
    const alt = el('div', 'rh-alt');
    const sonraki = REHBERLER[REHBERLER.indexOf(r) + 1];
    alt.append(dugme('Yeniden kur', zor.length ? 'rh-ana' : '', () => baslat(r.id)));
    if (sonraki) alt.append(dugme(`Sıradaki: ${sonraki.ad} →`, zor.length ? '' : 'rh-ana', () => baslat(sonraki.id)));
    alt.append(dugme('Kendi uygulamama devam et', '', () => { k.id = ''; k.acik = false; kaydet(); guncelle(); }));
    kutu.append(alt);
  }

  function adimCiz(r: Rehber, a: Adim, tamam: boolean) {
    const ust = el('div', 'rh-ust');
    const noktalar = el('div', 'rh-noktalar');
    r.adimlar.forEach((_, i) => {
      const n = el('i', i === k.adim ? 'simdi' : k.atlanan.includes(i) ? 'atla' : k.yapilan.includes(i) ? 'tamam' : '');
      noktalar.append(n);
    });
    ust.append(el('strong', 'rh-baslik', `${r.ad} · Adım ${k.adim + 1} / ${r.adimlar.length}: ${a.baslik}`), noktalar);
    const metin = el('p', 'rh-yap', a.yap);
    const neden = el('p', 'rh-neden', a.neden);
    kutu.append(ust, metin, neden);
    if (ipucuAcik) kutu.append(el('p', 'rh-ipucu', `İpucu: ${a.ipucu}`));
    const alt = el('div', 'rh-alt');
    const sonuc = el('span', tamam ? 'rh-tamam' : 'rh-bekle', tamam ? '✓ Oldu!' : 'Yapmanı bekliyorum…');
    sonuc.setAttribute('role', 'status');
    alt.append(
      dugme('← Önceki', '', () => git(k.adim - 1), k.adim === 0),
      dugme('İpucu', '', () => {
        ipucuAcik = !ipucuAcik;
        if (!k.ipucu.includes(k.adim)) k.ipucu.push(k.adim);
        kaydet();
        guncelle();
      }),
      sonuc
    );
    if (!tamam) alt.append(dugme('Bu adımı atla', 'rh-sade', () => { if (!k.atlanan.includes(k.adim)) k.atlanan.push(k.adim); git(k.adim + 1); }));
    alt.append(dugme(k.adim === r.adimlar.length - 1 ? 'Bitir' : 'Sonraki →', 'rh-ana', () => git(k.adim + 1), !tamam));
    alt.append(dugme('Başka uygulama', 'rh-sade', () => { k.id = ''; kaydet(); guncelle(); }));
    kutu.append(alt);
  }

  /** Proje ya da telefon her değiştiğinde çağrılır; yalnızca görünen bir şey değiştiyse yeniden çizer. */
  function guncelle() {
    document.querySelectorAll('.rh-hedef').forEach((e) => e.classList.remove('rh-hedef'));
    const r = rehber();
    const a = r?.adimlar[k.adim];
    let tamam = false;
    if (k.acik && a) {
      tamam = k.yapilan.includes(k.adim) || a.tamam(al());
      if (tamam && !k.yapilan.includes(k.adim)) {
        k.yapilan.push(k.adim);
        k.atlanan = k.atlanan.filter((i) => i !== k.adim);
        kaydet();
      }
      if (!tamam) a.hedef?.()?.classList.add('rh-hedef');
    }
    const yeni = JSON.stringify([k, tamam, ipucuAcik]);
    if (yeni === imza) return;
    imza = yeni;
    kutu.hidden = !k.acik;
    kutu.replaceChildren();
    if (!k.acik) return;
    if (r && a) adimCiz(r, a, tamam);
    else if (r) bitis(r);
    else secim();
    const kapat = dugme('✕', 'rh-kapat', () => { k.acik = false; kaydet(); guncelle(); });
    kapat.setAttribute('aria-label', 'Rehberi kapat');
    kutu.append(kapat);
  }

  return {
    guncelle,
    acKapat() {
      k.acik = !k.acik;
      kaydet();
      guncelle();
    },
  };
}
