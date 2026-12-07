(() => {
  "use strict";

  const UNITS = ["C", "F", "K"];
  const UNIT_NAMES = { C: "Celsius", F: "Fahrenheit", K: "Kelvin" };
  const UNIT_SYMBOLS = { C: "°C", F: "°F", K: "K" };
  const ABSOLUTE_ZERO = { C: -273.15, F: -459.67, K: 0 };
  const NUMBER_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const MAX_HISTORY = 5;

  const form = document.querySelector("#converter-form");
  const temperatureInput = document.querySelector("#temperature-input");
  const unitSelect = document.querySelector("#input-unit");
  const clearInputButton = document.querySelector("#clear-input");
  const validationMessage = document.querySelector("#validation-message");
  const validationText = document.querySelector("#validation-text");
  const resultsSection = document.querySelector("#results-section");
  const resultSourceNote = document.querySelector("#result-source-note");
  const copyAnnouncement = document.querySelector("#copy-announcement");
  const historyList = document.querySelector("#history-list");
  const historyEmpty = document.querySelector("#history-empty");
  const clearHistoryButton = document.querySelector("#clear-history");

  const state = {
    inputTouched: false,
    currentConversion: null,
    history: []
  };

  function celsiusToFahrenheit(celsius) {
    return (celsius * 9 / 5) + 32;
  }

  function celsiusToKelvin(celsius) {
    return celsius + 273.15;
  }

  function fahrenheitToCelsius(fahrenheit) {
    return (fahrenheit - 32) * 5 / 9;
  }

  function fahrenheitToKelvin(fahrenheit) {
    return fahrenheitToCelsius(fahrenheit) + 273.15;
  }

  function kelvinToCelsius(kelvin) {
    return kelvin - 273.15;
  }

  function kelvinToFahrenheit(kelvin) {
    return celsiusToFahrenheit(kelvinToCelsius(kelvin));
  }

  function formatTemperature(value) {
    const roundedToZero = Math.abs(value) < 0.0005 ? 0 : value;
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: false
    }).format(roundedToZero);
  }

  function showValidation(message) {
    validationText.textContent = message;
    validationMessage.hidden = !message;
    temperatureInput.setAttribute("aria-invalid", String(Boolean(message)));
  }

  function validateInput(showEmptyMessage) {
    const rawValue = temperatureInput.value.trim();

    if (!rawValue) {
      showValidation(showEmptyMessage ? "Enter a temperature to convert." : "");
      return null;
    }

    if (!NUMBER_PATTERN.test(rawValue)) {
      showValidation("Enter a valid number using digits and an optional decimal.");
      return null;
    }

    const value = Number(rawValue);
    if (!Number.isFinite(value)) {
      showValidation("Enter a finite temperature value.");
      return null;
    }

    const unit = unitSelect.value;
    if (value < ABSOLUTE_ZERO[unit]) {
      showValidation("Temperature cannot be lower than absolute zero.");
      return null;
    }

    showValidation("");
    return { value, unit };
  }

  function convertTemperature(value, inputUnit) {
    let celsius;
    let fahrenheit;
    let kelvin;

    switch (inputUnit) {
      case "C":
        celsius = value;
        fahrenheit = celsiusToFahrenheit(value);
        kelvin = celsiusToKelvin(value);
        break;
      case "F":
        celsius = fahrenheitToCelsius(value);
        fahrenheit = value;
        kelvin = fahrenheitToKelvin(value);
        break;
      case "K":
        celsius = kelvinToCelsius(value);
        fahrenheit = kelvinToFahrenheit(value);
        kelvin = value;
        break;
      default:
        throw new RangeError(`Unsupported temperature unit: ${inputUnit}`);
    }

    if (Math.abs(kelvin) < 1e-10) {
      celsius = ABSOLUTE_ZERO.C;
      fahrenheit = ABSOLUTE_ZERO.F;
      kelvin = ABSOLUTE_ZERO.K;
    }

    return { C: celsius, F: fahrenheit, K: kelvin };
  }

  function hideResults() {
    resultsSection.hidden = true;
    state.currentConversion = null;
    copyAnnouncement.textContent = "";
  }

  function displayResults(values, inputValue, inputUnit) {
    document.querySelectorAll("[data-result-card]").forEach((card) => {
      const unit = card.dataset.resultCard;
      const isSource = unit === inputUnit;
      card.classList.toggle("is-source", isSource);
      card.setAttribute("aria-label", `${UNIT_NAMES[unit]}${isSource ? ", selected input unit" : ""}`);
      card.querySelector("[data-result-value]").textContent = formatTemperature(values[unit]);
      card.querySelector(".source-badge").hidden = !isSource;
    });

    resultSourceNote.textContent = `Input: ${formatTemperature(inputValue)} ${UNIT_SYMBOLS[inputUnit]}`;
    state.currentConversion = { values, inputValue, inputUnit };
    resultsSection.hidden = false;
  }

  function addToHistory(conversion) {
    state.history.unshift({
      ...conversion,
      time: new Date()
    });
    state.history = state.history.slice(0, MAX_HISTORY);
    renderHistory();
  }

  function renderHistory() {
    historyList.replaceChildren();
    historyEmpty.hidden = state.history.length > 0;
    clearHistoryButton.disabled = state.history.length === 0;

    state.history.forEach((entry) => {
      const item = document.createElement("li");
      item.className = "history-entry";

      const topLine = document.createElement("div");
      topLine.className = "history-entry-top";

      const original = document.createElement("strong");
      original.textContent = `${formatTemperature(entry.inputValue)} ${UNIT_SYMBOLS[entry.inputUnit]}`;

      const time = document.createElement("time");
      time.dateTime = entry.time.toISOString();
      time.textContent = new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit"
      }).format(entry.time);

      const converted = document.createElement("p");
      converted.textContent = UNITS
        .map((unit) => `${UNIT_NAMES[unit]} ${formatTemperature(entry.values[unit])} ${UNIT_SYMBOLS[unit]}`)
        .join(" · ");

      topLine.append(original, time);
      item.append(topLine, converted);
      historyList.append(item);
    });
  }

  function onInputChanged() {
    state.inputTouched = true;
    hideResults();
    validateInput(true);
    clearInputButton.disabled = temperatureInput.value.length === 0;
  }

  function clearConverter(resetUnit = false) {
    temperatureInput.value = "";
    if (resetUnit) unitSelect.value = "C";
    state.inputTouched = false;
    hideResults();
    showValidation("");
    clearInputButton.disabled = true;
    temperatureInput.focus();
  }

  function copyWithFallback(text) {
    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = text;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    temporaryInput.select();

    let copied = false;
    try {
      copied = typeof document.execCommand === "function" && document.execCommand("copy");
    } finally {
      temporaryInput.remove();
    }

    if (!copied) throw new Error("The browser could not copy the result.");
  }

  async function copyText(text) {
    if (!navigator.clipboard || !window.isSecureContext) {
      copyWithFallback(text);
      return;
    }

    let timeoutId;
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise((_, reject) => {
          timeoutId = window.setTimeout(() => reject(new Error("Clipboard access timed out.")), 1200);
        })
      ]);
    } catch {
      copyWithFallback(text);
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
    }
  }

  async function copyResult(unit) {
    if (!state.currentConversion) return;

    const text = `${UNIT_NAMES[unit]}: ${formatTemperature(state.currentConversion.values[unit])} ${UNIT_SYMBOLS[unit]}`;
    copyAnnouncement.textContent = "Copying result…";
    try {
      await copyText(text);
      copyAnnouncement.textContent = `${UNIT_NAMES[unit]} result copied.`;
    } catch {
      copyAnnouncement.textContent = "Copy was unavailable. Select the result and copy it manually.";
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = validateInput(true);
    if (!input) {
      hideResults();
      return;
    }

    const values = convertTemperature(input.value, input.unit);
    displayResults(values, input.value, input.unit);
    addToHistory({ values, inputValue: input.value, inputUnit: input.unit });
  });

  temperatureInput.addEventListener("input", onInputChanged);
  unitSelect.addEventListener("change", () => {
    hideResults();
    validateInput(state.inputTouched);
  });

  clearInputButton.addEventListener("click", () => clearConverter());
  document.querySelector("#reset-button").addEventListener("click", () => clearConverter(true));
  document.querySelector("#cycle-unit").addEventListener("click", () => {
    const currentIndex = UNITS.indexOf(unitSelect.value);
    unitSelect.value = UNITS[(currentIndex + 1) % UNITS.length];
    hideResults();
    validateInput(state.inputTouched);
  });

  document.querySelectorAll("[data-example-value]").forEach((button) => {
    button.addEventListener("click", () => {
      temperatureInput.value = button.dataset.exampleValue;
      unitSelect.value = "C";
      state.inputTouched = true;
      hideResults();
      validateInput(true);
      clearInputButton.disabled = false;
      temperatureInput.focus();
    });
  });

  document.querySelectorAll("[data-copy-unit]").forEach((button) => {
    button.addEventListener("click", () => copyResult(button.dataset.copyUnit));
  });

  clearHistoryButton.addEventListener("click", () => {
    state.history = [];
    renderHistory();
  });

  showValidation("");
  renderHistory();
})();
