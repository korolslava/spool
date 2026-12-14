<p align="center">
  <img src="./assets/logo.svg" alt="Spool Logo" width="96" height="96" />
</p>

<h1 align="center">Spool</h1>

<p align="center">
  Швидка мінімалістична десктопна програма під Windows та вебсайт для завантаження відео без водяних знаків та аудіо в максимальній якості до 2K/4K — без сторонніх сайтів і реклами.
</p>

<p align="center">
  <a href="./README.md"><strong>English README</strong></a> ·
  <a href="https://korolslava.github.io/spool/"><strong>Відкрити сайт Spool</strong></a> ·
  <a href="https://github.com/korolslava/spool/releases/latest"><strong>Завантажити для Windows</strong></a>
</p>

<p align="center">
  <img src="./docs/screenshots/spool-app-uk.png" alt="Інтерфейс Spool у стилі Apple Liquid Glass" width="840" />
</p>

---

## Можливості

- **Мультиплатформність із коробки:** автоматично розпізнає посилання з **TikTok** (без водяних знаків), **Instagram** (Reels і відеопости), **Pinterest**, **YouTube** (відео та Shorts), **X (Twitter)**, **Reddit** і ще 1000+ сайтів через `yt-dlp`.
- **Тільки реальні доступні якості:** при вставці посилання Spool підтягує лише ті роздільності, які фізично є у цього відео (від найвищої до менших — напр. `480p / 360p / 240p` для 480p-відео або `4K / 2K / 1080p / 720p` для 4K), одразу обираючи найкращу доступну в `.mp4` зі швидким remux, плюс **Тільки аудіо (MP3 320 kbps з обкладинкою)**. Коректно визначає роздільність і для вертикальних відео (TikTok, Reels, Shorts).
- **Два режими роботи:**
  - **Прев'ю + кнопка «Завантажити»** — вставка посилання показує мініатюру, назву, автора, доступну роздільність і швидкий вибір формату.
  - **Автоскачування** — тумблер прямо в шапці вікна: вставив посилання (`Ctrl+V` будь-де у вікні або «Вставити») → відео миттєво йде в чергу.
- **Автооновлення програми («Оновити й перезапустити»):** Spool сам перевіряє нові релізи на GitHub при запуску й кожні 4 години, завантажує оновлення у фоні з перевіркою SHA-256 і показує зверху у шапці кнопку **«Оновити»** (працює для `setup` і `portable .exe`).
- **Нульова ручна інсталяція рушія:** при першому запуску Spool сам завантажує та перевіряє за SHA-256 `yt-dlp.exe`, `ffmpeg.exe`, `ffprobe.exe` та ізольований JS-рантайм `deno.exe` у `%APPDATA%\Spool\bin\`. Оновлення `yt-dlp` — в 1 клік у Налаштуваннях.
- **Вбудований вхід в Instagram:** працює на Windows безвідмовно (обходить обмеження Chrome App-Bound Encryption), зберігає ізольовані куки й застосовує їх **виключно для Instagram**.
- **Розумне закриття й системний трей:** якщо триває завантаження, натискання `×` ховає вікно в трей і сповіщає Windows-нотифікацією по завершенні; якщо черга порожня — програма повністю закривається.
- **Гнучкі налаштування:** зміна папки збереження (дефолт — системна `Downloads`), сортування по папках платформ, дефолтна якість, кількість паралельних завантажень (`1–4`).

## Швидкий старт (для розробки)

```bash
git clone https://github.com/korolslava/spool.git
cd spool
npm install
# Якщо npm 11 пропустив postinstall-скрипт Electron:
node scripts/ensure-electron.mjs

# Запуск десктопного додатку (HMR)
npm run dev

# Локальний запуск сайту
npm run dev:site
```

## Збірка готового Windows `.exe`

```bash
npm run typecheck
npm test
npm run build
npm run build:site
npm run dist:win
```

## Вебсайт і опціональний Web API

- **Живий сайт (GitHub Pages):** [https://korolslava.github.io/spool/](https://korolslava.github.io/spool/)
- Опціональний хмарний бекенд лежить у [`web-api/`](./web-api/README.md) (готовий `Dockerfile` + [`render.yaml`](./render.yaml) для безкоштовного деплою на Render).

## Ліцензія

Поширюється під ліцензією [MIT](./LICENSE).
