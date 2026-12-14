import type { AppLanguageSetting, QualityPresetId, ResolvedLanguage } from '@shared/types';

export function resolveAppLanguage(setting: AppLanguageSetting): ResolvedLanguage {
  if (setting === 'en' || setting === 'uk') return setting;
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    if (navigator.language.toLowerCase().startsWith('uk')) {
      return 'uk';
    }
  }
  return 'en';
}

export interface AppCopy {
  titleBar: {
    autoDownload: string;
    autoDownloadTip: string;
    updating: string;
    downloadingUpdateTip: (version: string) => string;
    updateBtn: (version: string | null) => string;
    updateBtnTip: (version: string) => string;
    settings: string;
    settingsCheckingTip: string;
    settingsInstallingTip: string;
    settingsUpdatingTip: string;
    settingsReadyTip: (version: string) => string;
    settingsNeedSetupTip: string;
    minimize: string;
    maximize: string;
    restore: string;
    close: string;
  };
  dock: {
    placeholder: string;
    ariaLabel: string;
    clear: string;
    paste: string;
    searching: string;
    download: string;
    inspect: string;
  };
  preview: {
    inspecting: string;
    technicalDetails: string;
    settings: string;
    dismiss: string;
    ariaPreview: string;
    upTo: (h: number) => string;
    ariaQualities: string;
    download: string;
  };
  queue: {
    ariaEmpty: string;
    emptyHeading: string;
    emptySub: string;
    moreSites: string;
    ariaQueue: string;
    heading: (count: number) => string;
    clearCompleted: string;
    progressLabel: (title: string) => string;
    queued: string;
    remaining: (eta: string) => string;
    convertingMp3: string;
    mergingMp4: string;
    done: string;
    cancelled: string;
    downloadFailed: string;
    technicalDetails: string;
    cancel: string;
    open: string;
    openFileTip: string;
    showInFolder: string;
    removeFromList: string;
    settings: string;
    retry: string;
    remove: string;
  };
  engineBanner: {
    errorTitle: string;
    updatingTitle: string;
    setupTitle: string;
    defaultSub: string;
    retry: string;
  };
  errors: {
    inspectFailed: string;
    invalidUrl: string;
    enqueueFailed: string;
    clipboardEmpty: string;
    startFailed: string;
    fileMissing: string;
    updateYtDlpFailed: string;
  };
  footer: {
    openFolderTip: (dir: string) => string;
    active: (count: number) => string;
    saved: (count: number) => string;
    ready: string;
  };
  settings: {
    title: string;
    close: string;
    languageGroup: string;
    languageHint: string;
    languageAuto: string;
    languageEn: string;
    languageUk: string;
    storageGroup: string;
    changeFolder: string;
    groupByPlatform: string;
    groupByPlatformHint: string;
    qualityGroup: string;
    qualityHint: string;
    presetSub: Record<QualityPresetId, string>;
    workflowGroup: string;
    autoDownload: string;
    autoDownloadHint: string;
    clipboardWatch: string;
    clipboardWatchHint: string;
    concurrency: string;
    authGroup: string;
    igTitle: string;
    igConnectedHint: string;
    igDisconnectedHint: string;
    igDisconnect: string;
    igConnect: string;
    igWaiting: string;
    igActiveNote: string;
    extraCookiesLabel: string;
    cookieNone: string;
    cookieFirefox: string;
    cookieFile: string;
    noFileSelected: string;
    chooseFile: string;
    engineGroup: string;
    ready: string;
    missing: string;
    checkingEngineUpdate: string;
    checkEngineUpdate: string;
    appUpdateGroup: string;
    appUpdateHint: string;
    restartToUpdate: (version: string) => string;
    checkingAppUpdate: string;
    downloadingAppUpdate: (version: string, pct: number) => string;
    checkAppUpdate: string;
    upToDate: (version: string) => string;
  };
}

