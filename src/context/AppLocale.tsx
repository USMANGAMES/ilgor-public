import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type AppLang = 'uz' | 'ru' | 'en'

type Dictionary = {
  nav: {
    home: string
    profile: string
    sites: string
    apply: string
    agent: string
    dashboard: string
    settings: string
    logout: string
  }
  shell: {
    profileLabel: string
    profileHint: string
    langLabel: string
    appTitle: string
    appSubtitle: string
  }
  sites: {
    pageTitle: string
    pageDesc: string
    refresh: string
    profileIncompleteTitle: string
    profileGo: string
    profileHintEnd: string
    hhTitle: string
    hhIntro: string
    hhSignup: string
    loginBrowser: string
    loginOpening: string
    searchJobs: string
    searching: string
    applySelected: string
    applying: string
    searchQueryLabel: string
    resumeSectionTitle: string
    resumeSectionBody: string
    resumeReminder: string
    openEditor: string
    editorOpening: string
    autofill: string
    autofillBusy: string
    morningReview: string
    morningBusy: string
    telegramCheckbox: string
    jobbotProfileLink: string
    hhEditorListTitle: string
    jobbotSyncTitle: string
    suggestedTitleLabel: string
    statusDisconnected: string
    statusPending: string
    statusConnected: string
    statusError: string
    autofillNeedProfile: string
    autofillNeedHh: string
    agentLockTitle: string
    agentLockResume: string
    agentLockApply: string
    agentLockFooter: string
    applyProgressLine: string
    jobsFoundTitle: string
    selectedCount: string
    selectAll: string
    clearSelection: string
    appliedOk: string
    applyErrorGeneric: string
    otherPlatformsTitle: string
    goToSite: string
  }
  login: {
    title: string
    subtitle: string
    telegramTitle: string
    telegramBody: string
    loginTitle: string
    loginBody: string
    cta: string
    openTelegram: string
  }
  home: {
    title: string
    description: string
    openSites: string
    openAgent: string
    openProfile: string
  }
  admin: {
    title: string
    description: string
  }
  profile: {
    pageTitle: string
    pageDesc: string
    loading: string
    aiTitle: string
    aiBody: string
    aiTextLabel: string
    aiTextHint: string
    aiTextPlaceholder: string
    aiButton: string
    aiBusy: string
    aiErrEmpty: string
    aiErrGeneric: string
    saved: string
    saveError: string
    aiMerged: string
    sectionPersonal: string
    fullName: string
    fullNamePh: string
    phone: string
    phonePh: string
    headline: string
    headlinePh: string
    location: string
    locationPh: string
    summary: string
    summaryPh: string
    sectionSkills: string
    skills: string
    skillsHint: string
    skillsPh: string
    sectionExperience: string
    remove: string
    company: string
    role: string
    periodStart: string
    periodEnd: string
    periodStartPh: string
    periodEndPh: string
    expSummary: string
    addExperience: string
    sectionEducation: string
    school: string
    degree: string
    degreePh: string
    field: string
    addEducation: string
    sectionLinks: string
    linkedin: string
    github: string
    linkPh: string
    save: string
  }
}

