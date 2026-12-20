/* ==========================================================================
   МОДУЛИ ПОРТАЛА (Vanilla JS, без сборщиков)
   Содержит:
     1. Предзагруженное расписание пар (19 слотов с фото) + CRUD в localStorage
     2. Справочник преподавателей (собирается из расписания + заметки/био)
     3. Калькулятор оценки: ((РК1 + РК2) / 2) * 0.6 + Экзамен * 0.4
        + обратный расчёт нужного балла на экзамене + сохранение по предметам
     4. Обновление поповера уведомлений (колокольчик) ближайшими парами
     5. Рабочий экспорт и импорт всех данных в JSON
   ========================================================================== */

(function () {
  "use strict";

  const MOD_KEYS = {
    schedule: "portal_schedule_v1",
    teacherBios: "portal_teacher_bios_v1",
    calcEntries: "portal_calc_v1",
    calcDraft: "portal_calc_draft_v1",
  };

  const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat"];
  const DAY_LABELS = {
    mon: { short: "Пн", full: "Понедельник" },
    tue: { short: "Вт", full: "Вторник" },
    wed: { short: "Ср", full: "Среда" },
    thu: { short: "Чт", full: "Четверг" },
    fri: { short: "Пт", full: "Пятница" },
    sat: { short: "Сб", full: "Суббота" },
    sun: { short: "Вс", full: "Воскресенье" },
  };

  const WEEKDAY_MAP = {
    Mon: "mon",
    Tue: "tue",
    Wed: "wed",
    Thu: "thu",
    Fri: "fri",
    Sat: "sat",
    Sun: "sun",
  };

  /* ------------------------------------------------------------------------
     РАСПИСАНИЕ ПО УМОЛЧАНИЮ (19 слотов с фото)
     ------------------------------------------------------------------------ */
  const DEFAULT_SCHEDULE = [
    // Понедельник
    {
      id: "def-mon-1",
      day: "mon",
      start: "08:00",
      end: "08:50",
      room: "Г-1-215",
      freq: "каждая неделя",
      teacher: "Қуанышбекқызы Кербез",
      rank: "Преподаватель",
      subject: "Программирование микроконтроллеров на C++",
      type: "лабораторная",
      group: "вся группа",
    },
    {
      id: "def-mon-2",
      day: "mon",
      start: "08:55",
      end: "09:45",
      room: "Г-1-215",
      freq: "каждая неделя",
      teacher: "Қуанышбекқызы Кербез",
      rank: "Преподаватель",
      subject: "Программирование микроконтроллеров на C++",
      type: "лабораторная",
      group: "вся группа",
    },
    {
      id: "def-mon-3",
      day: "mon",
      start: "09:55",
      end: "10:45",
      room: "Г-1-415",
      freq: "каждая неделя",
      teacher: "Қуанышбекқызы Кербез",
      rank: "Преподаватель",
      subject: "Программирование микроконтроллеров на C++",
      type: "лекция",
      group: "вся группа",
    },
    {
      id: "def-mon-4",
      day: "mon",
      start: "10:50",
      end: "11:40",
      room: "Г-1-411",
      freq: "каждая неделя",
      teacher: "Порубов Дмитрий Александрович",
      rank: "Старший преподаватель",
      subject: "Электроника",
      type: "лекция",
      group: "вся группа",
    },
    {
      id: "def-mon-5",
      day: "mon",
      start: "12:00",
      end: "12:50",
      room: "Г-1-407",
      freq: "каждая неделя",
      teacher: "Дәуренов Әли Дәуренұлы",
      rank: "Преподаватель",
      subject: "Элементы и устройства автоматики",
      type: "лекция",
      group: "вся группа",
    },
    {
      id: "def-mon-6",
      day: "mon",
      start: "12:55",
      end: "13:45",
      room: "Г-1-410",
      freq: "каждая неделя",
      teacher: "Порубов Дмитрий Александрович",
      rank: "Старший преподаватель",
      subject: "Электроника",
      type: "лабораторная",
      group: "вся группа",
    },
    {
      id: "def-mon-7",
      day: "mon",
      start: "13:55",
      end: "14:45",
      room: "Г-1-410",
      freq: "каждая неделя",
      teacher: "Порубов Дмитрий Александрович",
      rank: "Старший преподаватель",
      subject: "Электроника",
      type: "лабораторная",
      group: "вся группа",
    },
    {
      id: "def-mon-8",
      day: "mon",
      start: "15:00",
      end: "15:50",
      room: "Г-2-110",
      freq: "каждая неделя",
      teacher: "Прохоренкова Надежда Валерьевна",
      rank: "Ассоциированный профессор",
      subject: "Теоретические основы электротехники",
      type: "лекция",
      group: "вся группа",
    },

    // Вторник
    {
      id: "def-tue-1",
      day: "tue",
      start: "18:45",
      end: "19:35",
      room: "К-Онлайн",
      freq: "каждая неделя",
      teacher: "Джаксылыков Амантай Фрунзевич",
      rank: "Старший преподаватель",
      subject: "Культурология",
      type: "лекция",
      group: "вся группа",
    },

    // Среда
    {
      id: "def-wed-1",
      day: "wed",
      start: "08:55",
      end: "09:45",
      room: "Г-1-315(312)",
      freq: "каждая неделя",
      teacher: "Ахмадиева Гульжиян Акановна",
      rank: "Преподаватель",
      subject: "Теоретические основы электротехники",
      type: "практика",
      group: "вся группа",
    },
    {
      id: "def-wed-2",
      day: "wed",
      start: "09:55",
      end: "10:45",
      room: "Г-1-315(312)",
      freq: "каждая неделя",
      teacher: "Ахмадиева Гульжиян Акановна",
      rank: "Преподаватель",
      subject: "Теоретические основы электротехники",
      type: "практика",
      group: "вся группа",
    },
    {
      id: "def-wed-3",
      day: "wed",
      start: "10:50",
      end: "11:40",
      room: "Г-2-405",
      freq: "каждая неделя",
      teacher: "Джаксылыков Амантай Фрунзевич",
      rank: "Старший преподаватель",
      subject: "Культурология",
      type: "практика",
      group: "вся группа",
    },

    // Четверг
    {
      id: "def-thu-1",
      day: "thu",
      start: "09:55",
      end: "10:45",
      room: "Г-Б-Спорт",
      freq: "каждая неделя",
      teacher: "",
      rank: "",
      subject: "Физическая культура",
      type: "ОФП",
      group: "4-я подгруппа",
    },
    {
      id: "def-thu-2",
      day: "thu",
      start: "10:50",
      end: "11:40",
      room: "Г-Б-Спорт",
      freq: "каждая неделя",
      teacher: "",
      rank: "",
      subject: "Физическая культура",
      type: "ОФП",
      group: "4-я подгруппа",
    },

    // Пятница
    {
      id: "def-fri-1",
      day: "fri",
      start: "10:50",
      end: "11:40",
      room: "К-к 10",
      freq: "каждая неделя",
      teacher: "Касымханов Салауат Женисович",
      rank: "Старший преподаватель",
      subject: "Инженерная и компьютерная графика",
      type: "лабораторная",
      group: "1-я подгруппа",
    },
    {
      id: "def-fri-2",
      day: "fri",
      start: "12:00",
      end: "12:50",
      room: "Г-1-215",
      freq: "каждая неделя",
      teacher: "Касымханов Салауат Женисович",
      rank: "Старший преподаватель",
      subject: "Инженерная и компьютерная графика",
      type: "лабораторная",
      group: "1-я подгруппа",
    },
    {
      id: "def-fri-3",
      day: "fri",
      start: "12:55",
      end: "13:45",
      room: "Г-1-215",
      freq: "каждая неделя",
      teacher: "Касымханов Салауат Женисович",
      rank: "Старший преподаватель",
      subject: "Инженерная и компьютерная графика",
      type: "лабораторная",
      group: "1-я подгруппа",
    },
    {
      id: "def-fri-4",
      day: "fri",
      start: "15:55",
      end: "16:45",
      room: "Г-1-410",
      freq: "каждая неделя",
      teacher: "Иванов Захар Юрьевич",
      rank: "Преподаватель",
      subject: "Элементы и устройства автоматики",
      type: "практика",
      group: "вся группа",
    },
    {
      id: "def-fri-5",
      day: "fri",
      start: "16:55",
      end: "17:45",
      room: "Г-1-410",
      freq: "каждая неделя",
      teacher: "Иванов Захар Юрьевич",
      rank: "Преподаватель",
      subject: "Элементы и устройства автоматики",
      type: "практика",
      group: "вся группа",
    },
  ];

  // Стандартная 100-балльная буквенная шкала РК
  const GRADE_SCALE = [
    { min: 95, letter: "A", gpa: 4.0, desc: "Отлично", tone: "ice" },
    { min: 90, letter: "A-", gpa: 3.67, desc: "Отлично", tone: "ice" },
    { min: 85, letter: "B+", gpa: 3.33, desc: "Хорошо", tone: "gold" },
    { min: 80, letter: "B", gpa: 3.0, desc: "Хорошо", tone: "gold" },
    { min: 75, letter: "B-", gpa: 2.67, desc: "Хорошо", tone: "gold" },
    { min: 70, letter: "C+", gpa: 2.33, desc: "Хорошо", tone: "gold" },
    { min: 65, letter: "C", gpa: 2.0, desc: "Удовлетворительно", tone: "gold" },
    { min: 60, letter: "C-", gpa: 1.67, desc: "Удовлетворительно", tone: "gold" },
    { min: 55, letter: "D+", gpa: 1.33, desc: "Удовлетворительно", tone: "gold" },
    { min: 50, letter: "D", gpa: 1.0, desc: "Удовлетворительно", tone: "gold" },
    { min: 25, letter: "FX", gpa: 0.5, desc: "Пересдача", tone: "fail" },
    { min: 0, letter: "F", gpa: 0.0, desc: "Неудовлетворительно", tone: "fail" },
  ];

  /* ------------------------------------------------------------------------
     УТИЛИТЫ ХРАНИЛИЩА, ВРЕМЕНИ И БЕЗОПАСНОГО HTML
     ------------------------------------------------------------------------ */
  function readLS(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeLS(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg) {
    if (window.PortalApp && typeof window.PortalApp.notify === "function") {
      window.PortalApp.notify(msg);
    }
  }

  function cloneList(arr) {
    return JSON.parse(JSON.stringify(arr));
  }

  function timeToMin(hhmm) {
    const parts = String(hhmm || "00:00").split(":");
    return Number(parts[0] || 0) * 60 + Number(parts[1] || 0);
  }

  function getActiveTimezone() {
    try {
      const s = window.PortalApp && window.PortalApp.getState();
      return (
        (s && s.weather && s.weather.timezone) ||
        (s && s.city && s.city.timezone) ||
        "Asia/Almaty"
      );
    } catch (_) {
      return "Asia/Almaty";
    }
  }

  function getNowInfo() {
    const tz = getActiveTimezone();
    const now = new Date();
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(now);

      const map = {};
      parts.forEach((p) => {
        if (p.type !== "literal") map[p.type] = p.value;
      });
      const hh = Number(map.hour) === 24 ? 0 : Number(map.hour);
      const mm = Number(map.minute);
      return {
        day: WEEKDAY_MAP[map.weekday] || "mon",
        minutes: hh * 60 + mm,
        tz,
      };
    } catch (_) {
      const fallbackDays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      return {
        day: fallbackDays[now.getDay()],
        minutes: now.getHours() * 60 + now.getMinutes(),
        tz,
      };
    }
  }

  function typeBadgeClass(type) {
    const t = String(type || "").toLowerCase();
    if (t.includes("лекц")) return "type-badge--lec";
    if (t.includes("лаб")) return "type-badge--lab";
    if (t.includes("офп") || t.includes("физ")) return "type-badge--pe";
    return "type-badge--prac";
  }

  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "◆";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function sortLessons(list) {
    return list.slice().sort((a, b) => {
      const di = DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day);
      if (di !== 0) return di;
      return timeToMin(a.start) - timeToMin(b.start);
    });
  }

  function getUniqueSubjects() {
    const set = new Set();
    modState.lessons.forEach((l) => {
      if (l.subject && l.subject.trim()) set.add(l.subject.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ru"));
  }

  function getGradeInfo(score) {
    const rounded = Math.round(score);
    for (let i = 0; i < GRADE_SCALE.length; i += 1) {
      if (rounded >= GRADE_SCALE[i].min) return GRADE_SCALE[i];
    }
    return GRADE_SCALE[GRADE_SCALE.length - 1];
  }

  function parseScore(raw) {
    const cleaned = String(raw == null ? "" : raw).trim().replace(",", ".");
    if (cleaned === "") return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function fmtNum(val) {
    return Number(val).toFixed(2).replace(".", ",");
  }

  /* ------------------------------------------------------------------------
     СОСТОЯНИЕ МОДУЛЕЙ
     ------------------------------------------------------------------------ */
  const savedSchedule = readLS(MOD_KEYS.schedule, null);
  const initialNow = getNowInfo();

  const modState = {
    lessons: Array.isArray(savedSchedule) ? savedSchedule : cloneList(DEFAULT_SCHEDULE),
    activeDay: DAY_ORDER.includes(initialNow.day) ? initialNow.day : "mon",
    typeFilter: "all",
    editingLessonId: null,
    teacherBios: readLS(MOD_KEYS.teacherBios, {}) || {},
    teacherQuery: "",
    editingTeacherName: null,
    highlightedTeacher: null,
    calcDraft: readLS(MOD_KEYS.calcDraft, {
      subject: "",
      customSubject: "",
      rk1: "",
      rk2: "",
      exam: "",
    }),
    calcEntries: readLS(MOD_KEYS.calcEntries, []) || [],
  };

  function saveSchedule() {
    writeLS(MOD_KEYS.schedule, modState.lessons);
  }

  function getDayStatusLesson() {
    const now = getNowInfo();
    const todayLessons = sortLessons(modState.lessons.filter((l) => l.day === now.day));

    const current = todayLessons.find(
      (l) => now.minutes >= timeToMin(l.start) && now.minutes <= timeToMin(l.end)
    );
    if (current) return { mode: "now", lesson: current, now };

    const nextToday = todayLessons.find((l) => timeToMin(l.start) > now.minutes);
    if (nextToday) return { mode: "next-today", lesson: nextToday, now };

    const allDays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const todayIdx = allDays.indexOf(now.day);
    for (let offset = 1; offset <= 7; offset += 1) {
      const targetDay = allDays[(todayIdx + offset) % 7];
      const dayLessons = sortLessons(modState.lessons.filter((l) => l.day === targetDay));
      if (dayLessons.length) {
        return { mode: offset === 1 ? "tomorrow" : "later", lesson: dayLessons[0], now };
      }
    }
    return { mode: "none", lesson: null, now };
  }

  /* ------------------------------------------------------------------------
     1. МОДУЛЬ: РАСПИСАНИЕ ПАР (#view-schedule)
     ------------------------------------------------------------------------ */
  function ensureLessonModal() {
    if (document.getElementById("lesson-modal")) return;

    const modal = document.createElement("div");
    modal.className = "modal-backdrop hidden";
    modal.id = "lesson-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="modal-card glass-surface ornament-frame">
        <div class="modal-header">
          <div>
            <p class="section-eyebrow">Расписание · localStorage</p>
            <h2 class="modal-title" id="lesson-modal-title">Добавить занятие</h2>
          </div>
          <button type="button" class="icon-close" id="lesson-modal-close" aria-label="Закрыть">×</button>
        </div>

        <form id="lesson-form" class="mod-form">
          <div class="mod-form-row mod-form-row--3">
            <label class="field-group">
              <span>День</span>
              <select class="portal-select" id="lf-day" required>
                <option value="mon">Понедельник</option>
                <option value="tue">Вторник</option>
                <option value="wed">Среда</option>
                <option value="thu">Четверг</option>
                <option value="fri">Пятница</option>
                <option value="sat">Суббота</option>
              </select>
            </label>
            <label class="field-group">
              <span>Начало</span>
              <input type="time" class="portal-input" id="lf-start" required value="08:00" />
            </label>
            <label class="field-group">
              <span>Конец</span>
              <input type="time" class="portal-input" id="lf-end" required value="08:50" />
            </label>
          </div>

          <label class="field-group">
            <span>Предмет</span>
            <input type="text" class="portal-input" id="lf-subject" required placeholder="Например, Электроника" />
          </label>

          <div class="mod-form-row">
            <label class="field-group">
              <span>Тип занятия</span>
              <select class="portal-select" id="lf-type">
                <option value="лекция">Лекция</option>
                <option value="практика">Практика</option>
                <option value="лабораторная">Лабораторная</option>
                <option value="ОФП">ОФП</option>
              </select>
            </label>
            <label class="field-group">
              <span>Аудитория</span>
              <input type="text" class="portal-input" id="lf-room" placeholder="Г-1-410 или К-Онлайн" />
            </label>
          </div>

          <div class="mod-form-row">
            <label class="field-group">
              <span>Преподаватель</span>
              <input type="text" class="portal-input" id="lf-teacher" placeholder="ФИО (если есть)" />
            </label>
            <label class="field-group">
              <span>Должность</span>
              <input type="text" class="portal-input" id="lf-rank" placeholder="Преподаватель" />
            </label>
          </div>

          <div class="mod-form-row">
            <label class="field-group">
              <span>Группа / подгруппа</span>
              <input type="text" class="portal-input" id="lf-group" value="вся группа" />
            </label>
            <label class="field-group">
              <span>Периодичность</span>
              <select class="portal-select" id="lf-freq">
                <option value="каждая неделя">Каждая неделя</option>
                <option value="числитель">Числитель (нечётная)</option>
                <option value="знаменатель">Знаменатель (чётная)</option>
              </select>
            </label>
          </div>

          <div class="mod-form-footer">
            <button type="button" class="gold-btn gold-btn--ghost" id="lesson-cancel-btn">Отмена</button>
            <button type="submit" class="gold-btn">Сохранить занятие</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => modal.classList.add("hidden");
    modal.querySelector("#lesson-modal-close").addEventListener("click", close);
    modal.querySelector("#lesson-cancel-btn").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    modal.querySelector("#lesson-form").addEventListener("submit", handleLessonSubmit);
  }

  function openLessonModal(lesson) {
    ensureLessonModal();
    const modal = document.getElementById("lesson-modal");
    const title = document.getElementById("lesson-modal-title");
    modState.editingLessonId = lesson ? lesson.id : null;
    title.textContent = lesson ? "Редактировать занятие" : "Добавить занятие";

    const fallbackDay = DAY_ORDER.includes(modState.activeDay) ? modState.activeDay : "mon";
    document.getElementById("lf-day").value = lesson ? lesson.day : fallbackDay;
    document.getElementById("lf-start").value = lesson ? lesson.start : "08:00";
    document.getElementById("lf-end").value = lesson ? lesson.end : "08:50";
    document.getElementById("lf-subject").value = lesson ? lesson.subject : "";
    document.getElementById("lf-type").value = lesson ? lesson.type : "лекция";
    document.getElementById("lf-room").value = lesson ? lesson.room : "";
    document.getElementById("lf-teacher").value = lesson ? lesson.teacher : "";
    document.getElementById("lf-rank").value = lesson ? lesson.rank : "";
    document.getElementById("lf-group").value = lesson ? lesson.group : "вся группа";
    document.getElementById("lf-freq").value = lesson ? lesson.freq : "каждая неделя";

    modal.classList.remove("hidden");
  }

  function handleLessonSubmit(e) {
    e.preventDefault();
    const entry = {
      id: modState.editingLessonId || `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      day: document.getElementById("lf-day").value,
      start: document.getElementById("lf-start").value,
      end: document.getElementById("lf-end").value,
      subject: document.getElementById("lf-subject").value.trim(),
      type: document.getElementById("lf-type").value,
      room: document.getElementById("lf-room").value.trim() || "—",
      teacher: document.getElementById("lf-teacher").value.trim(),
      rank: document.getElementById("lf-rank").value.trim(),
      group: document.getElementById("lf-group").value.trim() || "вся группа",
      freq: document.getElementById("lf-freq").value,
    };

    if (!entry.subject) {
      toast("Укажите название предмета.");
      return;
    }

    if (modState.editingLessonId) {
      modState.lessons = modState.lessons.map((l) => (l.id === entry.id ? entry : l));
      toast("Занятие обновлено.");
    } else {
      modState.lessons.push(entry);
      toast("Занятие добавлено в расписание.");
    }

    modState.lessons = sortLessons(modState.lessons);
    saveSchedule();
    document.getElementById("lesson-modal").classList.add("hidden");

    if (modState.activeDay !== "all") modState.activeDay = entry.day;
    renderAllDependentViews();
  }

  function matchesTypeFilter(lesson) {
    if (modState.typeFilter === "all") return true;
    return String(lesson.type || "").toLowerCase() === modState.typeFilter;
  }

  function renderScheduleView() {
    const container = document.getElementById("view-schedule");
    if (!container) return;

    const status = getDayStatusLesson();
    const nowDay = status.now.day;
    const nowMin = status.now.minutes;

    let bannerHtml = "";
    if (status.mode === "now" && status.lesson) {
      const left = Math.max(1, timeToMin(status.lesson.end) - nowMin);
      bannerHtml = `
        <div class="now-banner">
          <div>
            <div class="now-banner-label">Сейчас идёт пара</div>
            <div class="now-banner-main">${esc(status.lesson.subject)} · ${esc(status.lesson.type)}</div>
          </div>
          <div class="now-banner-meta">${esc(status.lesson.room)} · до конца ${left} мин.</div>
        </div>
      `;
    } else if (status.mode === "next-today" && status.lesson) {
      const until = Math.max(1, timeToMin(status.lesson.start) - nowMin);
      bannerHtml = `
        <div class="now-banner">
          <div>
            <div class="now-banner-label">Следующая пара сегодня</div>
            <div class="now-banner-main">${esc(status.lesson.subject)} (${esc(status.lesson.start)})</div>
          </div>
          <div class="now-banner-meta">${esc(status.lesson.room)} · через ${until} мин.</div>
        </div>
      `;
    } else if (status.lesson) {
      const label =
        status.mode === "tomorrow"
          ? `Пары на сегодня завершены · завтра (${DAY_LABELS[status.lesson.day].full})`
          : `Ближайшая пара · ${DAY_LABELS[status.lesson.day].full}`;
      bannerHtml = `
        <div class="now-banner now-banner--idle">
          <div>
            <div class="now-banner-label">${esc(label)}</div>
            <div class="now-banner-main">${esc(status.lesson.subject)} · ${esc(status.lesson.start)}–${esc(status.lesson.end)}</div>
          </div>
          <div class="now-banner-meta">${esc(status.lesson.room)}</div>
        </div>
      `;
    }

    const tabsHtml = DAY_ORDER.map((dayKey) => {
      const count = modState.lessons.filter((l) => l.day === dayKey).length;
      const isActive = modState.activeDay === dayKey;
      const isToday = nowDay === dayKey;
      return `
        <button type="button" class="mod-tab ${isActive ? "active" : ""} ${isToday ? "mod-tab--today" : ""}" data-sched-day="${dayKey}">
          ${DAY_LABELS[dayKey].short}<span class="mod-tab-count">${count}</span>
        </button>
      `;
    }).join("");

    const filterDefs = [
      { key: "all", label: "Все типы" },
      { key: "лекция", label: "Лекции" },
      { key: "практика", label: "Практики" },
      { key: "лабораторная", label: "Лабораторные" },
      { key: "офп", label: "ОФП" },
    ];
    const chipsHtml = filterDefs
      .map(
        (f) => `
        <button type="button" class="mod-chip ${modState.typeFilter === f.key ? "active" : ""}" data-sched-type="${f.key}">
          ${f.label}
        </button>`
      )
      .join("");

    let bodyHtml = "";
    if (modState.activeDay === "all") {
      const cards = DAY_ORDER.map((dayKey) => {
        const items = sortLessons(
          modState.lessons.filter((l) => l.day === dayKey && matchesTypeFilter(l))
        );
        const list = items.length
          ? items
              .map(
                (l) => `
                <div class="week-mini-item">
                  <div class="week-mini-top">
                    <span>${esc(l.start)}–${esc(l.end)}</span>
                    <span>${esc(l.room)}</span>
                  </div>
                  <div class="week-mini-subject">${esc(l.subject)}</div>
                  <div class="week-mini-meta">${esc(l.type)} · ${esc(l.group)}${l.teacher ? ` · ${esc(l.teacher)}` : ""}</div>
                </div>`
              )
              .join("")
          : `<div class="week-mini-meta">Занятий нет</div>`;

        return `
          <div class="week-day-box ${dayKey === nowDay ? "week-day-box--today" : ""}">
            <h3 class="week-day-title">
              <span>${DAY_LABELS[dayKey].full}</span>
              <span class="mod-tab-count">${items.length}</span>
            </h3>
            <div class="week-mini-list">${list}</div>
          </div>
        `;
      }).join("");
      bodyHtml = `<div class="week-grid">${cards}</div>`;
    } else {
      const dayItems = sortLessons(
        modState.lessons.filter((l) => l.day === modState.activeDay && matchesTypeFilter(l))
      );

      if (!dayItems.length) {
        bodyHtml = `
          <div class="mod-empty">
            В этот день по выбранному фильтру пар нет. Нажмите «+ Добавить занятие», чтобы создать слот.
          </div>
        `;
      } else {
        const rows = dayItems
          .map((l) => {
            const isToday = l.day === nowDay;
            const isNow = isToday && nowMin >= timeToMin(l.start) && nowMin <= timeToMin(l.end);
            const isPast = isToday && nowMin > timeToMin(l.end);
            const teacherHtml = l.teacher
              ? `<button type="button" class="lesson-teacher-link" data-jump-teacher="${esc(l.teacher)}" title="Открыть карточку преподавателя">${esc(l.teacher)}${l.rank ? ` (${esc(l.rank)})` : ""}</button>`
              : `<span>Преподаватель не указан</span>`;

            return `
              <article class="lesson-card ${isNow ? "lesson-card--now" : ""} ${isPast ? "lesson-card--past" : ""}">
                <div class="lesson-time-col">
                  <span class="lesson-time-range">${esc(l.start)} – ${esc(l.end)}</span>
                  <span class="lesson-room">${esc(l.room)}</span>
                </div>
                <div class="lesson-body">
                  <div class="lesson-head">
                    <span class="lesson-subject">${esc(l.subject)}</span>
                    <span class="type-badge ${typeBadgeClass(l.type)}">${esc(l.type)}</span>
                    ${isNow ? `<span class="now-pill">Сейчас</span>` : ""}
                  </div>
                  <div class="lesson-meta">
                    ${teacherHtml}
                    <span>${esc(l.group)}</span>
                    <span>${esc(l.freq)}</span>
                  </div>
                </div>
                <div class="lesson-controls">
                  <button type="button" class="mini-icon-btn" data-edit-lesson="${esc(l.id)}" title="Редактировать" aria-label="Редактировать занятие">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>
                  </button>
                  <button type="button" class="mini-icon-btn mini-icon-btn--danger" data-del-lesson="${esc(l.id)}" title="Удалить" aria-label="Удалить занятие">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
                  </button>
                </div>
              </article>
            `;
          })
          .join("");
        bodyHtml = `<div class="lesson-list">${rows}</div>`;
      }
    }

    container.innerHTML = `
      <div class="section-shell glass-surface ornament-frame">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Группа 25-АУ-1 · ВКТУ · localStorage</p>
            <h1 class="section-title">Расписание пар</h1>
          </div>
          <div class="mod-actions">
            <button type="button" class="gold-btn gold-btn--sm gold-btn--ghost" id="sched-reset-btn" title="Вернуть исходное расписание с фото">
              Сбросить к фото
            </button>
            <button type="button" class="gold-btn" id="sched-add-btn">
              + Добавить занятие
            </button>
          </div>
        </div>

        <p class="section-lead">
          Внесено ${modState.lessons.length} учебных слотов. Любую пару можно изменить, удалить или добавить новую — изменения сразу сохраняются в браузере.
        </p>

        ${bannerHtml}

        <div class="mod-toolbar">
          <div class="mod-tabs">
            ${tabsHtml}
            <button type="button" class="mod-tab ${modState.activeDay === "all" ? "active" : ""}" data-sched-day="all">
              Вся неделя
            </button>
          </div>
        </div>

        <div class="mod-chips">${chipsHtml}</div>

        ${bodyHtml}
      </div>
    `;

    container.querySelector("#sched-add-btn")?.addEventListener("click", () => openLessonModal(null));
    container.querySelector("#sched-reset-btn")?.addEventListener("click", (e) => {
      const btn = e.currentTarget;
      if (btn.dataset.armed !== "1") {
        btn.dataset.armed = "1";
        btn.textContent = "Подтвердить сброс?";
        window.setTimeout(() => {
          if (btn.isConnected) {
            btn.dataset.armed = "0";
            btn.textContent = "Сбросить к фото";
          }
        }, 3500);
        return;
      }
      modState.lessons = cloneList(DEFAULT_SCHEDULE);
      saveSchedule();
      toast("Восстановлено исходное расписание.");
      renderAllDependentViews();
    });

    container.querySelectorAll("[data-sched-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.activeDay = btn.dataset.schedDay;
        renderScheduleView();
      });
    });

    container.querySelectorAll("[data-sched-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.typeFilter = btn.dataset.schedType;
        renderScheduleView();
      });
    });

    container.querySelectorAll("[data-edit-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = modState.lessons.find((l) => l.id === btn.dataset.editLesson);
        if (found) openLessonModal(found);
      });
    });

    container.querySelectorAll("[data-del-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.delLesson;
        modState.lessons = modState.lessons.filter((l) => l.id !== id);
        saveSchedule();
        toast("Занятие удалено.");
        renderAllDependentViews();
      });
    });

    container.querySelectorAll("[data-jump-teacher]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.highlightedTeacher = btn.dataset.jumpTeacher;
        modState.teacherQuery = "";
        window.PortalApp.navigate("teachers");
        renderTeachersView();
        window.setTimeout(() => {
          const card = document.querySelector(".teacher-card--highlight");
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          window.setTimeout(() => {
            modState.highlightedTeacher = null;
          }, 2600);
        }, 120);
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. МОДУЛЬ: ПРЕПОДАВАТЕЛИ (#view-teachers)
     ------------------------------------------------------------------------ */
  function buildTeachersList() {
    const map = new Map();
    sortLessons(modState.lessons).forEach((l) => {
      const name = String(l.teacher || "").trim();
      if (!name) return;
      if (!map.has(name)) {
        map.set(name, {
          name,
          rank: l.rank || "",
          subjects: new Set(),
          slots: [],
        });
      }
      const entry = map.get(name);
      if (!entry.rank && l.rank) entry.rank = l.rank;
      if (l.subject) entry.subjects.add(l.subject);
      entry.slots.push(l);
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }

  function renderTeachersView() {
    const container = document.getElementById("view-teachers");
    if (!container) return;

    const allTeachers = buildTeachersList();
    const q = modState.teacherQuery.trim().toLowerCase();
    const filtered = allTeachers.filter((t) => {
      if (!q) return true;
      const subj = Array.from(t.subjects).join(" ").toLowerCase();
      const bio = String(modState.teacherBios[t.name] || "").toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        t.rank.toLowerCase().includes(q) ||
        subj.includes(q) ||
        bio.includes(q)
      );
    });

    const cardsHtml = filtered.length
      ? filtered
          .map((t) => {
            const bio = modState.teacherBios[t.name] || "";
            const isEditing = modState.editingTeacherName === t.name;
            const isHighlighted = modState.highlightedTeacher === t.name;

            const subjectsHtml = Array.from(t.subjects)
              .map((s) => `<span class="teacher-subject-pill">${esc(s)}</span>`)
              .join("");

            const slotsHtml = t.slots
              .map(
                (s) => `
                <div class="teacher-slot-row">
                  <span><span class="teacher-slot-day">${DAY_LABELS[s.day].short}</span>${esc(s.start)}–${esc(s.end)} · ${esc(s.type)}</span>
                  <span>${esc(s.room)}</span>
                </div>`
              )
              .join("");

            const bioBlock = isEditing
              ? `
                <div class="teacher-bio-editor">
                  <textarea class="portal-textarea" data-bio-input="${esc(t.name)}" placeholder="Контакты, кафедра, часы консультаций, требования к сдаче…">${esc(bio)}</textarea>
                  <div class="mod-actions" style="justify-content:flex-end;">
                    <button type="button" class="gold-btn gold-btn--sm gold-btn--ghost" data-bio-cancel>Отмена</button>
                    <button type="button" class="gold-btn gold-btn--sm" data-bio-save="${esc(t.name)}">Сохранить</button>
                  </div>
                </div>
              `
              : `
                <div class="teacher-bio-box ${bio ? "" : "teacher-bio-box--empty"}">
                  ${bio ? esc(bio) : "Личная заметка / контакты ещё не добавлены."}
                </div>
              `;

            return `
              <article class="teacher-card ${isHighlighted ? "teacher-card--highlight" : ""}">
                <div class="teacher-top">
                  <div class="teacher-avatar" aria-hidden="true">${esc(getInitials(t.name))}</div>
                  <div>
                    <h2 class="teacher-name">${esc(t.name)}</h2>
                    <div class="teacher-rank">${esc(t.rank || "Преподаватель")}</div>
                  </div>
                </div>
                <div class="teacher-subjects">${subjectsHtml}</div>
                <div class="teacher-slots">${slotsHtml}</div>
                ${bioBlock}
                ${
                  isEditing
                    ? ""
                    : `<div class="teacher-card-foot">
                         <button type="button" class="gold-btn gold-btn--sm gold-btn--ghost" data-bio-edit="${esc(t.name)}">
                           ${bio ? "Изменить заметку" : "+ Добавить заметку"}
                         </button>
                       </div>`
                }
              </article>
            `;
          })
          .join("")
      : `<div class="mod-empty">По запросу «${esc(modState.teacherQuery)}» преподаватели не найдены.</div>`;

    container.innerHTML = `
      <div class="section-shell glass-surface ornament-frame">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Синхронизировано с расписанием</p>
            <h1 class="section-title">Преподаватели</h1>
          </div>
          <span class="status-pill">${allTeachers.length} преп.</span>
        </div>

        <p class="section-lead">
          Карточки, предметы, аудитории и пары собираются автоматически из вашего расписания. В каждую карточку можно дописать кафедру, контакты или часы консультаций.
        </p>

        <div class="teacher-search-wrap">
          <input
            type="text"
            id="teacher-search-input"
            class="portal-input"
            placeholder="Поиск по ФИО, предмету или заметке…"
            value="${esc(modState.teacherQuery)}"
          />
        </div>

        <div class="teachers-grid">${cardsHtml}</div>
      </div>
    `;

    const searchEl = container.querySelector("#teacher-search-input");
    searchEl?.addEventListener("input", (e) => {
      modState.teacherQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderTeachersView();
      const ref = container.querySelector("#teacher-search-input");
      if (ref) {
        ref.focus();
        ref.setSelectionRange(pos, pos);
      }
    });

    container.querySelectorAll("[data-bio-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.editingTeacherName = btn.dataset.bioEdit;
        renderTeachersView();
      });
    });

    container.querySelectorAll("[data-bio-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.editingTeacherName = null;
        renderTeachersView();
      });
    });

    container.querySelectorAll("[data-bio-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.bioSave;
        const ta = Array.from(container.querySelectorAll("[data-bio-input]")).find(
          (el) => el.dataset.bioInput === name
        );
        const text = ta ? ta.value.trim() : "";
        if (text) modState.teacherBios[name] = text;
        else delete modState.teacherBios[name];
        writeLS(MOD_KEYS.teacherBios, modState.teacherBios);
        modState.editingTeacherName = null;
        toast("Заметка о преподавателе сохранена.");
        renderTeachersView();
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. МОДУЛЬ: КАЛЬКУЛЯТОР ИТОГОВОЙ ОЦЕНКИ (#view-calculator)
        Формула: ((РК1 + РК2) / 2) * 0.6 + Экзамен * 0.4
     ------------------------------------------------------------------------ */
  function computeCalcOutput() {
    const rk1 = parseScore(modState.calcDraft.rk1);
    const rk2 = parseScore(modState.calcDraft.rk2);
    const exam = parseScore(modState.calcDraft.exam);

    const vals = [rk1, rk2, exam];
    const hasInvalid = vals.some((v) => v !== null && (Number.isNaN(v) || v < 0 || v > 100));

    const hasBothRk =
      rk1 !== null &&
      rk2 !== null &&
      !Number.isNaN(rk1) &&
      !Number.isNaN(rk2) &&
      rk1 >= 0 &&
      rk1 <= 100 &&
      rk2 >= 0 &&
      rk2 <= 100;
    const avgRk = hasBothRk ? (rk1 + rk2) / 2 : null;
    const ratingPart = avgRk !== null ? avgRk * 0.6 : null;

    const hasExam = exam !== null && !Number.isNaN(exam) && exam >= 0 && exam <= 100;
    const examPart = hasExam ? exam * 0.4 : null;
    const total = ratingPart !== null && examPart !== null ? ratingPart + examPart : null;

    return { rk1, rk2, exam, hasInvalid, hasBothRk, avgRk, ratingPart, hasExam, examPart, total };
  }

  function updateCalcOutputDOM() {
    const out = computeCalcOutput();
    const warnEl = document.getElementById("calc-warning");
    const totalEl = document.getElementById("calc-total-num");
    const pillEl = document.getElementById("calc-grade-pill");
    const subEl = document.getElementById("calc-total-sub");
    const avgEl = document.getElementById("calc-avg-rk");
    const rPartEl = document.getElementById("calc-rating-part");
    const ePartEl = document.getElementById("calc-exam-part");
    const targetsEl = document.getElementById("calc-target-grid");

    if (warnEl) warnEl.classList.toggle("hidden", !out.hasInvalid);

    if (avgEl) avgEl.textContent = out.avgRk !== null ? fmtNum(out.avgRk) : "—";
    if (rPartEl) rPartEl.textContent = out.ratingPart !== null ? fmtNum(out.ratingPart) : "—";
    if (ePartEl) ePartEl.textContent = out.examPart !== null ? fmtNum(out.examPart) : "—";

    if (out.total !== null) {
      const g = getGradeInfo(out.total);
      if (totalEl) totalEl.textContent = fmtNum(out.total);
      if (pillEl) {
        pillEl.textContent = `${g.letter} · ${g.gpa.toFixed(2)}`;
        pillEl.className = `calc-grade-pill calc-grade-pill--${g.tone}`;
        pillEl.classList.remove("hidden");
      }
      if (subEl) subEl.textContent = `${g.desc} (округлено: ${Math.round(out.total)})`;
    } else {
      if (totalEl) totalEl.textContent = "—";
      if (pillEl) pillEl.classList.add("hidden");
      if (subEl) {
        subEl.textContent = out.hasBothRk
          ? "Введите оценку за экзамен или посмотрите ориентир ниже"
          : "Введите РК1, РК2 и экзамен (от 0 до 100)";
      }
    }

    if (targetsEl) {
      const goals = [
        { score: 50, label: "50 (D)" },
        { score: 70, label: "70 (C+)" },
        { score: 75, label: "75 (B-)" },
        { score: 90, label: "90 (A-)" },
        { score: 95, label: "95 (A)" },
      ];
      targetsEl.innerHTML = goals
        .map((g) => {
          if (out.ratingPart === null) {
            return `<div class="target-chip"><span class="target-chip-goal">${g.label}</span><span class="target-chip-val">—</span></div>`;
          }
          const need = (g.score - out.ratingPart) / 0.4;
          if (need <= 0) {
            return `<div class="target-chip target-chip--done"><span class="target-chip-goal">${g.label}</span><span class="target-chip-val">Набрано</span></div>`;
          }
          if (need > 100) {
            return `<div class="target-chip target-chip--impossible"><span class="target-chip-goal">${g.label}</span><span class="target-chip-val">Нужно &gt;100</span></div>`;
          }
          return `<div class="target-chip"><span class="target-chip-goal">${g.label}</span><span class="target-chip-val">${need.toFixed(1).replace(".", ",")}</span></div>`;
        })
        .join("");
    }
  }

  function renderSavedGradesList() {
    const box = document.getElementById("saved-grades-container");
    if (!box) return;

    if (!modState.calcEntries.length) {
      box.innerHTML = `<div class="mod-empty">Здесь появятся сохранённые оценки по вашим предметам.</div>`;
      return;
    }

    const avg =
      modState.calcEntries.reduce((acc, item) => acc + Number(item.total || 0), 0) /
      modState.calcEntries.length;

    const rows = modState.calcEntries
      .map((item) => {
        const g = getGradeInfo(item.total);
        return `
          <div class="saved-grade-row">
            <span class="saved-grade-name" title="${esc(item.subject)}">${esc(item.subject)}</span>
            <span class="saved-grade-cell">РК1: ${esc(String(item.rk1).replace(".", ","))}</span>
            <span class="saved-grade-cell">РК2: ${esc(String(item.rk2).replace(".", ","))}</span>
            <span class="saved-grade-cell">Экз: ${esc(String(item.exam).replace(".", ","))}</span>
            <span class="saved-grade-total">${fmtNum(item.total)} (${g.letter})</span>
            <div class="lesson-controls">
              <button type="button" class="mini-icon-btn" data-calc-load="${esc(item.id)}" title="Подставить в поля" aria-label="Загрузить расчёт">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 20h14"/></svg>
              </button>
              <button type="button" class="mini-icon-btn mini-icon-btn--danger" data-calc-del="${esc(item.id)}" title="Удалить" aria-label="Удалить расчёт">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    box.innerHTML = `
      <div class="saved-grades-head">
        <span class="setting-desc">Сохранено предметов: ${modState.calcEntries.length}</span>
        <span class="status-pill">Средний балл: ${fmtNum(avg)}</span>
      </div>
      <div class="saved-grades-list">${rows}</div>
    `;

    box.querySelectorAll("[data-calc-load]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const entry = modState.calcEntries.find((x) => x.id === btn.dataset.calcLoad);
        if (!entry) return;
        const subjects = getUniqueSubjects();
        if (subjects.includes(entry.subject)) {
          modState.calcDraft.subject = entry.subject;
          modState.calcDraft.customSubject = "";
        } else {
          modState.calcDraft.subject = "__custom__";
          modState.calcDraft.customSubject = entry.subject;
        }
        modState.calcDraft.rk1 = String(entry.rk1);
        modState.calcDraft.rk2 = String(entry.rk2);
        modState.calcDraft.exam = String(entry.exam);
        writeLS(MOD_KEYS.calcDraft, modState.calcDraft);
        renderCalculatorView();
      });
    });

    box.querySelectorAll("[data-calc-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        modState.calcEntries = modState.calcEntries.filter((x) => x.id !== btn.dataset.calcDel);
        writeLS(MOD_KEYS.calcEntries, modState.calcEntries);
        renderSavedGradesList();
      });
    });
  }

  function renderCalculatorView() {
    const container = document.getElementById("view-calculator");
    if (!container) return;

    const subjects = getUniqueSubjects();
    if (!modState.calcDraft.subject && subjects.length) {
      modState.calcDraft.subject = subjects[0];
    }

    const optsHtml = subjects
      .map(
        (s) =>
          `<option value="${esc(s)}" ${modState.calcDraft.subject === s ? "selected" : ""}>${esc(s)}</option>`
      )
      .join("");

    const isCustom = modState.calcDraft.subject === "__custom__";

    container.innerHTML = `
      <div class="section-shell glass-surface ornament-frame">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">Модуль · Рейтинг и экзамен</p>
            <h1 class="section-title">Калькулятор итоговой оценки</h1>
          </div>
          <span class="status-pill">Активен</span>
        </div>

        <div class="calc-formula-bar">
          <span>Формула расчёта (средний рейтинг 60% + экзамен 40%):</span>
          <span class="calc-formula-code">((РК1 + РК2) / 2) × 0,6 + Экзамен × 0,4</span>
        </div>

        <div class="calc-subject-row">
          <label class="field-group">
            <span>Предмет (из расписания)</span>
            <select class="portal-select" id="calc-subject-select">
              ${optsHtml}
              <option value="__custom__" ${isCustom ? "selected" : ""}>Другой предмет…</option>
            </select>
          </label>
          <label class="field-group ${isCustom ? "" : "hidden"}" id="calc-custom-wrap">
            <span>Своё название предмета</span>
            <input type="text" class="portal-input" id="calc-custom-subject" placeholder="Введите название" value="${esc(modState.calcDraft.customSubject)}" />
          </label>
        </div>

        <div class="calc-inputs-grid">
          <label class="field-group">
            <span>РК1 (0 – 100)</span>
            <input type="text" inputmode="decimal" class="portal-input" id="calc-rk1" placeholder="Например, 85" value="${esc(modState.calcDraft.rk1)}" />
          </label>
          <label class="field-group">
            <span>РК2 (0 – 100)</span>
            <input type="text" inputmode="decimal" class="portal-input" id="calc-rk2" placeholder="Например, 90" value="${esc(modState.calcDraft.rk2)}" />
          </label>
          <label class="field-group">
            <span>Экзамен (0 – 100)</span>
            <input type="text" inputmode="decimal" class="portal-input" id="calc-exam" placeholder="Например, 80" value="${esc(modState.calcDraft.exam)}" />
          </label>
        </div>

        <div class="calc-warning hidden" id="calc-warning">
          Проверьте введённые числа: каждый балл должен быть от 0 до 100.
        </div>

        <div class="calc-output-panel">
          <div class="calc-total-card">
            <span class="calc-total-label">Итоговый балл</span>
            <div class="calc-total-row">
              <strong class="calc-total-num" id="calc-total-num">—</strong>
              <span class="calc-grade-pill hidden" id="calc-grade-pill">—</span>
            </div>
            <span class="calc-total-sub" id="calc-total-sub"></span>
          </div>

          <div class="calc-breakdown-card">
            <div class="calc-stat-row">
              <span>Средний рейтинг (РК1 + РК2) / 2</span>
              <span class="calc-stat-val" id="calc-avg-rk">—</span>
            </div>
            <div class="calc-stat-row">
              <span>Вклад рейтинга (× 0,6)</span>
              <span class="calc-stat-val" id="calc-rating-part">—</span>
            </div>
            <div class="calc-stat-row">
              <span>Вклад экзамена (× 0,4)</span>
              <span class="calc-stat-val" id="calc-exam-part">—</span>
            </div>
          </div>
        </div>

        <div class="calc-target-box">
          <h2 class="calc-target-title">Сколько нужно на экзамене (при текущих РК1 и РК2)</h2>
          <div class="calc-target-grid" id="calc-target-grid"></div>
        </div>

        <div class="mod-actions" style="margin-bottom:22px;">
          <button type="button" class="gold-btn" id="calc-save-btn">Сохранить расчёт</button>
          <button type="button" class="gold-btn gold-btn--ghost" id="calc-clear-btn">Очистить поля</button>
        </div>

        <h2 class="calc-target-title" style="margin-bottom:10px;">Сохранённые расчёты</h2>
        <div id="saved-grades-container"></div>
      </div>
    `;

    const sel = container.querySelector("#calc-subject-select");
    const customWrap = container.querySelector("#calc-custom-wrap");
    const customInput = container.querySelector("#calc-custom-subject");
    const inRk1 = container.querySelector("#calc-rk1");
    const inRk2 = container.querySelector("#calc-rk2");
    const inExam = container.querySelector("#calc-exam");

    const syncDraft = () => {
      modState.calcDraft = {
        subject: sel.value,
        customSubject: customInput ? customInput.value : "",
        rk1: inRk1.value,
        rk2: inRk2.value,
        exam: inExam.value,
      };
      writeLS(MOD_KEYS.calcDraft, modState.calcDraft);
      updateCalcOutputDOM();
    };

    sel?.addEventListener("change", () => {
      customWrap.classList.toggle("hidden", sel.value !== "__custom__");
      syncDraft();
    });
    customInput?.addEventListener("input", syncDraft);
    inRk1?.addEventListener("input", syncDraft);
    inRk2?.addEventListener("input", syncDraft);
    inExam?.addEventListener("input", syncDraft);

    container.querySelector("#calc-clear-btn")?.addEventListener("click", () => {
      inRk1.value = "";
      inRk2.value = "";
      inExam.value = "";
      syncDraft();
    });

    container.querySelector("#calc-save-btn")?.addEventListener("click", () => {
      const out = computeCalcOutput();
      if (out.hasInvalid || out.total === null) {
        toast("Введите корректные РК1, РК2 и экзамен (0–100) перед сохранением.");
        return;
      }
      const subjectName =
        sel.value === "__custom__"
          ? (customInput.value.trim() || "Без названия")
          : sel.value;

      const existingIdx = modState.calcEntries.findIndex((x) => x.subject === subjectName);
      const record = {
        id: existingIdx >= 0 ? modState.calcEntries[existingIdx].id : `calc-${Date.now()}`,
        subject: subjectName,
        rk1: out.rk1,
        rk2: out.rk2,
        exam: out.exam,
        total: out.total,
        updatedAt: Date.now(),
      };

      if (existingIdx >= 0) {
        modState.calcEntries[existingIdx] = record;
        toast(`Обновлён расчёт: ${subjectName}`);
      } else {
        modState.calcEntries.unshift(record);
        toast(`Сохранено: ${subjectName}`);
      }
      writeLS(MOD_KEYS.calcEntries, modState.calcEntries);
      renderSavedGradesList();
    });

    updateCalcOutputDOM();
    renderSavedGradesList();
  }

  /* ------------------------------------------------------------------------
     4. ПОПОВЕР КОЛОКОЛЬЧИКА (реальные ближайшие пары на главной)
     ------------------------------------------------------------------------ */
  function updateBellPopover() {
    const pop = document.getElementById("bell-popover");
    if (!pop) return;

    const status = getDayStatusLesson();
    const todayLessons = sortLessons(modState.lessons.filter((l) => l.day === status.now.day));
    const upcomingToday = todayLessons
      .filter((l) => timeToMin(l.end) >= status.now.minutes)
      .slice(0, 3);

    let content = "";
    if (upcomingToday.length) {
      content = upcomingToday
        .map((l) => {
          const isNow =
            status.now.minutes >= timeToMin(l.start) && status.now.minutes <= timeToMin(l.end);
          return `
            <div class="bell-item ${isNow ? "bell-item--now" : ""}">
              <div class="bell-item-top">
                <span>${isNow ? "Сейчас · " : ""}${esc(l.start)}–${esc(l.end)}</span>
                <span>${esc(l.room)}</span>
              </div>
              <div class="bell-item-title">${esc(l.subject)}</div>
            </div>
          `;
        })
        .join("");
    } else if (status.lesson) {
      const l = status.lesson;
      content = `
        <div class="notif-empty">
          <span class="notif-badge">Ближайшая пара</span>
          <div class="bell-item" style="margin-top:8px;">
            <div class="bell-item-top">
              <span>${DAY_LABELS[l.day].full} · ${esc(l.start)}–${esc(l.end)}</span>
              <span>${esc(l.room)}</span>
            </div>
            <div class="bell-item-title">${esc(l.subject)}</div>
          </div>
        </div>
      `;
    } else {
      content = `<div class="notif-empty"><p>В расписании пока нет занятий.</p></div>`;
    }

    pop.innerHTML = `
      <div class="popover-header">
        <div class="popover-title">Ближайшие пары</div>
        <button type="button" class="icon-close-sm" id="bell-close-mod" aria-label="Закрыть">×</button>
      </div>
      ${content}
      <button type="button" class="gold-btn gold-btn--sm bell-open-btn" id="bell-goto-sched">
        Открыть расписание
      </button>
    `;

    pop.querySelector("#bell-close-mod")?.addEventListener("click", () => {
      pop.classList.add("hidden");
      document.getElementById("quick-bell-btn")?.classList.remove("active");
    });
    pop.querySelector("#bell-goto-sched")?.addEventListener("click", () => {
      pop.classList.add("hidden");
      window.PortalApp.navigate("schedule");
    });
  }

  /* ------------------------------------------------------------------------
     5. РАБОЧИЙ ЭКСПОРТ / ИМПОРТ JSON В НАСТРОЙКАХ
     ------------------------------------------------------------------------ */
  function wireBackupButtons() {
    const oldExport = document.getElementById("settings-export-btn");
    const oldImport = document.getElementById("settings-import-btn");

    if (oldExport && oldExport.parentNode) {
      const expBtn = oldExport.cloneNode(true);
      oldExport.parentNode.replaceChild(expBtn, oldExport);
      expBtn.addEventListener("click", () => {
        const backup = {
          exportedAt: new Date().toISOString(),
          portal_city_v1: readLS("portal_city_v1", null),
          portal_settings_v1: readLS("portal_settings_v1", null),
          portal_schedule_v1: modState.lessons,
          portal_teacher_bios_v1: modState.teacherBios,
          portal_calc_v1: modState.calcEntries,
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const stamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `portal-backup-${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast("Резервная копия JSON сохранена.");
      });
    }

    if (oldImport && oldImport.parentNode) {
      const impBtn = oldImport.cloneNode(true);
      oldImport.parentNode.replaceChild(impBtn, oldImport);

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "application/json,.json";
      fileInput.className = "hidden";
      document.body.appendChild(fileInput);

      impBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || "{}"));
            if (typeof parsed !== "object" || parsed === null) throw new Error("bad");

            if (parsed.portal_city_v1) writeLS("portal_city_v1", parsed.portal_city_v1);
            if (parsed.portal_settings_v1) writeLS("portal_settings_v1", parsed.portal_settings_v1);
            if (Array.isArray(parsed.portal_schedule_v1)) {
              writeLS(MOD_KEYS.schedule, parsed.portal_schedule_v1);
            }
            if (parsed.portal_teacher_bios_v1 && typeof parsed.portal_teacher_bios_v1 === "object") {
              writeLS(MOD_KEYS.teacherBios, parsed.portal_teacher_bios_v1);
            }
            if (Array.isArray(parsed.portal_calc_v1)) {
              writeLS(MOD_KEYS.calcEntries, parsed.portal_calc_v1);
            }

            toast("Бэкап восстановлен. Перезагружаем портал…");
            window.setTimeout(() => window.location.reload(), 700);
          } catch (_) {
            toast("Не удалось прочитать JSON-файл резервной копии.");
          }
        };
        reader.readAsText(file);
        fileInput.value = "";
      });
    }
  }

  /* ------------------------------------------------------------------------
     ОБНОВЛЕНИЕ И БЕЗОПАСНАЯ ИНИЦИАЛИЗАЦИЯ
     ------------------------------------------------------------------------ */
  function renderAllDependentViews() {
    renderScheduleView();
    renderTeachersView();
    updateBellPopover();
    renderCalculatorView();
  }

  function initModules() {
    if (!window.PortalApp) return;

    renderScheduleView();
    renderTeachersView();
    renderCalculatorView();
    updateBellPopover();
    wireBackupButtons();

    window.PortalApp.onRouteChange.push((route) => {
      if (route === "schedule") renderScheduleView();
      if (route === "teachers") renderTeachersView();
      if (route === "home") updateBellPopover();
    });

    window.setInterval(() => {
      updateBellPopover();
      if (window.PortalApp.getState().route === "schedule") {
        renderScheduleView();
      }
    }, 60 * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initModules);
  } else {
    initModules();
  }
  /* Активация кастомного курсора при работе с мышью на планшетах (в т.ч. Xiaomi Pad 6) */
  function syncPointerMode(e) {
    if (e.pointerType === "mouse" || e.pointerType === "pen") {
      document.documentElement.classList.add("mouse-active");
    } else if (e.pointerType === "touch") {
      document.documentElement.classList.remove("mouse-active");
    }
  }
  window.addEventListener("pointermove", syncPointerMode, { passive: true });
  window.addEventListener("pointerdown", syncPointerMode, { passive: true });
})();