export const APP_COPY: Record<ResolvedLanguage, AppCopy> = {
  en: {
    titleBar: {
      autoDownload: 'Auto-download',
      autoDownloadTip: 'Start downloading immediately on paste without preview',
      updating: 'Updating',
      downloadingUpdateTip: (v) => `Downloading Spool v${v}`,
      updateBtn: (v) => (v ? `Update v${v}` : 'Update'),
      updateBtnTip: (v) => `Restart Spool to install v${v}`,
      settings: 'Settings',
      settingsCheckingTip: 'Settings · Checking engine…',
      settingsInstallingTip: 'Settings · Installing engine…',
      settingsUpdatingTip: 'Settings · Updating yt-dlp…',
      settingsReadyTip: (v) => `Settings · Engine ready (yt-dlp ${v})`.trim(),
      settingsNeedSetupTip: 'Settings · Engine setup required',
      minimize: 'Minimize',
      maximize: 'Maximize',
      restore: 'Restore window',
      close: 'Close',
    },
    dock: {
      placeholder: 'Paste a link from TikTok, Instagram, Pinterest, YouTube…',
      ariaLabel: 'Video URL',
      clear: 'Clear input',
      paste: 'Paste',
      searching: 'Inspecting…',
      download: 'Download',
      inspect: 'Inspect',
    },
    preview: {
      inspecting: 'Fetching video info and available resolutions…',
      technicalDetails: 'Technical details',
      settings: 'Settings',
      dismiss: 'Dismiss message',
      ariaPreview: 'Video preview',
      upTo: (h) => `Up to ${h}p`,
      ariaQualities: 'Available qualities',
      download: 'Download',
    },
    queue: {
      ariaEmpty: 'Empty download queue',
      emptyHeading: 'Paste a link or press Ctrl+V anywhere in the window',
      emptySub:
        'Spool detects the platform automatically, grabs clean watermark-free TikToks, and lists only real available resolutions.',
      moreSites: '+ 1,000 sites',
      ariaQueue: 'Download queue',
      heading: (count) => `Downloads (${count})`,
      clearCompleted: 'Clear completed',
      progressLabel: (title) => `Download progress for ${title}`,
      queued: 'Queued…',
      remaining: (eta) => `${eta} left`,
      convertingMp3: 'Converting to MP3…',
      mergingMp4: 'Remuxing MP4 with ffmpeg…',
      done: 'Done',
      cancelled: 'Cancelled',
      downloadFailed: 'Download failed',
      technicalDetails: 'Technical details',
      cancel: 'Cancel',
      open: 'Open',
      openFileTip: 'Open file',
      showInFolder: 'Show in folder',
      removeFromList: 'Remove from list',
      settings: 'Settings',
      retry: 'Retry',
      remove: 'Remove',
    },
    engineBanner: {
      errorTitle: 'Could not prepare download engine',
      updatingTitle: 'Updating yt-dlp engine',
      setupTitle: 'First-time engine setup (one-time)',
      defaultSub: 'Downloading yt-dlp, ffmpeg, and Deno…',
      retry: 'Try again',
    },
    errors: {
      inspectFailed: 'Could not inspect this link.',
      invalidUrl: 'Please paste a valid http:// or https:// link.',
      enqueueFailed: 'Could not add video to the queue.',
      clipboardEmpty: 'No video link found in clipboard.',
      startFailed: 'Could not start download.',
      fileMissing: 'File not found on disk — it may have been moved or deleted.',
      updateYtDlpFailed: 'Failed to update yt-dlp.',
    },
    footer: {
      openFolderTip: (dir) => `Open folder: ${dir}`,
      active: (count) => `Active: ${count}`,
      saved: (count) => `Saved: ${count}`,
      ready: 'Ready',
    },
    settings: {
      title: 'Settings',
      close: 'Close settings',
      languageGroup: 'Language',
      languageHint: 'Auto follows your Windows display language (English / Ukrainian)',
      languageAuto: 'Auto',
      languageEn: 'English',
      languageUk: 'Українська',
      storageGroup: 'Storage',
      changeFolder: 'Change',
      groupByPlatform: 'Organize by platform folder',
      groupByPlatformHint: 'Example: Downloads\\TikTok, Downloads\\Instagram',
      qualityGroup: 'Default max quality',
      qualityHint: 'For lower-resolution clips Spool automatically selects the best available',
      presetSub: {
        '2k': 'Up to 1440p, fast MP4',
        '1080p': 'H.264, plays everywhere',
        '720p': 'Smaller file size',
        mp3: '320 kbps with cover art',
      },
      workflowGroup: 'Automation & Queue',
      autoDownload: 'Auto-download on paste',
      autoDownloadHint: 'Starts downloading immediately on Ctrl+V or Paste without preview',
      clipboardWatch: 'Detect links from clipboard on focus',
      clipboardWatchHint: 'Known platforms only; opens preview without auto-starting',
      concurrency: 'Concurrent downloads',
      authGroup: 'Authentication (Instagram & private clips)',
      igTitle: 'Built-in Instagram sign-in',
      igConnectedHint: 'Connected · cookies strictly scoped to Instagram only',
      igDisconnectedHint: 'Only needed when Instagram requires logging in',
      igDisconnect: 'Sign out',
      igConnect: 'Connect',
      igWaiting: 'Waiting…',
      igActiveNote: 'Instagram session is active and isolated from other platforms.',
      extraCookiesLabel: 'Additional cookies for other sites',
      cookieNone: 'None (recommended)',
      cookieFirefox: 'From Firefox browser',
      cookieFile: 'Custom cookies.txt file',
      noFileSelected: 'No file selected',
      chooseFile: 'Choose',
      engineGroup: 'Download Engine',
      ready: 'Ready',
      missing: 'Missing',
      checkingEngineUpdate: 'Checking & updating…',
      checkEngineUpdate: 'Check yt-dlp updates',
      appUpdateGroup: 'Spool Updates',
      appUpdateHint: 'Spool checks GitHub Releases automatically and offers one-click restart updates.',
      restartToUpdate: (v) => `Restart & Update (v${v})`,
      checkingAppUpdate: 'Checking for updates…',
      downloadingAppUpdate: (v, pct) => `Downloading v${v} (${pct}%)…`,
      checkAppUpdate: 'Check for app updates',
      upToDate: (v) => `You are on the latest version of Spool (v${v}).`,
    },
  },
  uk: {
    titleBar: {
      autoDownload: 'Автоскачування',
      autoDownloadTip: "Одразу завантажувати після вставки посилання без прев'ю",
      updating: 'Оновлення',
      downloadingUpdateTip: (v) => `Завантаження Spool v${v}`,
      updateBtn: (v) => (v ? `Оновити v${v}` : 'Оновити'),
      updateBtnTip: (v) => `Перезапустити Spool, щоб встановити версію v${v}`,
      settings: 'Налаштування',
      settingsCheckingTip: 'Налаштування · Перевірка рушія…',
      settingsInstallingTip: 'Налаштування · Встановлення рушія…',
      settingsUpdatingTip: 'Налаштування · Оновлення yt-dlp…',
      settingsReadyTip: (v) => `Налаштування · Рушій готовий (yt-dlp ${v})`.trim(),
      settingsNeedSetupTip: 'Налаштування · Потрібно підготувати рушій',
      minimize: 'Згорнути',
      maximize: 'Розгорнути',
      restore: 'Відновити вікно',
      close: 'Закрити',
    },
    dock: {
      placeholder: 'Вставте посилання з TikTok, Instagram, Pinterest, YouTube…',
      ariaLabel: 'Посилання на відео',
      clear: 'Очистити поле',
      paste: 'Вставити',
      searching: 'Пошук…',
      download: 'Завантажити',
      inspect: 'Перевірити',
    },
    preview: {
      inspecting: 'Отримуємо інформацію про відео та доступні якості…',
      technicalDetails: 'Технічні деталі',
      settings: 'Налаштування',
      dismiss: 'Закрити повідомлення',
      ariaPreview: 'Попередній перегляд відео',
      upTo: (h) => `До ${h}p`,
      ariaQualities: 'Доступні якості',
      download: 'Завантажити',
    },
    queue: {
      ariaEmpty: 'Порожній список завантажень',
      emptyHeading: 'Вставте посилання або натисніть Ctrl+V будь-де у вікні',
      emptySub:
        'Spool автоматично визначить платформу, прибере водяний знак TikTok і підтягне найкращу доступну якість відео.',
      moreSites: '+ 1000 сайтів',
      ariaQueue: 'Черга завантажень',
      heading: (count) => `Завантаження (${count})`,
      clearCompleted: 'Очистити завершені',
      progressLabel: (title) => `Прогрес завантаження ${title}`,
      queued: 'У черзі…',
      remaining: (eta) => `Залишилось ${eta}`,
      convertingMp3: 'Конвертація в MP3…',
      mergingMp4: 'Збирання MP4 через ffmpeg…',
      done: 'Готово',
      cancelled: 'Скасовано',
      downloadFailed: 'Помилка завантаження',
      technicalDetails: 'Технічні деталі',
      cancel: 'Скасувати',
      open: 'Відкрити',
      openFileTip: 'Відкрити файл',
      showInFolder: 'Показати в папці',
      removeFromList: 'Прибрати зі списку',
      settings: 'Налаштування',
      retry: 'Повторити',
      remove: 'Прибрати',
    },
    engineBanner: {
      errorTitle: 'Не вдалося підготувати рушій завантаження',
      updatingTitle: 'Оновлення рушія yt-dlp',
      setupTitle: 'Первинне налаштування рушія (одноразово)',
      defaultSub: 'Завантаження yt-dlp, ffmpeg та Deno…',
      retry: 'Спробувати ще раз',
    },
    errors: {
      inspectFailed: 'Не вдалося перевірити посилання.',
      invalidUrl: 'Вставте коректне посилання з http:// або https://.',
      enqueueFailed: 'Не вдалося додати відео у чергу.',
      clipboardEmpty: 'У буфері обміну немає посилання на відео.',
      startFailed: 'Не вдалося запустити завантаження.',
      fileMissing: 'Файл не знайдено на диску — можливо, його перемістили або видалили.',
      updateYtDlpFailed: 'Не вдалося оновити yt-dlp.',
    },
    footer: {
      openFolderTip: (dir) => `Відкрити папку: ${dir}`,
      active: (count) => `Активних: ${count}`,
      saved: (count) => `Збережено: ${count}`,
      ready: 'Готово до роботи',
    },
    settings: {
      title: 'Налаштування',
      close: 'Закрити налаштування',
      languageGroup: 'Мова інтерфейсу',
      languageHint: '«Авто» підлаштовується під мову Windows (English / Українська)',
      languageAuto: 'Авто',
      languageEn: 'English',
      languageUk: 'Українська',
      storageGroup: 'Збереження файлів',
      changeFolder: 'Змінити',
      groupByPlatform: 'Сортувати по папках платформ',
      groupByPlatformHint: 'Наприклад: Downloads\\TikTok, Downloads\\Instagram',
      qualityGroup: 'Макс. якість за замовчуванням',
      qualityHint: 'Для відео нижчої роздільності Spool автоматично обирає найкращу доступну',
      presetSub: {
        '2k': 'До 1440p, швидкий MP4',
        '1080p': 'H.264, усюди відкриється',
        '720p': 'Менший розмір файлу',
        mp3: '320 kbps з обкладинкою',
      },
      workflowGroup: 'Автоматизація та черга',
      autoDownload: 'Автоскачування після вставки',
      autoDownloadHint: 'Одразу додає відео в чергу при вставці (Ctrl+V або «Вставити»)',
      clipboardWatch: 'Підхоплювати посилання з буфера при фокусі',
      clipboardWatchHint: "Лише 6 відомих платформ, відкриває прев'ю без тихого старту",
      concurrency: 'Одночасних завантажень',
      authGroup: 'Авторизація (Instagram і приватні відео)',
      igTitle: 'Вбудований вхід Instagram',
      igConnectedHint: 'Підключено · куки застосовуються лише для Instagram',
      igDisconnectedHint: 'Потрібно, лише якщо Instagram просить увійти в акаунт',
      igDisconnect: 'Вийти',
      igConnect: 'Підключити',
      igWaiting: 'Очікування…',
      igActiveNote: 'Сесія Instagram активна й ізольована від інших платформ.',
      extraCookiesLabel: 'Додаткові куки для інших сайтів',
      cookieNone: 'Не використовувати (рекомендовано)',
      cookieFirefox: 'Із браузера Firefox',
      cookieFile: 'Власний файл cookies.txt',
      noFileSelected: 'Файл не обрано',
      chooseFile: 'Обрати',
      engineGroup: 'Рушій завантаження',
      ready: 'Готовий',
      missing: 'Немає',
      checkingEngineUpdate: 'Перевірка та оновлення…',
      checkEngineUpdate: 'Перевірити оновлення yt-dlp',
      appUpdateGroup: 'Оновлення Spool',
      appUpdateHint: 'Spool автоматично перевіряє нові релізи на GitHub і пропонує перезапуск угорі вікна.',
      restartToUpdate: (v) => `Оновити й перезапустити (v${v})`,
      checkingAppUpdate: 'Перевірка оновлень…',
      downloadingAppUpdate: (v, pct) => `Завантаження v${v} (${pct}%)…`,
      checkAppUpdate: 'Перевірити оновлення програми',
      upToDate: (v) => `Встановлено найсвіжішу версію Spool (v${v}).`,
    },
  },
};
