<p align="center">
  <img src="./assets/logo.svg" alt="Spool Logo" width="96" height="96" />
</p>

<h1 align="center">Spool</h1>

<p align="center">
  Швидка мінімалістична десктопна програма під Windows та вебсайт для завантаження відео без водяних знаків та аудіо в максимальній якості до 2K — без сторонніх сайтів і реклами.
</p>

<p align="center">
  <a href="https://korolslava.github.io/spool/"><strong>Відкрити сайт Spool</strong></a> ·
  <a href="https://github.com/korolslava/spool/releases/latest"><strong>Завантажити для Windows</strong></a>
</p>

---

## Можливості

- **Мультиплатформність із коробки:** автоматично розпізнає посилання з **TikTok** (без водяних знаків), **Instagram** (Reels і відеопости), **Pinterest**, **YouTube** (відео та Shorts), **X (Twitter)**, **Reddit** і ще 1000+ сайтів через `yt-dlp`.
- **Тільки реальні доступні якості:** при вставці посилання Spool автоматично підтягує лише ті роздільності, які фізично є у цього відео (від найвищої до менших — напр. `480p / 360p / 240p` для 480p-відео або `4K / 2K / 1080p / 720p` для 4K), одразу обираючи найкращу доступну в `.mp4` зі швидким remux, плюс **Тільки аудіо (MP3 320 kbps з обкладинкою)**. Коректно визначає роздільність і для вертикальних відео (TikTok, Reels, Shorts).
- **Два режими роботи:**
  - **Прев'ю + кнопка «Завантажити»** — вставка посилання показує мініатюру, назву, автора, доступну роздільність і швидкий вибір формату.
  - **Автоскачування** — тумблер прямо в шапці вікна: вставив посилання (`Ctrl+V` будь-де у вікні або «Вставити») → відео миттєво йде в чергу.
- **Автооновлення програми («Оновити й перезапустити»):** Spool сам перевіряє нові релізи на GitHub при запуску й кожні 4 години, завантажує оновлення у фоні з перевіркою SHA-256 і показує зверху у шапці кнопку **«Оновити»** (працює для `setup` і `portable .exe`).
- **Нульова ручна інсталяція рушія:** при першому запуску Spool сам завантажує та перевіряє за SHA-256 `yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe` та ізольований JS-рантайм `deno.exe` (для YouTube 1080p/2K) у `%APPDATA%\Spool\bin\`. Оновлення `yt-dlp` — в 1 клік у Налаштуваннях.
- **Вбудований вхід в Instagram:** працює на Windows безвідмовно (обходить обмеження Chrome App-Bound Encryption), зберігає ізольовані куки й застосовує їх **виключно для Instagram**. Також підтримуються Firefox і користувацький `cookies.txt`.
- **Розумне закриття й системний трей:** якщо триває завантаження, натискання `×` ховає вікно в трей і сповіщає Windows-нотифікацією по завершенні; якщо черга порожня — програма повністю закривається.
- **Гнучкі налаштування:** зміна папки збереження (дефолт — системна `Downloads`), сортування по папках платформ, дефолтна якість, кількість паралельних завантажень (`1–4`), безпечне підхоплення відомих платформ із буфера при фокусі вікна.

## Стек

- **Electron 35** + **React 19** + **TypeScript (strict)** + **Vite 6** + **esbuild**
- **Рушій:** `yt-dlp` + `ffmpeg` + `deno` (керовані додатком)
- **Тести:** `Vitest`
- **Пакування Windows:** `electron-builder` (portable `.exe` + NSIS інсталятор)

## Швидкий старт (для розробки)

```bash
git clone https://github.com/korolslava/spool.git
cd spool
npm install
# Якщо npm 11 пропустив postinstall-скрипт Electron:
node scripts/ensure-electron.mjs

# Запуск у режимі розробки (HMR)
npm run dev
```

## Збірка готового Windows `.exe`

```bash
# Зібрати код + перевірити типи + запустити тести
npm run typecheck
npm test
npm run build

# Зібрати portable .exe та інсталятор у папку release/
npm run dist:win
```

Після виконання `npm run dist:win` готові файли з'являться у `release/`:
- `Spool-1.2.0-portable-win-x64.exe` — портативна версія (запускається одразу без інсталяції)
- `Spool-1.2.0-setup-win-x64.exe` — класичний інсталятор Windows
- `SHA256SUMS.txt` — контрольні суми SHA-256 для автооновлення

## Архітектура (для підтримки та розширення)

```text
src/
├── shared/          # Типи, безпечний парсер URL, детектор платформ, пресети якості, IPC-контракти
├── main/
│   ├── index.ts     # Вікно Electron, single-instance, розумний трей, безпечний фокус-буфер
│   ├── ipc.ts       # Типізовані IPC-обробники
│   ├── store.ts     # Атомарне збереження config.json та history.json
│   ├── auth.ts      # Ізольоване вікно входу Instagram + Netscape cookie-експорт
│   ├── thumbnail.ts # Завантаження прев'ю в main-процесі (без CORS/Referer блокувань)
│   └── engine/
│       ├── provider.ts       # Інтерфейс MediaProvider (точка розширення для фото/каруселей у v2)
│       ├── binaries.ts       # Автозавантаження, SHA-256 перевірка й оновлення yt-dlp/ffmpeg/deno
│       ├── ytdlp-args.ts     # Генератор безпечних аргументів yt-dlp
│       ├── ytdlp-parser.ts   # Парсер прогресу, фінального шляху та українських помилок
│       ├── ytdlp-provider.ts # Реалізація MediaProvider через spawn
│       └── queue.ts          # Черга з паралельністю, дедуплікацією, скасуванням і повтором
├── preload/         # Ізольований contextBridge (`window.spool`)
└── renderer/        # Сучасний темний UI (React + локальний шрифт Manrope + нативний <dialog>)

site/                # Офіційний вебсайт Spool (Apple Liquid Glass, UA/EN, SEO, GitHub Pages)
web-api/             # Опціональний open-source Node + yt-dlp бекенд (Docker + Render Blueprint)
```

## Вебсайт і опціональний Web API

- **Живий сайт (GitHub Pages):** [https://korolslava.github.io/spool/](https://korolslava.github.io/spool/)
- Локальний запуск сайту: `npm run dev:site`, продакшн-збірка: `npm run build:site` → `dist-site/`.
- Опціональний хмарний бекенд для завантаження прямо з браузера лежить у [`web-api/`](./web-api/README.md) (готовий `Dockerfile` + [`render.yaml`](./render.yaml) для безкоштовного деплою на Render).
