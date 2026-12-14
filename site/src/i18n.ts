export type Lang = 'uk' | 'en';

export interface SiteCopy {
  nav: {
    features: string;
    platforms: string;
    download: string;
    faq: string;
    cta: string;
  };
  hero: {
    eyebrow: string;
    titleTop: string;
    titleAccent: string;
    subtitle: string;
    placeholder: string;
    submitWeb: string;
    submitCheck: string;
    downloadDesktop: string;
    portableNote: string;
    liveWebReady: string;
    desktopRecommended: string;
    invalidUrl: string;
    detectedBannerTitle: (platform: string) => string;
    detectedBannerBody: string;
    detectedDownloadBtn: string;
    webApiErrorFallback: string;
    webInspecting: string;
    webDownloadBtn: string;
    apiConfigToggle: string;
    apiConfigPlaceholder: string;
    apiConfigSave: string;
    apiConfigClear: string;
  };
  demo: {
    caption: string;
    autoToggle: string;
    settingsBtn: string;
    downloadBtn: string;
    doneLabel: string;
    queueHeading: string;
    samples: Array<{
      id: 'tiktok' | 'pinterest' | 'instagram' | 'youtube';
      tabLabel: string;
      url: string;
      title: string;
      author: string;
      duration: string;
      maxLabel: string;
      qualities: string[];
      activeQuality: string;
      sizeLabel: string;
    }>;
  };
  marqueeLabel: string;
  bento: {
    heading: string;
    subheading: string;
    cards: Array<{
      badge: string;
      title: string;
      body: string;
      wide?: boolean;
    }>;
  };
  platforms: {
    heading: string;
    subheading: string;
    items: Array<{
      id: 'tiktok' | 'instagram' | 'pinterest' | 'youtube' | 'x' | 'reddit';
      name: string;
      tagline: string;
      detail: string;
      highlights: string[];
    }>;
  };
  downloadSection: {
    heading: string;
    subheading: string;
    latestBadge: (version: string) => string;
    setupTitle: string;
    setupDesc: string;
    setupCta: string;
    portableTitle: string;
    portableDesc: string;
    portableCta: string;
    trustPoints: string[];
    allReleases: string;
  };
  faq: {
    heading: string;
    items: Array<{ q: string; a: string }>;
  };
  footer: {
    tagline: string;
    github: string;
    releases: string;
    license: string;
  };
}

