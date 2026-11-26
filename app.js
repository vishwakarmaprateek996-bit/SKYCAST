const API_BASE = "https://api.open-meteo.com/v1/forecast";
const GEO_BASE = "https://geocoding-api.open-meteo.com/v1/search";

const elements = {
  form: document.querySelector("#search-form"),
  search: document.querySelector("#city-search"),
  location: document.querySelector("#location-button"),
  status: document.querySelector("#status-message"),
  city: document.querySelector("#city-name"),
  date: document.querySelector("#current-date"),
  icon: document.querySelector("#current-icon"),
  temperature: document.querySelector("#current-temperature"),
  condition: document.querySelector("#current-condition"),
  high: document.querySelector("#today-high"),
  low: document.querySelector("#today-low"),
  tip: document.querySelector("#weather-tip"),
  humidity: document.querySelector("#humidity"),
  wind: document.querySelector("#wind-speed"),
  feels: document.querySelector("#feels-like"),
  visibility: document.querySelector("#visibility"),
  hourly: document.querySelector("#hourly-forecast"),
  daily: document.querySelector("#daily-forecast"),
};

let unit = "c";
let weatherData = null;
let currentPlace = null;

const weatherDescriptions = {
  0: ["Clear sky", "☀️"],
  1: ["Mostly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Foggy", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm & hail", "⛈️"],
  99: ["Thunderstorm & hail", "⛈️"],
};

function descriptionFor(code) {
  return weatherDescriptions[code] || ["Variable conditions", "🌤️"];
}

function toFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

function formatTemperature(value, withUnit = true) {
  if (!Number.isFinite(value)) return "--°";
  const converted = unit === "f" ? toFahrenheit(value) : value;
  return `${Math.round(converted)}${withUnit ? "°" : ""}`;
}

function formatHour(dateString) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(dateString));
}

function formatDay(dateString, index) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${dateString}T12:00:00`));
}

function setStatus(message = "") {
  elements.status.textContent = message;
}

async function fetchWeather(place) {
  setStatus("");
  elements.city.textContent = place.name;
  elements.condition.textContent = "Getting the latest forecast...";
  currentPlace = place;

  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,visibility",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7",
  });

  try {
    const response = await fetch(`${API_BASE}?${params}`);
    if (!response.ok) throw new Error("Weather service is unavailable. Please try again.");
    weatherData = await response.json();
    renderWeather();
  } catch (error) {
    elements.condition.textContent = "Forecast unavailable";
    setStatus(error instanceof Error ? error.message : "Could not load weather. Please try again.");
  }
}

async function searchCity(query) {
  const city = query.trim();
  if (!city) {
    setStatus("Enter a city name to search.");
    elements.search.focus();
    return;
  }

  setStatus("");
  try {
    const params = new URLSearchParams({ name: city, count: "1", language: "en", format: "json" });
    const response = await fetch(`${GEO_BASE}?${params}`);
    if (!response.ok) throw new Error("City search is unavailable. Please try again.");
    const result = await response.json();
    if (!result.results?.length) {
      setStatus(`We couldn't find "${city}". Try another city name.`);
      return;
    }

    const match = result.results[0];
    const place = {
      name: match.name,
      region: match.admin1,
      country: match.country,
      latitude: match.latitude,
      longitude: match.longitude,
      timezone: match.timezone,
    };
    elements.search.value = "";
    await fetchWeather(place);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "City search failed. Please try again.");
  }
}

