# KampüsCep Mobil Studio

A fast, zero-login, browser-based visual mobile application IDE built with **TypeScript** and **Vite**. Designed for vocational high school (MTAL) computer science students, educators, and makers as a modern, self-contained alternative to cloud-dependent block programming tools.

**Live Demo:** [https://mobilapp.mehmetkarahan.com](https://mobilapp.mehmetkarahan.com)

---

## Why KampüsCep Mobil Studio?

Traditional educational mobile app builders often require Google accounts, companion mobile apps on local Wi-Fi, or fast internet connections that struggle in school labs and behind restrictive firewalls. **KampüsCep Mobil Studio** runs 100% client-side in any modern browser:

- **Zero Login & Zero Install:** Open the URL and start designing and testing immediately.
- **Classroom-Ready & Firewall-Safe:** Built-in mock JSON APIs (`mock://duyurular`, `mock://yemekhane`, `mock://havadurumu`, `mock://sozluk`), offline speech/sound synthesis, and local TinyDB (`localStorage`) persistence.
- **Beyond App Inventor:** Includes nested container layouts (`Row`, `Card`), live SVG charts, 2D Canvas drawing, offline AI text analysis, multi-screen navigation, a live multi-tab debugger, and a dual-language code bridge.

---

## Key Features

- **36 Visual & Non-Visible Components:**
  - **Layouts:** `Row`, `Card`, `Divider`, `Spacer` (with `parentId` nesting & drag-and-drop reordering)
  - **UI:** `Label`, `Button`, `FAB`, `Badge`, `ProgressBar`, `Image` (supports local image upload via Base64)
  - **Inputs & Pickers:** `TextBox` (text/number/password/multiline), `CheckBox`, `Switch`, `Slider`, `Spinner`, `DatePicker`, `TimePicker`, `RatingBar`
  - **Charts, Drawing & Web:** Interactive SVG `Chart` (Bar / Line / Pie), touch-enabled 2D `Canvas`, `ListView`, OpenStreetMap `Map`, `WebViewer`
  - **Sensors, Media & Data:** `Clock` (multi-timer), `TinyDB`, `Web` (HTTP GET + JSON path parser), `TextToSpeech`, `SpeechRecognizer`, `Camera`, `BarcodeScanner`, Web Audio `Sound`, `Accelerometer`, `LocationSensor`, `Notifier`, `Share`, offline `AIHelper`
- **Multi-Screen Architecture:** Create/manage multiple screens (`Screen1`, `Screen2`, ...) with `openScreen(startValue)` and `closeScreen()`.
- **Visual Blocks & Expression Builder:** Event hats, custom **Procedures**, `if / then / else`, `repeat N times` loops, and a 14-mode visual expression builder (`jsonGet`, `aiAnalyze`, `clockNow`, `listOp`, `math`, `logic`, `compare`, `textOp`, `tinyDbGet`, etc.).
- **Live "Test in Web" Simulator & Debugger:**
  - Switchable phone viewport sizes (`S`, `M`, `L`) + pop-out test window
  - Interactive sensor bar (`Shake`, `QR`, `Camera`, `Speech`, `GPS`)
  - Live 3-tab debugger (`Console`, `Variables`, `TinyDB Inspector`)
- **Dual-Language Code Bridge:** Real-time **ES6 JavaScript** and **Python** code generation from visual blocks.
- **One-Click Standalone HTML5 / PWA Export:** Download your app as a single portable `.html` file ready to run on phones or browsers.
- **40-Step Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)** & JSON project import/export (with automatic v1 -> v2 schema migration).

---

## Local Development

```bash
npm install
npm run dev      # Start Vite development server
npm run build    # Type-check with TypeScript (tsc --noEmit) and build dist/
npm run preview  # Preview production build locally
```

---

## Project Structure

```text
src/
├── main.ts              # IDE shell, screen manager, undo/redo, properties & debugger
├── types.ts             # v2 project schema & v1->v2 migration
├── palette.ts           # 36 component specs & event definitions
├── templates.ts         # 6 built-in starter & curriculum templates
├── runtime.ts           # Interpreter engine, Web Audio synth, AI helper, JS/Python bridge & HTML5 export
├── style.css            # Light/dark theme tokens & IDE layout styles
└── ui/
    ├── phoneRenderer.ts # Designer & interactive phone screen renderer
    ├── blocksView.ts    # Visual block drawer & event/procedure canvas
    └── exprModal.ts     # Visual 14-kind expression builder modal
```

---

## Roadmap

- Full English / multi-language UI localization (i18n)
- Visual drag-and-drop block snapping on the Blocks canvas
- Automated unit & end-to-end test suite for the runtime and exporter
- Extensible custom component plugin API

---

## Contributing

Contributions, bug reports, and educational templates are welcome! Feel free to open an issue or submit a pull request.

## License

Licensed under the [MIT License](LICENSE).