const DICT: Record<AppLang, Dictionary> = {
  uz: {
    nav: {
      home: 'Bosh sahifa',
      profile: 'Profil',
      sites: 'Saytlar',
      apply: 'Topshirish',
      agent: 'AI Agent',
      dashboard: 'Statistika',
      settings: 'Sozlamalar',
      logout: 'Chiqish',
    },
    shell: {
      profileLabel: 'Profil',
      profileHint: 'Desktop agent, hh.ru oqimi va topshirish shu profil bilan ishlaydi.',
      langLabel: 'Til',
      appTitle: 'Job Hunter Global',
      appSubtitle: 'Desktop ish boshqaruvi',
    },
    sites: {
      pageTitle: 'Saytlar',
      pageDesc:
        'hh.ru sessiyasini ulang, profilga qarab vakansiyalarni qidiring, keyin tanlangan joylargagina agentni ishga tushiring. Nazorat sizda.',
      refresh: 'Yangilash',
      profileIncompleteTitle: 'Profil to‘liq emas:',
      profileGo: 'Profilga o‘tish',
      profileHintEnd:
        'va to‘ldiring. Agent sifati to‘g‘ridan-to‘g‘ri profilga bog‘liq.',
      hhTitle: 'HeadHunter (hh.ru)',
      hhIntro:
        '1) Brauzerda kirish. 2) hh.ru dagi rezyumeni yangilash. 3) Vakansiyalarni qidirish va faqat tanlanganlariga agentni ishga tushirish. Har bir topshirish orasida 30–50 soniya kutish qo‘llanadi.',
      hhSignup: 'Saytda ro‘yxatdan o‘tish',
      loginBrowser: 'hh.ru ga kirish (brauzer)',
      loginOpening: 'Brauzer ochilmoqda...',
      searchJobs: 'Vakansiya qidirish',
      searching: 'Qidirilmoqda...',
      applySelected: 'Tanlanganlarga topshirish',
      applying: 'AI agent topshiryapti...',
      searchQueryLabel: 'Qidiruv so‘rovi:',
      resumeSectionTitle: 'HeadHunter rezyume (hh.ru) — topshirishdan oldin',
      resumeSectionBody:
        'Job Hunter Global profili qidiruv va AI matnlar uchun ishlaydi, lekin ish beruvchi ko‘radigan asosiy hujjat hh.ru dagi rezyume bo‘ladi. Eski rezyume bilan topshirish samarasiz.',
      resumeReminder: 'Eslatma: 24 soatdan ortiq AI rezyume tekshiruvi yangilanmagan.',
      openEditor: 'Brauzerda hh.ru rezyume',
      editorOpening: 'Ochilyapti...',
      autofill: 'AI: rezyumeni avtomatik to‘ldirish',
      autofillBusy: 'AI rezyumeni yozmoqda...',
      morningReview: 'AI: HH + Job Hunter Global rejasi',
      morningBusy: 'AI tahlil...',
      telegramCheckbox: 'Telegramga yuborish',
      jobbotProfileLink: 'Job Hunter Global profiliga o‘tish',
      hhEditorListTitle: 'hh.ru muharririda qilish (ro‘yxat, rus):',
      jobbotSyncTitle: 'Job Hunter Global profilida moslashtirish:',
      suggestedTitleLabel: 'HH rezyume nomi taklifi:',
      statusDisconnected: 'Ulanmagan',
      statusPending: 'Jarayonda',
      statusConnected: 'Tasdiqlandi',
      statusError: 'Xato',
      autofillNeedProfile: 'Profil to‘liq emas — avval profilni to‘ldiring.',
      autofillNeedHh: 'Avval «hh.ru ga kirish» bilan sessiyani ulang.',
      agentLockTitle: 'AI operatsiya',
      agentLockResume:
        'Rezyume maydonlari brauzerda avtomatik to‘ldirilmoqda. Pastdagi oynada boshqa tugmalarni bosmang — jarayon tugaguncha kuting.',
      agentLockApply:
        'Tanlangan vakansiyalarga avtomatik topshirish ketmoqda. Brauzer va dastur bilan aralashmang — agent xavfsiz yakunlaydi.',
      agentLockFooter:
        'hh.ru varag‘ida pastki ogohlantirish paneli ham ko‘rinadi. Playwright bosishlari ishlayveradi.',
      applyProgressLine:
        'AI agent avval hh.ru rezyumeni yangilaydi, keyin tanlangan vakansiyalarga topshiradi.',
      jobsFoundTitle: 'Topilgan vakansiyalar',
      selectedCount: 'Tanlangan:',
      selectAll: 'Hammasini tanlash',
      clearSelection: 'Tozalash',
      appliedOk: 'Topshirildi',
      applyErrorGeneric: 'Topshirishda xato',
      otherPlatformsTitle: 'Boshqa platformalar',
      goToSite: 'Saytga o‘tish',
    },
    login: {
      title: 'Tizimga kirish',
      subtitle: "Login bo'lmasa, avval Telegram bot orqali akkaunt oling. Login bo'lsa, shu oynadan davom eting.",
      telegramTitle: 'Telegram bot orqali kirish',
      telegramBody: "Yangi foydalanuvchi uchun login va parol bot ichida yaratiladi.",
      loginTitle: 'Login bilan kirish',
      loginBody: "Bot bergan login va parolni kiriting.",
      cta: 'Telegram botni ochish',
      openTelegram: 'Telegram botga o‘tish',
    },
    home: {
      title: 'Job Hunter Global boshqaruv markazi',
      description: "Profilni to'ldiring, hh.ru sessiyasini ulang va agentni ishga tushiring.",
      openSites: 'hh.ru bilan ishlash',
      openAgent: 'AI Agent',
      openProfile: 'Profil',
    },
    admin: {
      title: 'Admin panel',
      description: 'Bu bo‘lim faqat maxsus havola orqali ochiladi.',
    },
    profile: {
      pageTitle: 'Profil',
      pageDesc:
        'Maydonlarni oddiy til bilan to‘ldiring. Rezyume yoki bio ni AI ga berib, bir zumda to‘ldirib olishingiz mumkin — keyin tekshirib saqlang.',
      loading: 'Yuklanmoqda…',
      aiTitle: 'AI yordamida to‘ldirish',
      aiBody:
        'Rezyume, LinkedIn matni yoki o‘zingiz haqingizda qisqa yozuvni joylashtiring — tizim maydonlarni siz uchun to‘ldiradi. Keyin tekshirib, «Saqlash» bosing.',
      aiTextLabel: 'Matn',
      aiTextHint: 'Hujjat yoki bio — texnik JSON kerak emas.',
      aiTextPlaceholder:
        'Masalan: 3 yil React, TypeScript. Avvalo startupda frontend, hozir bankda...',
      aiButton: 'Formani AI bilan to‘ldirish',
      aiBusy: 'Tahlil…',
      aiErrEmpty: 'Avval matn kiriting',
      aiErrGeneric: 'AI yoki server bilan aloqa xatosi',
      saved: 'Saqlandi',
      saveError: 'Xato',
      aiMerged: 'AI maydonlarni to‘ldirdi — tekshirib «Saqlash» bosing',
      sectionPersonal: 'Shaxsiy ma’lumotlar',
      fullName: 'To‘liq ism',
      fullNamePh: 'Ism Familiya',
      phone: 'Telefon',
      phonePh: '+998 …',
      headline: 'Lavozim / yo‘nalish',
      headlinePh: 'Masalan: Senior Frontend Developer',
      location: 'Shahar yoki hudud',
      locationPh: 'Toshkent, Remote…',
      summary: 'Qisqacha o‘zingiz haqingizda',
      summaryPh: 'Kim bo‘lib ishlaysiz, nimalar qilasiz — 3–5 jumla.',
      sectionSkills: 'Ko‘nikmalar',
      skills: 'Texnik va boshqa ko‘nikmalar',
      skillsHint: 'Vergul yoki nuqta-vergul bilan ajrating.',
      skillsPh: 'React, TypeScript, Figma, jamoada ishlash…',
      sectionExperience: 'Ish tajribasi',
      remove: 'O‘chirish',
      company: 'Kompaniya',
      role: 'Lavozim',
      periodStart: 'Boshlanish',
      periodEnd: 'Tugash',
      periodStartPh: '2022-01',
      periodEndPh: 'hozir',
      expSummary: 'Vazifalar va natijalar',
      addExperience: 'Tajriba qo‘shish',
      sectionEducation: 'Ta’lim',
      school: 'Muassasa',
      degree: 'Daraja',
      degreePh: 'Bakalavr',
      field: 'Yo‘nalish',
      addEducation: 'Ta’lim qo‘shish',
      sectionLinks: 'Havolalar',
      linkedin: 'LinkedIn',
      github: 'GitHub',
      linkPh: 'https://…',
      save: 'Saqlash',
    },
  },
  ru: {
    nav: {
      home: 'Главная',
      profile: 'Профиль',
      sites: 'Сайты',
      apply: 'Отклики',
      agent: 'AI агент',
      dashboard: 'Статистика',
      settings: 'Настройки',
      logout: 'Выйти',
    },
    shell: {
      profileLabel: 'Профиль',
      profileHint: 'Desktop агент, поток hh.ru и отклики работают через этот профиль.',
      langLabel: 'Язык',
      appTitle: 'Job Hunter Global',
      appSubtitle: 'Управление desktop-процессом',
    },
    sites: {
      pageTitle: 'Сайты',
      pageDesc:
        'Подключите сессию hh.ru, ищите вакансии по профилю и запускайте агента только для выбранных откликов. Контроль у вас.',
      refresh: 'Обновить',
      profileIncompleteTitle: 'Профиль неполный:',
      profileGo: 'Перейти в профиль',
      profileHintEnd: 'и заполните. Качество агента зависит от профиля.',
      hhTitle: 'HeadHunter (hh.ru)',
      hhIntro:
        '1) Вход в браузере. 2) Обновление резюме на hh.ru. 3) Поиск вакансий и запуск агента только для выбранных. Между откликами пауза 30–50 секунд.',
      hhSignup: 'Регистрация на сайте',
      loginBrowser: 'Войти на hh.ru (браузер)',
      loginOpening: 'Открывается браузер...',
      searchJobs: 'Поиск вакансий',
      searching: 'Ищем...',
      applySelected: 'Откликнуться на выбранные',
      applying: 'AI агент отправляет отклики...',
      searchQueryLabel: 'Запрос поиска:',
      resumeSectionTitle: 'Резюме hh.ru — перед откликами',
      resumeSectionBody:
        'Профиль Job Hunter Global нужен для поиска и AI-текстов, но работодатель видит резюме на hh.ru. Старый отклик с устаревшим резюме малоэффективен.',
      resumeReminder: 'Напоминание: проверка резюме AI не обновлялась более 24 часов.',
      openEditor: 'Резюме hh.ru в браузере',
      editorOpening: 'Открываем...',
      autofill: 'AI: автозаполнение резюме',
      autofillBusy: 'AI заполняет резюме...',
      morningReview: 'AI: план HH + Job Hunter Global',
      morningBusy: 'AI анализ...',
      telegramCheckbox: 'Отправить в Telegram',
      jobbotProfileLink: 'Профиль Job Hunter Global',
      hhEditorListTitle: 'В редакторе hh.ru (список, рус):',
      jobbotSyncTitle: 'Синхронизация с профилем Job Hunter Global:',
      suggestedTitleLabel: 'Предложение названия резюме HH:',
      statusDisconnected: 'Не подключено',
      statusPending: 'В процессе',
      statusConnected: 'Подтверждено',
      statusError: 'Ошибка',
      autofillNeedProfile: 'Сначала заполните профиль.',
      autofillNeedHh: 'Сначала подключите сессию через «Войти на hh.ru».',
      agentLockTitle: 'Режим AI',
      agentLockResume:
        'Поля резюме заполняются в браузере автоматически. Не нажимайте другие кнопки в приложении — дождитесь завершения.',
      agentLockApply:
        'Идёт автоматическая отправка откликов. Не мешайте браузеру и приложению — агент завершит безопасно.',
      agentLockFooter:
        'На вкладке hh.ru также показана нижняя панель-предупреждение.',
      applyProgressLine:
        'Сначала AI обновит резюме на hh.ru, затем отправит отклики по выбранным вакансиям.',
      jobsFoundTitle: 'Найденные вакансии',
      selectedCount: 'Выбрано:',
      selectAll: 'Выбрать все',
      clearSelection: 'Сбросить',
      appliedOk: 'Отправлено',
      applyErrorGeneric: 'Ошибка отклика',
      otherPlatformsTitle: 'Другие платформы',
      goToSite: 'На сайт',
    },
    login: {
      title: 'Вход в систему',
      subtitle: 'Если логина нет, сначала получите его через Telegram-бота. Если логин уже есть, войдите здесь.',
      telegramTitle: 'Вход через Telegram-бота',
      telegramBody: 'Для нового пользователя логин и пароль создаются внутри бота.',
      loginTitle: 'Вход по логину',
      loginBody: 'Введите логин и пароль, которые вы получили в боте.',
      cta: 'Открыть Telegram-бота',
      openTelegram: 'Перейти в Telegram',
    },
    home: {
      title: 'Центр управления Job Hunter Global',
      description: 'Заполните профиль, подключите сессию hh.ru и запускайте агента.',
      openSites: 'Работа с hh.ru',
      openAgent: 'AI агент',
      openProfile: 'Профиль',
    },
    admin: {
      title: 'Админ-панель',
      description: 'Этот раздел открывается только по специальной ссылке.',
    },
    profile: {
      pageTitle: 'Профиль',
      pageDesc:
        'Заполните поля обычным текстом. Можно вставить резюме или био — AI заполнит форму, затем проверьте и сохраните.',
      loading: 'Загрузка…',
      aiTitle: 'Заполнение с помощью AI',
      aiBody:
        'Вставьте текст резюме, LinkedIn или краткое описание — система заполнит поля. Затем проверьте и нажмите «Сохранить».',
      aiTextLabel: 'Текст',
      aiTextHint: 'Документ или био — JSON не нужен.',
      aiTextPlaceholder:
        'Например: 3 года React, TypeScript. Сначала фронтенд в стартапе, сейчас в банке…',
      aiButton: 'Заполнить форму с AI',
      aiBusy: 'Анализ…',
      aiErrEmpty: 'Сначала введите текст',
      aiErrGeneric: 'Ошибка связи с AI или сервером',
      saved: 'Сохранено',
      saveError: 'Ошибка',
      aiMerged: 'AI заполнил поля — проверьте и нажмите «Сохранить»',
      sectionPersonal: 'Личные данные',
      fullName: 'Полное имя',
      fullNamePh: 'Имя Фамилия',
      phone: 'Телефон',
      phonePh: '+7 …',
      headline: 'Должность / направление',
      headlinePh: 'Например: Senior Frontend Developer',
      location: 'Город или регион',
      locationPh: 'Москва, удалённо…',
      summary: 'Кратко о себе',
      summaryPh: 'Кем работаете и чем занимаетесь — 3–5 предложений.',
      sectionSkills: 'Навыки',
      skills: 'Технические и прочие навыки',
      skillsHint: 'Разделяйте запятой или точкой с запятой.',
      skillsPh: 'React, TypeScript, Figma, работа в команде…',
      sectionExperience: 'Опыт работы',
      remove: 'Удалить',
      company: 'Компания',
      role: 'Должность',
      periodStart: 'Начало',
      periodEnd: 'Окончание',
      periodStartPh: '2022-01',
      periodEndPh: 'настоящее время',
      expSummary: 'Обязанности и результаты',
      addExperience: 'Добавить опыт',
      sectionEducation: 'Образование',
      school: 'Учебное заведение',
      degree: 'Степень',
      degreePh: 'Бакалавр',
      field: 'Специальность / направление',
      addEducation: 'Добавить образование',
      sectionLinks: 'Ссылки',
      linkedin: 'LinkedIn',
      github: 'GitHub',
      linkPh: 'https://…',
      save: 'Сохранить',
    },
  },
  en: {
    nav: {
      home: 'Home',
      profile: 'Profile',
      sites: 'Sites',
      apply: 'Apply',
      agent: 'AI Agent',
      dashboard: 'Dashboard',
      settings: 'Settings',
      logout: 'Log out',
    },
    shell: {
      profileLabel: 'Profile',
      profileHint: 'The desktop agent, hh.ru workflow, and applications use this profile.',
      langLabel: 'Language',
      appTitle: 'Job Hunter Global',
      appSubtitle: 'Desktop workflow control',
    },
    sites: {
      pageTitle: 'Sites',
      pageDesc:
        'Connect your hh.ru session, search jobs from your profile, then run the agent only for selected applications. You stay in control.',
      refresh: 'Refresh',
      profileIncompleteTitle: 'Profile incomplete:',
      profileGo: 'Open profile',
      profileHintEnd: 'and complete it. Agent quality depends on your profile.',
      hhTitle: 'HeadHunter (hh.ru)',
      hhIntro:
        '1) Sign in via browser. 2) Refresh your hh.ru resume. 3) Search jobs and run the agent only for selected roles. ~30–50s delay between applications.',
      hhSignup: 'Sign up on hh.ru',
      loginBrowser: 'Sign in to hh.ru (browser)',
      loginOpening: 'Opening browser...',
      searchJobs: 'Search jobs',
      searching: 'Searching...',
      applySelected: 'Apply to selected',
      applying: 'AI agent is submitting...',
      searchQueryLabel: 'Search query:',
      resumeSectionTitle: 'hh.ru resume — before applying',
      resumeSectionBody:
        'Your Job Hunter Global profile powers search and AI copy, but employers see your hh.ru resume. Applying with an outdated resume is weak.',
      resumeReminder: 'Reminder: AI resume review not updated for over 24 hours.',
      openEditor: 'hh.ru resume in browser',
      editorOpening: 'Opening...',
      autofill: 'AI: autofill resume',
      autofillBusy: 'AI is filling the resume...',
      morningReview: 'AI: HH + Job Hunter Global plan',
      morningBusy: 'AI analysis...',
      telegramCheckbox: 'Send to Telegram',
      jobbotProfileLink: 'Job Hunter Global profile',
      hhEditorListTitle: 'In the hh.ru editor (list, Russian):',
      jobbotSyncTitle: 'Align Job Hunter Global profile:',
      suggestedTitleLabel: 'Suggested HH resume title:',
      statusDisconnected: 'Disconnected',
      statusPending: 'In progress',
      statusConnected: 'Connected',
      statusError: 'Error',
      autofillNeedProfile: 'Complete your profile first.',
      autofillNeedHh: 'Connect hh.ru with “Sign in to hh.ru” first.',
      agentLockTitle: 'AI operation',
      agentLockResume:
        'Resume fields are being filled in the browser automatically. Do not press other controls here until it finishes.',
      agentLockApply:
        'Automatic applications are in progress. Do not interfere with the browser or the app until the agent finishes.',
      agentLockFooter:
        'A warning bar also appears at the bottom of the hh.ru tab.',
      applyProgressLine:
        'The AI agent updates your hh.ru resume first, then applies to the selected jobs.',
      jobsFoundTitle: 'Jobs found',
      selectedCount: 'Selected:',
      selectAll: 'Select all',
      clearSelection: 'Clear',
      appliedOk: 'Submitted',
      applyErrorGeneric: 'Apply error',
      otherPlatformsTitle: 'Other platforms',
      goToSite: 'Open site',
    },
    login: {
      title: 'Sign in',
      subtitle: 'If you do not have a login yet, get one from the Telegram bot first. If you already have one, continue here.',
      telegramTitle: 'Get access from Telegram',
      telegramBody: 'New users receive their desktop login and password inside the bot.',
      loginTitle: 'Sign in with login',
      loginBody: 'Enter the login and password created by the bot.',
      cta: 'Open Telegram bot',
      openTelegram: 'Go to Telegram',
    },
    home: {
      title: 'Job Hunter Global control center',
      description: 'Fill in your profile, connect hh.ru, and run the agent.',
      openSites: 'Open hh.ru flow',
      openAgent: 'AI Agent',
      openProfile: 'Profile',
    },
    admin: {
      title: 'Admin panel',
      description: 'This section is only available through a private link.',
    },
    profile: {
      pageTitle: 'Profile',
      pageDesc:
        'Fill in the fields in plain language. Paste a resume or bio and let AI fill the form — then review and save.',
      loading: 'Loading…',
      aiTitle: 'Fill with AI',
      aiBody:
        'Paste resume text, a LinkedIn summary, or a short bio — we will map it into the fields. Then review and click Save.',
      aiTextLabel: 'Text',
      aiTextHint: 'Document or bio — no JSON required.',
      aiTextPlaceholder:
        'e.g. 3 years React, TypeScript. Frontend at a startup, now at a bank…',
      aiButton: 'Fill form with AI',
      aiBusy: 'Analyzing…',
      aiErrEmpty: 'Enter some text first',
      aiErrGeneric: 'Could not reach AI or the server',
      saved: 'Saved',
      saveError: 'Error',
      aiMerged: 'AI filled the fields — review and click Save',
      sectionPersonal: 'Personal details',
      fullName: 'Full name',
      fullNamePh: 'First Last',
      phone: 'Phone',
      phonePh: '+1 …',
      headline: 'Title / focus',
      headlinePh: 'e.g. Senior Frontend Developer',
      location: 'City or region',
      locationPh: 'London, Remote…',
      summary: 'Short about you',
      summaryPh: 'What you do — 3 to 5 sentences.',
      sectionSkills: 'Skills',
      skills: 'Technical and other skills',
      skillsHint: 'Separate with commas or semicolons.',
      skillsPh: 'React, TypeScript, Figma, teamwork…',
      sectionExperience: 'Work experience',
      remove: 'Remove',
      company: 'Company',
      role: 'Role',
      periodStart: 'Start',
      periodEnd: 'End',
      periodStartPh: '2022-01',
      periodEndPh: 'present',
      expSummary: 'Responsibilities & results',
      addExperience: 'Add experience',
      sectionEducation: 'Education',
      school: 'Institution',
      degree: 'Degree',
      degreePh: "Bachelor's",
      field: 'Field of study',
      addEducation: 'Add education',
      sectionLinks: 'Links',
      linkedin: 'LinkedIn',
      github: 'GitHub',
      linkPh: 'https://…',
      save: 'Save',
    },
  },
}

type AppLocaleValue = {
  lang: AppLang
  setLang: (lang: AppLang) => void
  t: Dictionary
}

const STORAGE_KEY = 'jobhunter_lang'

const AppLocaleContext = createContext<AppLocaleValue | null>(null)

export function AppLocaleProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<AppLang>('uz')

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === 'uz' || raw === 'ru' || raw === 'en') {
      setLang(raw)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<AppLocaleValue>(
    () => ({
      lang,
      setLang,
      t: DICT[lang],
    }),
    [lang],
  )

  return <AppLocaleContext.Provider value={value}>{children}</AppLocaleContext.Provider>
}

export function useAppLocale(): AppLocaleValue {
  const value = useContext(AppLocaleContext)
  if (!value) {
    throw new Error('useAppLocale must be used inside AppLocaleProvider')
  }
  return value
}