function renderWeather() {
  if (!weatherData || !currentPlace) return;
  const { current, daily, hourly } = weatherData;
  const [condition, icon] = descriptionFor(current.weather_code);
  const placeParts = [currentPlace.name, currentPlace.region, currentPlace.country].filter(Boolean);

  elements.city.textContent = placeParts.join(", ");
  elements.date.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: currentPlace.timezone,
  }).format(new Date(current.time));
  elements.icon.textContent = icon;
  elements.temperature.innerHTML = `${formatTemperature(current.temperature_2m, false)}<span>°</span>`;
  elements.condition.textContent = condition;
  elements.high.textContent = formatTemperature(daily.temperature_2m_max[0]);
  elements.low.textContent = formatTemperature(daily.temperature_2m_min[0]);
  elements.humidity.textContent = `${current.relative_humidity_2m}%`;
  elements.wind.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  elements.feels.textContent = formatTemperature(current.apparent_temperature);
  elements.visibility.textContent = `${(current.visibility / 1000).toFixed(1)} km`;

  if (current.weather_code === 0 || current.weather_code === 1) {
    elements.tip.textContent = "It's a lovely day to get outside and enjoy the sunshine.";
  } else if (current.precipitation > 0) {
    elements.tip.textContent = "Rain is falling nearby — you might want to grab an umbrella.";
  } else if (current.wind_speed_10m >= 30) {
    elements.tip.textContent = "It's breezy out there. A light layer might come in handy.";
  } else {
    elements.tip.textContent = `Look outside for ${condition.toLowerCase()} skies today.`;
  }

  renderHourly(hourly, current.time);
  renderDaily(daily);
}

function renderHourly(hourly, currentTime) {
  const startIndex = Math.max(0, hourly.time.findIndex((time) => time >= currentTime));
  const items = hourly.time.slice(startIndex, startIndex + 6);
  elements.hourly.innerHTML = items.map((time, offset) => {
    const index = startIndex + offset;
    const [, icon] = descriptionFor(hourly.weather_code[index]);
    const label = index === startIndex ? "Now" : formatHour(time);
    return `<div class="hourly-item">
      <span class="hour-time">${label}</span>
      <span class="hour-icon" aria-hidden="true">${icon}</span>
      <span class="hour-temp">${formatTemperature(hourly.temperature_2m[index])}</span>
    </div>`;
  }).join("");
}

function renderDaily(daily) {
  const min = Math.min(...daily.temperature_2m_min);
  const max = Math.max(...daily.temperature_2m_max);
  const spread = Math.max(1, max - min);
  elements.daily.innerHTML = daily.time.map((date, index) => {
    const [, icon] = descriptionFor(daily.weather_code[index]);
    const low = daily.temperature_2m_min[index];
    const high = daily.temperature_2m_max[index];
    const left = ((low - min) / spread) * 70;
    const width = Math.max(20, ((high - low) / spread) * 70);
    const rain = daily.precipitation_probability_max[index];
    const rainMarkup = rain >= 20 ? `<span class="rain-chance" title="Chance of precipitation">☂ ${rain}%</span>` : '<span class="rain-chance"></span>';
    return `<div class="daily-item">
      <span class="daily-day">${formatDay(date, index)}</span>
      <span class="daily-icon" aria-hidden="true">${icon}</span>
      ${rainMarkup}
      <span class="daily-range" aria-label="Low to high temperature range"><span class="daily-range-fill" style="margin-left:${left}%;width:${width}%"></span></span>
      <span class="daily-high">${formatTemperature(high)} <span class="daily-low">${formatTemperature(low)}</span></span>
    </div>`;
  }).join("");
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  searchCity(elements.search.value);
});

document.querySelectorAll(".unit-button").forEach((button) => {
  button.addEventListener("click", () => {
    unit = button.dataset.unit;
    document.querySelectorAll(".unit-button").forEach((option) => {
      const selected = option === button;
      option.classList.toggle("active", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    renderWeather();
  });
});

elements.location.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Your browser doesn't support location access. Search for a city instead.");
    return;
  }
  setStatus("Finding your location...");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => fetchWeather({
      name: "Your location",
      latitude: coords.latitude,
      longitude: coords.longitude,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? "Location access was denied. Allow location access or search for a city."
        : "Couldn't find your location. Please try searching for a city.";
      setStatus(message);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
  );
});

searchCity("London");