export const COPY: Record<Lang, SiteCopy> = {
  uk: {
    nav: {
      features: 'Можливості',
      platforms: 'Платформи',
      download: 'Завантажити',
      faq: 'Питання',
      cta: 'Скачати Spool',
    },
    hero: {
      eyebrow: 'Без реклами · Open Source · Windows 10/11',
      titleTop: 'Скачуй відео з будь-якої платформи',
      titleAccent: 'в один дотик',
      subtitle:
        'TikTok без водяних знаків, Instagram Reels, Pinterest, YouTube до 2K MP4 та MP3 320 kbps. Встав посилання — Spool сам розпізнає джерело й підтягне лише реальні доступні якості.',
      placeholder: 'Вставте посилання з TikTok, Instagram, Pinterest, YouTube…',
      submitWeb: 'Перевірити',
      submitCheck: 'Розпізнати',
      downloadDesktop: 'Завантажити для Windows',
      portableNote: 'Безкоштовно · Setup та Portable · Автооновлення',
      liveWebReady: 'Онлайн-режим активний',
      desktopRecommended: 'Швидше й без лімітів у додатку',
      invalidUrl: 'Вставте коректне посилання, що починається з http:// або https://',
      detectedBannerTitle: (platform) => `Посилання з ${platform} готове до завантаження`,
      detectedBannerBody:
        'Щоб завантажувати відео без водяних знаків, обмежень швидкості та блокувань хмарних IP, відкрийте посилання у десктопному Spool — він працює напряму з вашого ПК.',
      detectedDownloadBtn: 'Завантажити Spool для Windows',
      webApiErrorFallback:
        'Онлайн-сервер зараз недоступний або платформа обмежила хмарний IP. Десктопний Spool на Windows качає це посилання напряму без блокувань.',
      webInspecting: 'Отримуємо доступні роздільності відео…',
      webDownloadBtn: 'Завантажити файл',
      apiConfigToggle: 'Підключити власний Web API',
      apiConfigPlaceholder: 'https://your-spool-api.onrender.com',
      apiConfigSave: 'Зберегти',
      apiConfigClear: 'Скинути',
    },
    demo: {
      caption: 'Живий інтерфейс Spool · Apple Liquid Glass · натисніть платформу для перевірки',
      autoToggle: 'Автоскачування',
      settingsBtn: 'Налаштування',
      downloadBtn: 'Завантажити',
      doneLabel: 'Готово',
      queueHeading: 'Останнє завантаження',
      samples: [
        {
          id: 'tiktok',
          tabLabel: 'TikTok',
          url: 'https://vm.tiktok.com/ZM6studio/',
          title: 'Кінематографічний B-roll на телефон без стабілізатора',
          author: '@studio.cuts',
          duration: '0:47',
          maxLabel: 'До 1080p · без водяного знаку',
          qualities: ['1080p', '720p', '576p', 'MP3'],
          activeQuality: '1080p',
          sizeLabel: '18.4 МБ',
        },
        {
          id: 'pinterest',
          tabLabel: 'Pinterest',
          url: 'https://pin.it/4nordicRoom',
          title: 'Скандинавський інтер’єр: 5 деталей атмосфери',
          author: 'nordic.visuals',
          duration: '0:34',
          maxLabel: 'До 480p · лише реальні якості',
          qualities: ['480p', '360p', '240p', 'MP3'],
          activeQuality: '480p',
          sizeLabel: '6.2 МБ',
        },
        {
          id: 'instagram',
          tabLabel: 'Instagram',
          url: 'https://www.instagram.com/reel/C8deskCraft/',
          title: 'Мінімалістичне робоче місце 2026 — світло і девайси',
          author: 'desk.craft',
          duration: '0:29',
          maxLabel: 'До 1080p · ізольований вхід',
          qualities: ['1080p', '720p', 'MP3'],
          activeQuality: '1080p',
          sizeLabel: '14.8 МБ',
        },
        {
          id: 'youtube',
          tabLabel: 'YouTube',
          url: 'https://youtu.be/designCraft2K',
          title: 'Як працює оптика Apple Liquid Glass у сучасних інтерфейсах',
          author: 'Design Lab',
          duration: '12:18',
          maxLabel: 'До 4K · автовибір 2K MP4',
          qualities: ['4K', '2K', '1080p', '720p', '480p', 'MP3'],
          activeQuality: '2K',
          sizeLabel: '142 МБ',
        },
      ],
    },
    marqueeLabel: 'Працює з понад 1000 платформ завдяки рушію yt-dlp',
    bento: {
      heading: 'Створений, щоб не витрачати твій час',
      subheading:
        'Жодних спливаючих вікон, таймерів очікування чи фейкових кнопок «Download». Просто чистий швидкий інструмент.',
      cards: [
        {
          badge: 'Розумні якості',
          title: 'Тільки реальні роздільності відео',
          body: 'Якщо відео існує максимум у 480p, Spool покаже 480p, 360p, 240p і MP3 — жодного обману з фейковим 2K. Найкраща доступна якість завжди обирається автоматично.',
          wide: true,
        },
        {
          badge: 'TikTok без лого',
          title: 'Чисте відео без водяних знаків',
          body: 'Підтримує короткі посилання vm.tiktok.com та звичайний текст із кнопки «Поділитися» — витягує чистий потік напряму.',
        },
        {
          badge: 'Instagram на Windows',
          title: 'Вбудований безпечний вхід',
          body: 'Працює попри шифрування куків Chrome на Windows: логінишся один раз у вікні Spool, і куки використовуються строго лише для Instagram.',
        },
        {
          badge: 'Автоматизація',
          title: 'Режим «Автоскачування» і розумний трей',
          body: 'Увімкни тумблер у шапці — кожен Ctrl+V одразу летить у паралельну чергу (до 4 файлів). Закрив вікно під час скачування — Spool тихо докачає у треї.',
          wide: true,
        },
        {
          badge: 'Завжди свіжий',
          title: 'Автооновлення як в Antigravity',
          body: 'Spool сам завантажує yt-dlp, ffmpeg і Deno при першому запуску та пропонує оновлення програми кнопкою «Оновити» прямо у шапці з перевіркою SHA-256.',
          wide: true,
        },
        {
          badge: 'Приватність',
          title: '100% локально й без реклами',
          body: 'Жодної телеметрії, трекерів чи сторонніх серверів — посилання обробляються прямо на твоєму ПК. Повністю відкритий код на GitHub.',
        },
      ],
    },
    platforms: {
      heading: 'Усі улюблені платформи в одному вікні',
      subheading:
        'Обирай платформу, щоб подивитися, як Spool оптимізує завантаження саме для неї.',
      items: [
        {
          id: 'tiktok',
          name: 'TikTok',
          tagline: 'Відео без водяних знаків у максимальній якості',
          detail:
            'Копіюй посилання з додатку або браузера (навіть разом із текстом «Дивись це відео…») — Spool автоматично виріже чистий URL, прибере водяний знак і збереже оригінальний вертикальний MP4.',
          highlights: ['Без водяного знаку TikTok', 'Підтримка vm.tiktok.com / vt.tiktok.com', 'Оригінальний 1080p MP4 або MP3'],
        },
        {
          id: 'instagram',
          name: 'Instagram',
          tagline: 'Reels і відеопости без сторонніх сайтів',
          detail:
            'Завантажуй публічні Reels в один клік, а якщо Instagram просить увійти — натисни «Підключити Instagram» у Налаштуваннях. Твоя сесія ізольована і ніколи не передається на інші сайти.',
          highlights: ['Reels та відеопости у 1080p', 'Вбудоване вікно входу для Windows', 'Ізольовані куки лише для instagram.com'],
        },
        {
          id: 'pinterest',
          name: 'Pinterest',
          tagline: 'Відеопіни та короткі pin.it посилання',
          detail:
            'Spool розкриває скорочені pin.it посилання, автоматично знаходить найвищу реальну роздільність піну та об’єднує потоки в готовий MP4 за секунду.',
          highlights: ['Підтримка pin.it та регіональних доменів', 'Швидкий HLS-збірник у 4 потоки', 'Тільки реальні доступні якості'],
        },
        {
          id: 'youtube',
          name: 'YouTube',
          tagline: 'Відео та Shorts до 2K / 4K MP4 та MP3 320 kbps',
          detail:
            'Вбудований ізольований JS-рантайм Deno гарантує стабільний доступ до 1080p, 2K (1440p) і 4K без ручного налаштування, а швидкий remux через ffmpeg дає чистий MP4 без втрати якості.',
          highlights: ['До 2K / 4K MP4 без повільного перекодування', 'Аудіо MP3 320 kbps з обкладинкою', 'Автоматичний Deno JS runtime'],
        },
        {
          id: 'x',
          name: 'X (Twitter)',
          tagline: 'Відео з твітів без стиснення й реклами',
          detail:
            'Просто скопіюй посилання на пост в X або Twitter — Spool миттєво забере найвищий доступний бітрейт у MP4.',
          highlights: ['Підтримка x.com та twitter.com', 'Максимальний бітрейт джерела', 'Збереження назви та автора'],
        },
        {
          id: 'reddit',
          name: 'Reddit',
          tagline: 'Відео зі звуком (без «німих» файлів)',
          detail:
            'Reddit розділяє відео й аудіо на два окремих потоки. Spool автоматично склеює їх через ffmpeg у повноцінний MP4 зі звуком.',
          highlights: ['Автоматичне склеювання відео + звук', 'Підтримка reddit.com та redd.it', 'Готово до відправлення в Telegram'],
        },
      ],
    },
    downloadSection: {
      heading: 'Завантаж Spool для Windows',
      subheading:
        'Встанови один раз — усі наступні версії Spool завантажуватиме сам і пропонуватиме перезапуск у шапці вікна.',
      latestBadge: (version) => `Актуальний реліз · v${version}`,
      setupTitle: 'Windows Інсталятор (Рекомендовано)',
      setupDesc: 'Звичайне встановлення з ярликом на робочому столі, меню Пуск та тихим автооновленням.',
      setupCta: 'Завантажити Setup .exe',
      portableTitle: 'Портативна версія',
      portableDesc: 'Один самодостатній .exe файл — запускається з будь-якої папки або флешки без інсталяції.',
      portableCta: 'Завантажити Portable .exe',
      trustPoints: [
        '100% безкоштовно · Open Source (MIT)',
        'Перевірка цілісності SHA-256',
        'Автоматичне встановлення yt-dlp, ffmpeg і Deno',
      ],
      allReleases: 'Усі релізи та контрольні суми на GitHub',
    },
    faq: {
      heading: 'Часті питання',
      items: [
        {
          q: 'Чи прибирає Spool водяний знак із TikTok?',
          a: 'Так. Spool автоматично обирає оригінальний відеопотік TikTok без водяних знаків у максимальній доступній роздільності MP4.',
        },
        {
          q: 'Чи потрібно мені окремо встановлювати Python, yt-dlp або ffmpeg?',
          a: 'Ні. При першому запуску Spool сам завантажить yt-dlp, ffmpeg та Deno у свою папку AppData, перевірить їх за SHA-256 і надалі оновлюватиме їх в 1 клік у Налаштуваннях.',
        },
        {
          q: 'Чому на сайті є кнопка завантаження програми, а не лише онлайн-качалка?',
          a: 'Хмарні сервери онлайн-сайтів постійно отримують блокування IP від YouTube та Instagram, мають ліміти розміру й вимушені показувати рекламу. Десктопний Spool працює напряму з твого комп’ютера — миттєво, до 2K/4K, без реклами й блокувань. А за бажанням до цього ж сайту підключається відкритий бекенд із папки web-api/.',
        },
        {
          q: 'Як оновлюється сама програма Spool?',
          a: 'Починаючи з версії v1.2.0, Spool сам тихо перевіряє нові релізи на GitHub, завантажує оновлення з перевіркою SHA-256 і показує зелену кнопку «Оновити» прямо у шапці вікна.',
        },
        {
          q: 'Чи безпечний Spool? Чому Windows SmartScreen може показати попередження?',
          a: 'Весь вихідний код Spool відкритий на GitHub (korolslava/spool), кожна збірка має SHA256SUMS.txt. Попередження SmartScreen на Windows з’являється лише тому, що це безкоштовний студентський open-source проєкт без платного комерційного сертифіката підпису — натисніть «Докладніше → Виконати все одно» або зберіть .exe самі з коду.',
        },
      ],
    },
    footer: {
      tagline: 'Створено для швидкого збереження відео без реклами та зайвого шуму.',
      github: 'Код на GitHub',
      releases: 'Релізи',
      license: 'Ліцензія MIT',
    },
  },
  en: {
    nav: {
      features: 'Features',
      platforms: 'Platforms',
      download: 'Download',
      faq: 'FAQ',
      cta: 'Get Spool',
    },
    hero: {
      eyebrow: 'Zero Ads · Open Source · Windows 10/11',
      titleTop: 'Download video from any platform',
      titleAccent: 'in one click',
      subtitle:
        'Watermark-free TikTok, Instagram Reels, Pinterest, YouTube up to 2K MP4, and 320 kbps MP3. Paste any link — Spool auto-detects the source and offers only the real available resolutions.',
      placeholder: 'Paste a link from TikTok, Instagram, Pinterest, YouTube…',
      submitWeb: 'Inspect',
      submitCheck: 'Detect',
      downloadDesktop: 'Download for Windows',
      portableNote: 'Free forever · Setup & Portable · Auto-Update',
      liveWebReady: 'Web API connected',
      desktopRecommended: 'Fastest & unlimited in the desktop app',
      invalidUrl: 'Please paste a valid http:// or https:// URL.',
      detectedBannerTitle: (platform) => `${platform} link ready to download`,
      detectedBannerBody:
        'For watermark-free downloads at full speed without cloud datacenter IP blocks or file limits, open this link in the Spool desktop app for Windows.',
      detectedDownloadBtn: 'Download Spool for Windows',
      webApiErrorFallback:
        'The web backend is currently offline or blocked by the platform IP wall. The Spool Windows app downloads directly from your PC with zero limits.',
      webInspecting: 'Fetching available video resolutions…',
      webDownloadBtn: 'Download file',
      apiConfigToggle: 'Connect custom Web API',
      apiConfigPlaceholder: 'https://your-spool-api.onrender.com',
      apiConfigSave: 'Save',
      apiConfigClear: 'Clear',
    },
    demo: {
      caption: 'Interactive Spool preview · Apple Liquid Glass · click a platform below',
      autoToggle: 'Auto-download',
      settingsBtn: 'Settings',
      downloadBtn: 'Download',
      doneLabel: 'Done',
      queueHeading: 'Recent download',
      samples: [
        {
          id: 'tiktok',
          tabLabel: 'TikTok',
          url: 'https://vm.tiktok.com/ZM6studio/',
          title: 'Cinematic smartphone B-roll without a gimbal',
          author: '@studio.cuts',
          duration: '0:47',
          maxLabel: 'Up to 1080p · no watermark',
          qualities: ['1080p', '720p', '576p', 'MP3'],
          activeQuality: '1080p',
          sizeLabel: '18.4 MB',
        },
        {
          id: 'pinterest',
          tabLabel: 'Pinterest',
          url: 'https://pin.it/4nordicRoom',
          title: 'Nordic interior design: 5 lighting details',
          author: 'nordic.visuals',
          duration: '0:34',
          maxLabel: 'Up to 480p · real formats only',
          qualities: ['480p', '360p', '240p', 'MP3'],
          activeQuality: '480p',
          sizeLabel: '6.2 MB',
        },
        {
          id: 'instagram',
          tabLabel: 'Instagram',
          url: 'https://www.instagram.com/reel/C8deskCraft/',
          title: 'Minimalist desk setup 2026 — lighting & gear tour',
          author: 'desk.craft',
          duration: '0:29',
          maxLabel: 'Up to 1080p · isolated login',
          qualities: ['1080p', '720p', 'MP3'],
          activeQuality: '1080p',
          sizeLabel: '14.8 MB',
        },
        {
          id: 'youtube',
          tabLabel: 'YouTube',
          url: 'https://youtu.be/designCraft2K',
          title: 'Inside Apple Liquid Glass optical shaders & motion',
          author: 'Design Lab',
          duration: '12:18',
          maxLabel: 'Up to 4K · auto-picks 2K MP4',
          qualities: ['4K', '2K', '1080p', '720p', '480p', 'MP3'],
          activeQuality: '2K',
          sizeLabel: '142 MB',
        },
      ],
    },
    marqueeLabel: 'Works across 1,000+ video sites powered by yt-dlp',
    bento: {
      heading: 'Built to respect your time',
      subheading:
        'No pop-up ads, no countdown timers, no fake Download buttons. Just a fast, native studio utility.',
      cards: [
        {
          badge: 'Honest Quality',
          title: 'Only real available resolutions',
          body: 'If a clip tops out at 480p, Spool offers 480p, 360p, 240p, and MP3 — never fake 2K buttons. The highest real quality is automatically selected first.',
          wide: true,
        },
        {
          badge: 'Clean TikToks',
          title: 'Zero watermarks out of the box',
          body: 'Paste share text or short vm.tiktok.com URLs — Spool extracts the clean direct stream automatically.',
        },
        {
          badge: 'Instagram on Windows',
          title: 'Built-in isolated login',
          body: 'Bypasses Windows Chrome cookie encryption cleanly: sign in once inside Spool and cookies are strictly scoped to Instagram only.',
        },
        {
          badge: 'Fast Workflow',
          title: 'Auto-Download & Smart System Tray',
          body: 'Flip one switch in the header so every Ctrl+V starts immediately (up to 4 concurrent downloads). Close to tray while active and get notified on finish.',
          wide: true,
        },
        {
          badge: 'Always Fresh',
          title: 'Restart-to-Update built right in',
          body: 'Spool bootstraps yt-dlp, ffmpeg, and Deno automatically with SHA-256 verification and alerts you in the title bar whenever a new release drops.',
          wide: true,
        },
        {
          badge: 'Private by Design',
          title: '100% local with zero trackers',
          body: 'No telemetry, no ads, no cloud middlemen — links are processed directly on your PC with full open-source transparency on GitHub.',
        },
      ],
    },
    platforms: {
      heading: 'Every platform, one calm instrument',
      subheading: 'Pick a platform to see how Spool tailors downloads for it.',
      items: [
        {
          id: 'tiktok',
          name: 'TikTok',
          tagline: 'Watermark-free vertical MP4 at full source clarity',
          detail:
            'Paste directly from mobile share sheets or browser tabs. Spool strips extra caption text, detects vertical resolution accurately, and downloads clean MP4 or MP3.',
          highlights: ['No TikTok watermark', 'Supports vm.tiktok.com & vt.tiktok.com', 'True 1080p vertical MP4 or MP3'],
        },
        {
          id: 'instagram',
          name: 'Instagram',
          tagline: 'Reels & video posts without ad-filled websites',
          detail:
            'Download public Reels instantly, or connect your account once via the isolated in-app Instagram login when Instagram requires sign-in.',
          highlights: ['1080p Reels & video posts', 'Built-in Windows auth window', 'Cookies strictly scoped to Instagram'],
        },
        {
          id: 'pinterest',
          name: 'Pinterest',
          tagline: 'Video pins & short pin.it links',
          detail:
            'Expands pin.it links automatically, lists only the actual pin resolutions available, and remuxes HLS streams into clean MP4 files.',
          highlights: ['Supports pin.it & regional domains', '4x concurrent fragment speed', 'Real resolutions only'],
        },
        {
          id: 'youtube',
          name: 'YouTube',
          tagline: 'Videos & Shorts up to 2K / 4K MP4 and 320 kbps MP3',
          detail:
            'Auto-managed sandboxed Deno JS runtime keeps 1080p, 2K, and 4K extraction reliable out of the box with fast lossless ffmpeg MP4 remuxing.',
          highlights: ['Fast 2K / 4K MP4 remux', '320 kbps MP3 with cover art', 'Bundled Deno JS runtime'],
        },
        {
          id: 'x',
          name: 'X (Twitter)',
          tagline: 'Highest-bitrate post videos in one click',
          detail:
            'Drop any x.com or twitter.com post link to grab the crispest MP4 stream directly to your Downloads folder.',
          highlights: ['Supports x.com & twitter.com', 'Maximum source bitrate', 'Clean Windows-safe filenames'],
        },
        {
          id: 'reddit',
          name: 'Reddit',
          tagline: 'Videos with audio properly merged',
          detail:
            'Reddit separates video and audio tracks. Spool automatically merges both with ffmpeg so your saved MP4 always has sound.',
          highlights: ['Automatic video + audio merge', 'Supports reddit.com & redd.it', 'Instant Telegram/Windows playback'],
        },
      ],
    },
    downloadSection: {
      heading: 'Get Spool for Windows',
      subheading:
        'Install once — future releases download in the background and appear as a one-click Update button right in the header.',
      latestBadge: (version) => `Latest release · v${version}`,
      setupTitle: 'Windows Installer (Recommended)',
      setupDesc: 'Standard Windows setup with Desktop & Start Menu shortcuts and silent auto-updates.',
      setupCta: 'Download Setup .exe',
      portableTitle: 'Portable Executable',
      portableDesc: 'Single self-contained .exe file — run from any folder or USB drive with no installation.',
      portableCta: 'Download Portable .exe',
      trustPoints: [
        '100% Free · Open Source (MIT)',
        'SHA-256 verified updates',
        'Auto-managed yt-dlp, ffmpeg & Deno',
      ],
      allReleases: 'View all releases & SHA256SUMS on GitHub',
    },
    faq: {
      heading: 'Frequently asked questions',
      items: [
        {
          q: 'Does Spool remove the TikTok watermark?',
          a: 'Yes. Spool automatically grabs the clean direct video stream without watermarks at the highest available resolution.',
        },
        {
          q: 'Do I need to install Python, yt-dlp, or ffmpeg manually?',
          a: 'No. On first launch Spool downloads and SHA-256 verifies yt-dlp, ffmpeg, and Deno automatically, with one-click engine updates in Settings.',
        },
        {
          q: 'Why does Spool offer a desktop app alongside web download?',
          a: 'Cloud servers frequently hit datacenter IP blocks on YouTube and Instagram. Running Spool on your Windows PC uses your own connection for instant 2K/4K speeds with zero ads — while the optional open-source web-api/ lets you self-host browser downloads too.',
        },
        {
          q: 'How does auto-update work?',
          a: 'Starting from v1.2.0, Spool checks GitHub Releases silently on launch, verifies SHA-256 checksums, and surfaces a Restart-to-Update pill right in the window header.',
        },
        {
          q: 'Is Spool safe? Why might Windows SmartScreen show a warning?',
          a: 'All source code is public on GitHub (korolslava/spool) with SHA256SUMS.txt on every release. SmartScreen appears only because free open-source builds do not carry a paid commercial EV certificate — click More info → Run anyway, or build directly from source.',
        },
      ],
    },
    footer: {
      tagline: 'Built for fast, calm video downloads without ads or clutter.',
      github: 'GitHub Source',
      releases: 'Releases',
      license: 'MIT License',
    },
  },
};
