/* ==========================================================================
   ЛИЧНЫЙ ПОРТАЛ — ОСНОВНОЙ СКРИПТ (Vanilla JS, без сборщиков)
   Структура разбита по блокам для удобного расширения в Acode:
     1. Конфигурация, ключи localStorage и разделы портала
     2. Состояние приложения и безопасное хранилище
     3. Утилиты (тосты, таймзоны, форматирование)
     4. Роутинг вкладок (#home, #schedule, #teachers, #calculator, #calendar)
     5. Модуль погоды (Open-Meteo + кэш + офлайн-статус + SVG-иконки)
     6. Выбор города, поиск и геолокация
     7. Живые часы с учётом часового пояса города
     8. Отсчёт до Нового года (дни, часы, минуты, секунды)
     9. Верхний поиск по разделам и городам
    10. Панели, поповеры, модалки и настройки
    11. Анимация падающего снега на <canvas>
    12. Заглушки будущих модулей
    13. Инициализация
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. КОНФИГУРАЦИЯ И КОНСТАНТЫ
     ------------------------------------------------------------------------ */
  const STORAGE_KEYS = {
    city: "portal_city_v1",
    settings: "portal_settings_v1",
    weatherCache: "portal_weather_cache_v1",
  };

  const DEFAULT_CITY = {
    name: "Усть-Каменогорск",
    region: "Восточно-Казахстанская область",
    country: "Казахстан",
    latitude: 49.95,
    longitude: 82.61,
    timezone: "Asia/Almaty",
  };

  const PRESET_CITIES = [
    DEFAULT_CITY,
    {
      name: "Алматы",
      region: "Алматы",
      country: "Казахстан",
      latitude: 43.2389,
      longitude: 76.8897,
      timezone: "Asia/Almaty",
    },
    {
      name: "Астана",
      region: "Астана",
      country: "Казахстан",
      latitude: 51.1694,
      longitude: 71.4491,
      timezone: "Asia/Almaty",
    },
    {
      name: "Новосибирск",
      region: "Новосибирская область",
      country: "Россия",
      latitude: 55.0084,
      longitude: 82.9357,
      timezone: "Asia/Novosibirsk",
    },
    {
      name: "Санкт-Петербург",
      region: "Санкт-Петербург",
      country: "Россия",
      latitude: 59.9343,
      longitude: 30.3351,
      timezone: "Europe/Moscow",
    },
  ];

  // Карта разделов и быстрых действий (используется роутером и верхним поиском)
  const PORTAL_ITEMS = [
    { id: "home", title: "Главная", kind: "Раздел", type: "route", keywords: "домой меню погода время" },
    { id: "schedule", title: "Расписание пар", kind: "Раздел", type: "route", keywords: "пары уроки занятия" },
    { id: "teachers", title: "Преподаватели", kind: "Раздел", type: "route", keywords: "учителя био предметы" },
    { id: "calculator", title: "Калькулятор итоговой оценки", kind: "Раздел", type: "route", keywords: "рейтинг экзамен баллы" },
    { id: "calendar", title: "Учебный календарь", kind: "Раздел", type: "route", keywords: "семестр праздники сессия" },
    { id: "music", title: "Музыкальный плеер (SoundCloud)", kind: "Инструмент", type: "action", keywords: "музыка трек субтитры spotify" },
    { id: "newyear", title: "Отсчёт до Нового года", kind: "Инструмент", type: "action", keywords: "таймер праздник новый год 1 января" },
    { id: "settings", title: "Настройки", kind: "Инструмент", type: "action", keywords: "снег тема единицы город json" },
    { id: "city", title: "Сменить город", kind: "Погода", type: "action", keywords: "город геолокация локация gps" },
  ];

  const VALID_ROUTES = ["home", "schedule", "teachers", "calculator", "calendar"];
  const DIM_LEVELS = ["light", "normal", "deep"];
  const WEATHER_REFRESH_MS = 15 * 60 * 1000;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const DEFAULT_SETTINGS = {
    unit: "C", // "C" | "F"
    clockFormat: "24", // "24" | "12"
    snowEnabled: !prefersReducedMotion,
    dimLevel: "normal", // "light" | "normal" | "deep"
  };

  /* ------------------------------------------------------------------------
     2. СОСТОЯНИЕ И БЕЗОПАСНЫЙ LOCALSTORAGE
     ------------------------------------------------------------------------ */
  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // В приватном режиме или ограниченном WebView запись может быть недоступна
    }
  }

  const state = {
    route: "home",
    city: readStorage(STORAGE_KEYS.city, null) || { ...DEFAULT_CITY },
    hasSavedCity: Boolean(readStorage(STORAGE_KEYS.city, null)),
    settings: { ...DEFAULT_SETTINGS, ...(readStorage(STORAGE_KEYS.settings, {}) || {}) },
    weather: null, // { tempC, weatherCode, isDay, timezone, updatedAt, lat, lon, cityName, offline }
  };

  // Хук для будущих модулей (например, schedules.js сможет подписаться на смену раздела)
  window.PortalApp = {
    getState: () => ({ ...state }),
    navigate: (route) => navigateTo(route),
    notify: (msg) => showToast(msg),
    onRouteChange: [],
  };

  /* ------------------------------------------------------------------------
     3. УТИЛИТЫ
     ------------------------------------------------------------------------ */
  function showToast(message, durationMs) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 220ms ease";
      window.setTimeout(() => toast.remove(), 240);
    }, durationMs || 3200);
  }

  function getActiveTimezone() {
    return (
      (state.weather && state.weather.timezone) ||
      (state.city && state.city.timezone) ||
      DEFAULT_CITY.timezone
    );
  }

  function pad2(n) {
    return String(Math.floor(Math.abs(n))).padStart(2, "0");
  }

  function formatTemp(tempC) {
    if (typeof tempC !== "number" || Number.isNaN(tempC)) {
      return `--°${state.settings.unit}`;
    }
    const val = state.settings.unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
    return `${Math.round(val)}°${state.settings.unit}`;
  }

  function formatCacheTime(timestamp) {
    try {
      return new Intl.DateTimeFormat("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(timestamp));
    } catch (_) {
      return "";
    }
  }

  function cityCoordKey(lat, lon) {
    return `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
  }

  function fetchWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs || 7000);
    return fetch(url, { signal: controller.signal }).finally(() => {
      window.clearTimeout(timer);
    });
  }

  /* ------------------------------------------------------------------------
     4. РОУТЕР ВКЛАДОК (ХЭШ-НАВИГАЦИЯ)
     ------------------------------------------------------------------------ */
  function resolveRouteFromHash() {
    const raw = (window.location.hash || "").replace("#", "").trim().toLowerCase();
    return VALID_ROUTES.includes(raw) ? raw : "home";
  }

  function navigateTo(route, updateHash) {
    const target = VALID_ROUTES.includes(route) ? route : "home";
    state.route = target;
    document.body.setAttribute("data-route", target);

    // Показываем выбранный экран
    VALID_ROUTES.forEach((r) => {
      const el = document.getElementById(`view-${r}`);
      if (el) el.classList.toggle("active", r === target);
    });

    // Подсветка в горизонтальной и мобильной навигации
    document.querySelectorAll(".nav-link, .mobile-nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === target);
    });

    // Подсветка снежинки в доке, когда пользователь на главной
    const dockHome = document.getElementById("dock-home-btn");
    if (dockHome) {
      dockHome.classList.toggle("active", target === "home");
    }

    // Закрываем мобильное меню и поповеры
    closeMobileNav();
    closeAllPopovers();

    if (updateHash !== false && window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    }

    window.PortalApp.onRouteChange.forEach((fn) => {
      try {
        fn(target);
      } catch (_) {}
    });
  }

  /* ------------------------------------------------------------------------
     5. МОДУЛЬ ПОГОДЫ (OPEN-METEO + SVG-ИКОНКИ + КЭШ)
     ------------------------------------------------------------------------ */
  function getWeatherMeta(code, isDay) {
    const night = isDay === 0;
    switch (code) {
      case 0:
        return { label: "Ясно", icon: night ? "moon" : "sun" };
      case 1:
        return { label: "Почти ясно", icon: night ? "partly-night" : "partly-day" };
      case 2:
        return { label: "Перем. облачность", icon: night ? "partly-night" : "partly-day" };
      case 3:
        return { label: "Пасмурно", icon: "cloud" };
      case 45:
      case 48:
        return { label: code === 48 ? "Изморозь" : "Туман", icon: "fog" };
      case 51:
      case 53:
      case 55:
      case 56:
      case 57:
        return { label: code >= 56 ? "Ледяная морось" : "Морось", icon: "rain" };
      case 61:
      case 63:
      case 65:
      case 66:
      case 67:
        return { label: code >= 66 ? "Ледяной дождь" : "Дождь", icon: "rain" };
      case 71:
      case 73:
      case 75:
      case 77:
      case 85:
      case 86:
        return { label: code === 77 ? "Снежная крупа" : "Снег", icon: "snow" };
      case 80:
      case 81:
      case 82:
        return { label: "Ливень", icon: "rain" };
      case 95:
      case 96:
      case 99:
        return { label: code > 95 ? "Гроза с градом" : "Гроза", icon: "storm" };
      default:
        return { label: "Облачно", icon: "cloud" };
    }
  }

  function getWeatherSvg(kind) {
    switch (kind) {
      case "snow":
        return `<svg viewBox="0 0 80 80" fill="none">
          <defs>
            <linearGradient id="cloudSnow" x1="16" y1="14" x2="54" y2="48" gradientUnits="userSpaceOnUse">
              <stop stop-color="#FFFFFF"/>
              <stop offset="1" stop-color="#C8DCF4"/>
            </linearGradient>
          </defs>
          <path d="M22 44h31a12 12 0 0 0 1.4-23.9A16 16 0 0 0 23.2 23 11 11 0 0 0 22 44z" fill="url(#cloudSnow)"/>
          <g stroke="#E9F7FF" stroke-width="2.4" stroke-linecap="round">
            <line x1="50" y1="38" x2="50" y2="68"/>
            <line x1="37" y1="45.5" x2="63" y2="60.5"/>
            <line x1="63" y1="45.5" x2="37" y2="60.5"/>
            <polyline points="46,42 50,46 54,42"/>
            <polyline points="46,64 50,60 54,64"/>
            <polyline points="39,51 43,49 41.5,45"/>
            <polyline points="61,55 57,57 58.5,61"/>
            <polyline points="58.5,45 57,49 61,51"/>
            <polyline points="41.5,61 43,57 39,55"/>
          </g>
          <circle cx="24" cy="54" r="2.8" fill="#E3F2FF"/>
          <circle cx="31" cy="63" r="2.2" fill="#CFE6FF"/>
          <circle cx="19" cy="64" r="1.9" fill="#DCEEFF"/>
        </svg>`;
      case "sun":
        return `<svg viewBox="0 0 80 80" fill="none">
          <circle cx="40" cy="40" r="16" fill="#FFE7A3"/>
          <g stroke="#FFE7A3" stroke-width="3.2" stroke-linecap="round">
            <line x1="40" y1="12" x2="40" y2="19"/>
            <line x1="40" y1="61" x2="40" y2="68"/>
            <line x1="12" y1="40" x2="19" y2="40"/>
            <line x1="61" y1="40" x2="68" y2="40"/>
            <line x1="20" y1="20" x2="25" y2="25"/>
            <line x1="55" y1="55" x2="60" y2="60"/>
            <line x1="60" y1="20" x2="55" y2="25"/>
            <line x1="25" y1="55" x2="20" y2="60"/>
          </g>
        </svg>`;
      case "moon":
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M47 16a24 24 0 1 0 17 38A19 19 0 1 1 47 16z" fill="#F2EAD6"/>
          <circle cx="58" cy="24" r="2.5" fill="#A7F3FF"/>
          <circle cx="64" cy="34" r="1.6" fill="#FFE7A3"/>
        </svg>`;
      case "partly-day":
        return `<svg viewBox="0 0 80 80" fill="none">
          <circle cx="50" cy="28" r="13" fill="#FFE394"/>
          <path d="M22 58h35a12 12 0 0 0 1-23.9A16 16 0 0 0 26.8 36 11.5 11.5 0 0 0 22 58z" fill="#DCE9FA"/>
        </svg>`;
      case "partly-night":
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M51 14a16 16 0 1 0 12 26 12.5 12.5 0 1 1-12-26z" fill="#F2EAD6"/>
          <path d="M18 58h35a11.5 11.5 0 0 0 1-23A15 15 0 0 0 24.5 37 11 11 0 0 0 18 58z" fill="#C9DCF4"/>
        </svg>`;
      case "rain":
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M21 44h36a12 12 0 0 0 1-24A16 16 0 0 0 27 22a11 11 0 0 0-6 22z" fill="#C9DCF4"/>
          <g stroke="#8EE8FF" stroke-width="3" stroke-linecap="round">
            <line x1="27" y1="51" x2="23" y2="62"/>
            <line x1="41" y1="51" x2="37" y2="64"/>
            <line x1="55" y1="51" x2="51" y2="62"/>
          </g>
        </svg>`;
      case "fog":
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M21 42h36a11.5 11.5 0 0 0 1-23A15 15 0 0 0 28 21a10.5 10.5 0 0 0-7 21z" fill="#C7D6EA"/>
          <g stroke="#DCE8F8" stroke-width="3" stroke-linecap="round">
            <line x1="18" y1="51" x2="62" y2="51"/>
            <line x1="24" y1="60" x2="56" y2="60"/>
          </g>
        </svg>`;
      case "storm":
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M21 43h36a12 12 0 0 0 1-24A16 16 0 0 0 27 21a11 11 0 0 0-6 22z" fill="#B5C7E0"/>
          <polygon points="42,42 32,57 41,57 37,70 51,52 42,52" fill="#FFE28A"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 80 80" fill="none">
          <path d="M21 52h37a12.5 12.5 0 0 0 1-25A17 17 0 0 0 26.5 29a11.5 11.5 0 0 0-5.5 23z" fill="#D5E3F5"/>
        </svg>`;
    }
  }

  function renderWeatherUI() {
    const iconEl = document.getElementById("weather-icon");
    const descEl = document.getElementById("weather-desc");
    const tempEl = document.getElementById("weather-temp");
    const cityEl = document.getElementById("weather-city-name");
    const statusEl = document.getElementById("weather-status");
    const settingsCityEl = document.getElementById("settings-city-label");

    if (cityEl) cityEl.textContent = state.city.name;
    if (settingsCityEl) {
      settingsCityEl.textContent = `${state.city.name} · ${getActiveTimezone()}`;
    }

    if (!state.weather) {
      if (iconEl) iconEl.innerHTML = getWeatherSvg("cloud");
      if (descEl) descEl.textContent = "Нет данных,";
      if (tempEl) tempEl.textContent = `--°${state.settings.unit}`;
      if (statusEl) {
        statusEl.textContent = "Ожидаем сеть…";
        statusEl.classList.remove("hidden");
      }
      return;
    }

    const meta = getWeatherMeta(state.weather.weatherCode, state.weather.isDay);
    if (iconEl) iconEl.innerHTML = getWeatherSvg(meta.icon);
    if (descEl) descEl.textContent = `${meta.label},`;
    if (tempEl) tempEl.textContent = formatTemp(state.weather.tempC);

    if (statusEl) {
      if (state.weather.offline) {
        const hhmm = formatCacheTime(state.weather.updatedAt);
        statusEl.textContent = hhmm ? `офлайн-кэш (${hhmm})` : "офлайн-кэш";
        statusEl.classList.remove("hidden");
      } else {
        statusEl.textContent = "";
        statusEl.classList.add("hidden");
      }
    }
  }

  async function fetchWeatherForCity(city, silent) {
    const targetCity = city || state.city;
    const key = cityCoordKey(targetCity.latitude, targetCity.longitude);
    const cacheAll = readStorage(STORAGE_KEYS.weatherCache, {});
    const cached = cacheAll[key];

    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${encodeURIComponent(targetCity.latitude)}` +
      `&longitude=${encodeURIComponent(targetCity.longitude)}` +
      `&current=temperature_2m,weather_code,is_day&timezone=auto`;

    try {
      const res = await fetchWithTimeout(url, 8000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!data || !data.current) throw new Error("Некорректный ответ API");

      const weatherRecord = {
        tempC: data.current.temperature_2m,
        weatherCode: data.current.weather_code,
        isDay: typeof data.current.is_day === "number" ? data.current.is_day : 1,
        timezone: data.timezone || targetCity.timezone || DEFAULT_CITY.timezone,
        updatedAt: Date.now(),
        lat: targetCity.latitude,
        lon: targetCity.longitude,
        cityName: targetCity.name,
        offline: false,
      };

      state.weather = weatherRecord;
      if (data.timezone && state.city.name === targetCity.name) {
        state.city.timezone = data.timezone;
        if (state.hasSavedCity) writeStorage(STORAGE_KEYS.city, state.city);
      }

      cacheAll[key] = weatherRecord;
      writeStorage(STORAGE_KEYS.weatherCache, cacheAll);

      renderWeatherUI();
      updateClock();
      updateNewYearCountdown();
    } catch (_) {
      // Мягко переходим на кэшированные данные
      const fallbackCache = cached || Object.values(cacheAll)[0] || null;
      if (fallbackCache) {
        state.weather = { ...fallbackCache, offline: true };
        renderWeatherUI();
        if (!silent) showToast("Нет сети — показана погода из офлайн-кэша.");
      } else {
        state.weather = null;
        renderWeatherUI();
        if (!silent) showToast("Не удалось загрузить погоду. Проверьте интернет.");
      }
    }
  }

  /* ------------------------------------------------------------------------
     6. ВЫБОР ГОРОДА, ГЕОКОДИНГ И ГЕОЛОКАЦИЯ
     ------------------------------------------------------------------------ */
  function setCity(cityObj, saveToStorage) {
    state.city = {
      name: cityObj.name || DEFAULT_CITY.name,
      region: cityObj.region || "",
      country: cityObj.country || "",
      latitude: Number(cityObj.latitude),
      longitude: Number(cityObj.longitude),
      timezone: cityObj.timezone || DEFAULT_CITY.timezone,
    };

    if (saveToStorage) {
      state.hasSavedCity = true;
      writeStorage(STORAGE_KEYS.city, state.city);
    }

    // Показываем локальный кэш мгновенно, затем обновляем из сети
    const cacheAll = readStorage(STORAGE_KEYS.weatherCache, {});
    const cached = cacheAll[cityCoordKey(state.city.latitude, state.city.longitude)];
    if (cached) {
      state.weather = { ...cached, offline: false };
    }
    renderWeatherUI();
    updateClock();
    updateNewYearCountdown();
    fetchWeatherForCity(state.city, false);
  }

  async function reverseGeocodeLabel(lat, lon) {
    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=json` +
        `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&accept-language=ru`;
      const res = await fetchWithTimeout(url, 4000);
      if (!res.ok) return null;
      const data = await res.json();
      const addr = (data && data.address) || {};
      return addr.city || addr.town || addr.village || addr.municipality || null;
    } catch (_) {
      return null;
    }
  }

  function detectLocation(options) {
    const opts = options || {};
    if (!("geolocation" in navigator)) {
      if (opts.onUnavailable) opts.onUnavailable();
      return;
    }

    if (opts.showProgressToast) {
      showToast("Определяем местоположение…");
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        const detectedName = (await reverseGeocodeLabel(lat, lon)) || "Моё местоположение";

        setCity(
          {
            name: detectedName,
            latitude: lat,
            longitude: lon,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_CITY.timezone,
          },
          Boolean(opts.persist)
        );

        if (opts.showProgressToast) {
          showToast(`Локация определена: ${detectedName}`);
        }
        if (opts.closeModalOnSuccess) {
          closeModal("city-modal");
        }
      },
      () => {
        if (opts.onError) {
          opts.onError();
        } else if (opts.showProgressToast) {
          showToast("Доступ к геолокации отклонён — выберите город вручную.");
          openModal("city-modal");
        }
      },
      { enableHighAccuracy: false, timeout: 6500, maximumAge: 10 * 60 * 1000 }
    );
  }

  let citySearchTimer = null;
  async function searchCitiesOpenMeteo(query) {
    const box = document.getElementById("city-results");
    if (!box) return;

    const clean = query.trim();
    if (clean.length < 2) {
      box.innerHTML = "";
      const hint = document.createElement("div");
      hint.className = "city-hint";
      hint.textContent = "Введите минимум 2 символа для поиска или выберите быстрый вариант ниже.";
      box.appendChild(hint);
      return;
    }

    box.innerHTML = "";
    const loading = document.createElement("div");
    loading.className = "city-hint";
    loading.textContent = "Поиск города…";
    box.appendChild(loading);

    try {
      const url =
        `https://geocoding-api.open-meteo.com/v1/search` +
        `?name=${encodeURIComponent(clean)}&count=7&language=ru&format=json`;
      const res = await fetchWithTimeout(url, 7000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results = (data && data.results) || [];

      box.innerHTML = "";
      if (!results.length) {
        const empty = document.createElement("div");
        empty.className = "city-hint";
        empty.textContent = "Город не найден. Попробуйте другое написание.";
        box.appendChild(empty);
        return;
      }

      results.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "city-result-btn";

        const left = document.createElement("div");
        const title = document.createElement("div");
        title.className = "city-result-name";
        title.textContent = item.name;

        const meta = document.createElement("div");
        meta.className = "city-result-meta";
        const parts = [item.admin1, item.country].filter(Boolean);
        meta.textContent = parts.join(", ");

        left.appendChild(title);
        if (parts.length) left.appendChild(meta);

        const tz = document.createElement("span");
        tz.className = "search-item-kind";
        tz.textContent = item.timezone || "";

        btn.appendChild(left);
        btn.appendChild(tz);

        btn.addEventListener("click", () => {
          setCity(
            {
              name: item.name,
              region: item.admin1 || "",
              country: item.country || "",
              latitude: item.latitude,
              longitude: item.longitude,
              timezone: item.timezone || DEFAULT_CITY.timezone,
            },
            true
          );
          closeModal("city-modal");
          showToast(`Выбран город: ${item.name}`);
        });

        box.appendChild(btn);
      });
    } catch (_) {
      box.innerHTML = "";
      const err = document.createElement("div");
      err.className = "city-hint";
      err.textContent = "Нет связи с сервисом поиска городов. Выберите один из быстрых вариантов.";
      box.appendChild(err);
    }
  }

  function renderCityPresets() {
    const list = document.getElementById("city-presets-list");
    if (!list) return;
    list.innerHTML = "";
    PRESET_CITIES.forEach((c) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "preset-chip";
      chip.textContent = c.name;
      chip.addEventListener("click", () => {
        setCity(c, true);
        closeModal("city-modal");
        showToast(`Выбран город: ${c.name}`);
      });
      list.appendChild(chip);
    });
  }

  /* ------------------------------------------------------------------------
     7. ЖИВЫЕ ЧАСЫ (С УЧЁТОМ ЧАСОВОГО ПОЯСА ГОРОДА)
     ------------------------------------------------------------------------ */
  function updateClock() {
    const timeEl = document.getElementById("clock-time");
    const merEl = document.getElementById("clock-meridiem");
    if (!timeEl) return;

    const tz = getActiveTimezone();
    const is12h = state.settings.clockFormat === "12";
    const now = new Date();

    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: is12h,
      }).formatToParts(now);

      const hh = parts.find((p) => p.type === "hour")?.value || "--";
      const mm = parts.find((p) => p.type === "minute")?.value || "--";
      const dp = parts.find((p) => p.type === "dayPeriod")?.value || "";

      timeEl.textContent = `${hh}:${mm}`;
      if (merEl) {
        if (is12h && dp) {
          merEl.textContent = dp.toUpperCase();
          merEl.classList.remove("hidden");
        } else {
          merEl.classList.add("hidden");
        }
      }
    } catch (_) {
      timeEl.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      if (merEl) merEl.classList.add("hidden");
    }
  }

  /* ------------------------------------------------------------------------
     8. ЖИВОЙ ТАЙМЕР ДО НОВОГО ГОДА
     ------------------------------------------------------------------------ */
  function getCityDateParts(dateObj, tz) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).formatToParts(dateObj);

      const map = {};
      parts.forEach((p) => {
        if (p.type !== "literal") map[p.type] = Number(p.value);
      });
      return {
        year: map.year,
        month: map.month,
        day: map.day,
        hour: map.hour === 24 ? 0 : map.hour,
        minute: map.minute,
        second: map.second,
      };
    } catch (_) {
      return {
        year: dateObj.getFullYear(),
        month: dateObj.getMonth() + 1,
        day: dateObj.getDate(),
        hour: dateObj.getHours(),
        minute: dateObj.getMinutes(),
        second: dateObj.getSeconds(),
      };
    }
  }

  function updateNewYearCountdown() {
    const tz = getActiveTimezone();
    const p = getCityDateParts(new Date(), tz);
    const nextYear = p.year + 1;

    const nowMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const targetMs = Date.UTC(nextYear, 0, 1, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));

    const days = Math.floor(diffSec / 86400);
    const hours = Math.floor((diffSec % 86400) / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;

    const elDays = document.getElementById("ny-days");
    const elHours = document.getElementById("ny-hours");
    const elMinutes = document.getElementById("ny-minutes");
    const elSeconds = document.getElementById("ny-seconds");
    const elTarget = document.getElementById("ny-target-label");
    const elTzNote = document.getElementById("ny-tz-note");

    if (elDays) elDays.textContent = String(days);
    if (elHours) elHours.textContent = pad2(hours);
    if (elMinutes) elMinutes.textContent = pad2(minutes);
    if (elSeconds) elSeconds.textContent = pad2(seconds);
    if (elTarget) elTarget.textContent = `До 1 января ${nextYear}`;
    if (elTzNote) elTzNote.textContent = `Расчёт по времени города ${state.city.name} (${tz}).`;

    // Компактный поповер на главной
    const qDays = document.getElementById("ny-quick-days");
    const qTime = document.getElementById("ny-quick-time");
    if (qDays) qDays.textContent = String(days);
    if (qTime) qTime.textContent = `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }

  /* ------------------------------------------------------------------------
     9. ВЕРХНЯЯ КАПСУЛА ПОИСКА (РАЗДЕЛЫ И ГОРОДА)
     ------------------------------------------------------------------------ */
  function executePortalItem(item) {
    if (item.type === "route") {
      navigateTo(item.id);
    } else if (item.id === "music") {
      toggleMusicDrawer();
    } else if (item.id === "newyear") {
      openModal("newyear-modal");
    } else if (item.id === "settings") {
      openModal("settings-modal");
    } else if (item.id === "city") {
      openCitySearchModal(item.query || "");
    }
  }

  function renderSearchDropdown(query) {
    const dropdown = document.getElementById("search-dropdown");
    if (!dropdown) return;

    const q = query.trim().toLowerCase();
    const matches = PORTAL_ITEMS.filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    }).slice(0, 6);

    dropdown.innerHTML = "";
    matches.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "search-item";

      const title = document.createElement("span");
      title.className = "search-item-title";
      title.textContent = item.title;

      const kind = document.createElement("span");
      kind.className = "search-item-kind";
      kind.textContent = item.kind;

      btn.appendChild(title);
      btn.appendChild(kind);
      btn.addEventListener("click", () => {
        dropdown.classList.add("hidden");
        const input = document.getElementById("top-search-input");
        if (input) input.value = "";
        executePortalItem(item);
      });
      dropdown.appendChild(btn);
    });

    // Быстрый переход к поиску города в погоде
    if (q.length >= 2) {
      const cityBtn = document.createElement("button");
      cityBtn.type = "button";
      cityBtn.className = "search-item";

      const title = document.createElement("span");
      title.className = "search-item-title";
      title.textContent = `Найти город «${query.trim()}»`;

      const kind = document.createElement("span");
      kind.className = "search-item-kind";
      kind.textContent = "Погода";

      cityBtn.appendChild(title);
      cityBtn.appendChild(kind);
      cityBtn.addEventListener("click", () => {
        dropdown.classList.add("hidden");
        const input = document.getElementById("top-search-input");
        if (input) input.value = "";
        openCitySearchModal(query.trim());
      });
      dropdown.appendChild(cityBtn);
    }

    dropdown.classList.toggle("hidden", dropdown.children.length === 0);
  }

  function openCitySearchModal(prefill) {
    closeAllPopovers();
    openModal("city-modal");
    const input = document.getElementById("city-search-input");
    if (input) {
      input.value = prefill || "";
      window.setTimeout(() => input.focus(), 60);
      if (prefill && prefill.trim().length >= 2) {
        searchCitiesOpenMeteo(prefill);
      }
    }
  }

  /* ------------------------------------------------------------------------
     10. МОДАЛКИ, ПАНЕЛИ, ПОПОВЕРЫ И НАСТРОЙКИ
     ------------------------------------------------------------------------ */
  function openModal(id) {
    closeAllPopovers();
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("hidden");

    if (id === "settings-modal") {
      document.getElementById("dock-settings-btn")?.classList.add("active");
    }
    if (id === "newyear-modal") {
      updateNewYearCountdown();
      document.getElementById("dock-newyear-btn")?.classList.add("active");
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("hidden");

    if (id === "settings-modal") {
      document.getElementById("dock-settings-btn")?.classList.remove("active");
    }
    if (id === "newyear-modal") {
      document.getElementById("dock-newyear-btn")?.classList.remove("active");
    }
  }

  function toggleMusicDrawer(forceState) {
    const drawer = document.getElementById("music-drawer");
    const btn = document.getElementById("dock-music-btn");
    if (!drawer || !btn) return;

    const shouldOpen =
      typeof forceState === "boolean" ? forceState : drawer.classList.contains("hidden");
    drawer.classList.toggle("hidden", !shouldOpen);
    btn.classList.toggle("active", shouldOpen);
    btn.setAttribute("aria-expanded", String(shouldOpen));
  }

  function closeMobileNav() {
    const nav = document.getElementById("mobile-nav");
    const btn = document.getElementById("mobile-menu-btn");
    if (nav) nav.classList.add("hidden");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function closeAllPopovers() {
    const nyPop = document.getElementById("ny-quick-popover");
    const bellPop = document.getElementById("bell-popover");
    if (nyPop) nyPop.classList.add("hidden");
    if (bellPop) bellPop.classList.add("hidden");

    document.getElementById("quick-ny-btn")?.classList.remove("active");
    document.getElementById("quick-ny-btn")?.setAttribute("aria-expanded", "false");
    document.getElementById("quick-bell-btn")?.classList.remove("active");
    document.getElementById("quick-bell-btn")?.setAttribute("aria-expanded", "false");
  }

  function applySettingsUI() {
    document.body.setAttribute("data-dim", state.settings.dimLevel);

    document.querySelectorAll("[data-unit]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.unit === state.settings.unit);
    });
    document.querySelectorAll("[data-clock]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.clock === state.settings.clockFormat);
    });
    document.querySelectorAll("[data-dim]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.dim === state.settings.dimLevel);
    });

    const snowToggle = document.getElementById("settings-snow-toggle");
    if (snowToggle) snowToggle.checked = Boolean(state.settings.snowEnabled);

    setSnowEnabled(Boolean(state.settings.snowEnabled));
    renderWeatherUI();
    updateClock();
  }

  function updateSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    writeStorage(STORAGE_KEYS.settings, state.settings);
    applySettingsUI();
  }

  function cycleDimLevel() {
    const idx = DIM_LEVELS.indexOf(state.settings.dimLevel);
    const next = DIM_LEVELS[(idx + 1) % DIM_LEVELS.length];
    updateSettings({ dimLevel: next });
    const labels = {
      light: "Затемнение: светлый фон",
      normal: "Затемнение: стандартное",
      deep: "Затемнение: глубокая ночь",
    };
    showToast(labels[next]);
  }

  /* ------------------------------------------------------------------------
     11. СНЕГОПАД НА <CANVAS>
     ------------------------------------------------------------------------ */
  const snow = {
    canvas: null,
    ctx: null,
    flakes: [],
    rafId: null,
    running: false,
    width: 0,
    height: 0,
  };

  function resizeSnowCanvas() {
    if (!snow.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snow.width = window.innerWidth;
    snow.height = window.innerHeight;
    snow.canvas.width = Math.floor(snow.width * dpr);
    snow.canvas.height = Math.floor(snow.height * dpr);
    snow.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initFlakes() {
    const count = Math.min(72, Math.max(28, Math.round(window.innerWidth / 22)));
    snow.flakes = [];
    for (let i = 0; i < count; i += 1) {
      snow.flakes.push({
        x: Math.random() * snow.width,
        y: Math.random() * snow.height,
        r: Math.random() * 2.1 + 0.9,
        speedY: Math.random() * 0.65 + 0.25,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: Math.random() * 0.45 + 0.15,
        opacity: Math.random() * 0.48 + 0.22,
      });
    }
  }

  function renderSnowFrame() {
    if (!snow.running || !snow.ctx) return;
    const ctx = snow.ctx;
    ctx.clearRect(0, 0, snow.width, snow.height);

    for (let i = 0; i < snow.flakes.length; i += 1) {
      const f = snow.flakes[i];
      f.y += f.speedY;
      f.driftPhase += 0.01;
      f.x += Math.sin(f.driftPhase) * f.driftAmp;

      if (f.y > snow.height + 6) {
        f.y = -6;
        f.x = Math.random() * snow.width;
      }
      if (f.x > snow.width + 6) f.x = -6;
      if (f.x < -6) f.x = snow.width + 6;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 246, 255, ${f.opacity})`;
      ctx.fill();
    }

    snow.rafId = window.requestAnimationFrame(renderSnowFrame);
  }

  function setSnowEnabled(enabled) {
    if (!snow.canvas) return;
    if (enabled && !document.hidden) {
      if (!snow.running) {
        snow.running = true;
        resizeSnowCanvas();
        if (!snow.flakes.length) initFlakes();
        renderSnowFrame();
      }
    } else {
      snow.running = false;
      if (snow.rafId) {
        window.cancelAnimationFrame(snow.rafId);
        snow.rafId = null;
      }
      if (snow.ctx) {
        snow.ctx.clearRect(0, 0, snow.width, snow.height);
      }
    }
  }

  /* ------------------------------------------------------------------------
     12. ПРИВЯЗКА СОБЫТИЙ
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Навигация (десктоп и мобильное меню)
    document.querySelectorAll("[data-route]").forEach((el) => {
      if (el.tagName === "A") {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          navigateTo(el.dataset.route);
        });
      }
    });
    window.addEventListener("hashchange", () => navigateTo(resolveRouteFromHash(), false));

    // Мобильное меню
    const mobileMenuBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    mobileMenuBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = mobileNav.classList.contains("hidden");
      mobileNav.classList.toggle("hidden", !willOpen);
      mobileMenuBtn.setAttribute("aria-expanded", String(willOpen));
    });

    // Кнопки левого дока
    document.getElementById("dock-home-btn")?.addEventListener("click", () => navigateTo("home"));
    document.getElementById("dock-music-btn")?.addEventListener("click", () => toggleMusicDrawer());
    document.getElementById("dock-newyear-btn")?.addEventListener("click", () => openModal("newyear-modal"));
    document.getElementById("dock-settings-btn")?.addEventListener("click", () => openModal("settings-modal"));

    // Кнопка «Войти»
    document.getElementById("login-btn")?.addEventListener("click", () => openModal("login-modal"));
    document.getElementById("login-stub-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      closeModal("login-modal");
      showToast("Вы работаете в локальном режиме — синхронизация скоро появится.");
    });

    // Клик по городу на карточке погоды
    document.getElementById("weather-city-btn")?.addEventListener("click", () => openCitySearchModal(""));

    // 4 квадратные кнопки под карточкой погоды
    document.getElementById("quick-location-btn")?.addEventListener("click", () => {
      openCitySearchModal("");
    });

    document.getElementById("quick-ny-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const pop = document.getElementById("ny-quick-popover");
      const btn = e.currentTarget;
      const willOpen = pop.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        updateNewYearCountdown();
        pop.classList.remove("hidden");
        btn.classList.add("active");
        btn.setAttribute("aria-expanded", "true");
      }
    });

    document.getElementById("ny-open-full-btn")?.addEventListener("click", () => {
      openModal("newyear-modal");
    });

    document.getElementById("quick-bell-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const pop = document.getElementById("bell-popover");
      const btn = e.currentTarget;
      const willOpen = pop.classList.contains("hidden");
      closeAllPopovers();
      if (willOpen) {
        pop.classList.remove("hidden");
        btn.classList.add("active");
        btn.setAttribute("aria-expanded", "true");
      }
    });

    document.getElementById("quick-moon-btn")?.addEventListener("click", () => cycleDimLevel());

    // Закрытие модалок, панелей и поповеров
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll("[data-close-drawer]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.closeDrawer === "music-drawer") toggleMusicDrawer(false);
      });
    });
    document.querySelectorAll("[data-close-popover]").forEach((btn) => {
      btn.addEventListener("click", () => closeAllPopovers());
    });

    // Клик по затемнению вокруг модального окна
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    // Поиск в верхней капсуле
    const topSearchInput = document.getElementById("top-search-input");
    const topSearchBtn = document.getElementById("top-search-btn");
    const searchWrap = document.getElementById("search-wrap");
    const searchDropdown = document.getElementById("search-dropdown");

    topSearchInput?.addEventListener("focus", () => renderSearchDropdown(topSearchInput.value));
    topSearchInput?.addEventListener("input", () => renderSearchDropdown(topSearchInput.value));
    topSearchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const first = searchDropdown?.querySelector(".search-item");
        if (first) first.click();
      }
    });
    topSearchBtn?.addEventListener("click", () => {
      if (topSearchInput && topSearchInput.value.trim().length >= 2) {
        const first = searchDropdown?.querySelector(".search-item");
        if (first) first.click();
      } else {
        topSearchInput?.focus();
        renderSearchDropdown(topSearchInput?.value || "");
      }
    });

    // Поиск города в модальном окне
    const cityInput = document.getElementById("city-search-input");
    cityInput?.addEventListener("input", () => {
      window.clearTimeout(citySearchTimer);
      citySearchTimer = window.setTimeout(() => searchCitiesOpenMeteo(cityInput.value), 350);
    });
    document.getElementById("city-geo-btn")?.addEventListener("click", () => {
      detectLocation({ persist: true, showProgressToast: true, closeModalOnSuccess: true });
    });

    // Настройки
    document.getElementById("settings-change-city-btn")?.addEventListener("click", () => {
      closeModal("settings-modal");
      openCitySearchModal("");
    });
    document.querySelectorAll("[data-unit]").forEach((btn) => {
      btn.addEventListener("click", () => updateSettings({ unit: btn.dataset.unit }));
    });
    document.querySelectorAll("[data-clock]").forEach((btn) => {
      btn.addEventListener("click", () => updateSettings({ clockFormat: btn.dataset.clock }));
    });
    document.querySelectorAll("[data-dim]").forEach((btn) => {
      btn.addEventListener("click", () => updateSettings({ dimLevel: btn.dataset.dim }));
    });
    document.getElementById("settings-snow-toggle")?.addEventListener("change", (e) => {
      updateSettings({ snowEnabled: e.target.checked });
    });
    document.getElementById("settings-export-btn")?.addEventListener("click", () => {
      showToast("Экспорт настроек и расписания в JSON будет подключён на следующем этапе.");
    });
    document.getElementById("settings-import-btn")?.addEventListener("click", () => {
      showToast("Импорт резервной копии JSON будет подключён на следующем этапе.");
    });

    // Заглушка кнопки Play в плеере
    document.getElementById("player-play-btn")?.addEventListener("click", () => {
      showToast("Плеер SoundCloud с синхронизированными субтитрами пока в статусе каркаса.");
    });

    // Универсальные уведомления для кнопок-заглушек
    document.querySelectorAll("[data-stub-toast]").forEach((btn) => {
      btn.addEventListener("click", () => showToast(btn.dataset.stubToast));
    });

    // Закрытие открытых элементов при клике вне них
    document.addEventListener("click", (e) => {
      if (searchWrap && !searchWrap.contains(e.target)) {
        searchDropdown?.classList.add("hidden");
      }
      if (mobileNav && !mobileNav.contains(e.target) && e.target !== mobileMenuBtn) {
        closeMobileNav();
      }
      const insidePopover = e.target.closest?.(".mini-popover") || e.target.closest?.(".quick-btn");
      if (!insidePopover) {
        closeAllPopovers();
      }
    });

    // Горячие клавиши: / (поиск) и Esc (закрытие всего)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllPopovers();
        closeMobileNav();
        toggleMusicDrawer(false);
        searchDropdown?.classList.add("hidden");
        document.querySelectorAll(".modal-backdrop").forEach((m) => closeModal(m.id));
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        topSearchInput?.focus();
      }
    });

    // Экономия заряда батареи при сворачивании вкладки и адаптация canvas
    window.addEventListener("resize", () => {
      resizeSnowCanvas();
      initFlakes();
    });
    document.addEventListener("visibilitychange", () => {
      setSnowEnabled(Boolean(state.settings.snowEnabled));
    });
  }

  /* ------------------------------------------------------------------------
     13. ИНИЦИАЛИЗАЦИЯ
     ------------------------------------------------------------------------ */
  function init() {
    snow.canvas = document.getElementById("snow-canvas");
    if (snow.canvas) {
      snow.ctx = snow.canvas.getContext("2d");
      resizeSnowCanvas();
      initFlakes();
    }

    renderCityPresets();
    applySettingsUI();
    bindEvents();

    // Роут при загрузке
    navigateTo(resolveRouteFromHash(), false);

    // Мгновенно запускаем часы и таймер до Нового года
    updateClock();
    updateNewYearCountdown();
    window.setInterval(() => {
      updateClock();
      updateNewYearCountdown();
    }, 1000);

    // Подгружаем локальный кэш погоды, если он есть, чтобы карточка не пустовала
    const cacheAll = readStorage(STORAGE_KEYS.weatherCache, {});
    const initialCache = cacheAll[cityCoordKey(state.city.latitude, state.city.longitude)];
    if (initialCache) {
      state.weather = { ...initialCache, offline: false };
      renderWeatherUI();
    }

    // Приоритет определения города:
    // 1) сохранённый в localStorage -> сразу тянем погоду
    // 2) иначе пробуем geolocation -> при отказе или недоступности ставим Усть-Каменогорск
    if (state.hasSavedCity) {
      fetchWeatherForCity(state.city, true);
    } else {
      detectLocation({
        persist: false,
        showProgressToast: false,
        onUnavailable: () => {
          state.city = { ...DEFAULT_CITY };
          fetchWeatherForCity(state.city, true);
        },
        onError: () => {
          state.city = { ...DEFAULT_CITY };
          fetchWeatherForCity(state.city, true);
        },
      });
      // На время ожидания разрешения от пользователя подгрузим кэш/погоду Усть-Каменогорска
      fetchWeatherForCity(DEFAULT_CITY, true);
    }

    // Фоновое обновление погоды каждые 15 минут
    window.setInterval(() => fetchWeatherForCity(state.city, true), WEATHER_REFRESH_MS);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
