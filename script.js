const requestForm = document.getElementById("requestForm");
const requestList = document.getElementById("requestList");
const message = document.getElementById("message");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const resultCount = document.getElementById("resultCount");
const detailsPanel = document.getElementById("details");
const detailStatus = document.getElementById("detailStatus");

let selectedReference = null;

const STORAGE_KEY = "studentHelpDeskRequests";

function getRequests() {
    try {
        const savedData = localStorage.getItem(STORAGE_KEY);
        const requests = savedData ? JSON.parse(savedData) : [];

        return Array.isArray(requests) ? requests : [];
    } catch (error) {
        console.error("Unable to read saved requests:", error);
        return [];
    }
}

function saveRequests(requests) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
        return true;
    } catch (error) {
        console.error("Unable to save requests:", error);
        return false;
    }
}

function generateReferenceNumber() {
    return "SH-" + Date.now().toString(36).toUpperCase()
        + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function getFilteredRequests(requests) {
    const term = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    return requests.filter(function(request) {
        const matchesSearch = !term
            || String(request.reference).toLowerCase().includes(term)
            || String(request.category).toLowerCase().includes(term);
        const matchesStatus = !status || request.status === status;

        return matchesSearch && matchesStatus;
    });
}

function formatDate(isoString) {
    const date = new Date(isoString);

    if (!isoString || isNaN(date)) {
        return "Not recorded";
    }

    return date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function displayRequests() {
    const requests = getRequests();
    const visible = getFilteredRequests(requests);

    requestList.replaceChildren();

    if (requests.length === 0) {
        resultCount.textContent = "";
    } else {
        resultCount.textContent = "Showing " + visible.length
            + " of " + requests.length + " request"
            + (requests.length === 1 ? "" : "s") + ".";
    }

    if (visible.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = requests.length === 0
            ? "No requests have been submitted yet."
            : "No requests match your search or filter.";

        row.appendChild(cell);
        requestList.appendChild(row);
        return;
    }

    visible.forEach(function(request) {
        const row = document.createElement("tr");

        if (request.reference === selectedReference) {
            row.className = "selected";
        }

        const values = [
            request.reference,
            request.studentName,
            request.category,
            request.priority,
            request.status
        ];

        values.forEach(function(value) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const viewButton = document.createElement("button");

        viewButton.type = "button";
        viewButton.className = "link";
        viewButton.textContent = "View";
        viewButton.setAttribute("aria-label",
            "View details for " + request.reference);
        viewButton.addEventListener("click", function() {
            showDetails(request.reference);
        });

        actionCell.appendChild(viewButton);
        row.appendChild(actionCell);
        requestList.appendChild(row);
    });
}

function showDetails(reference) {
    const request = getRequests().find(function(item) {
        return item.reference === reference;
    });

    if (!request) {
        return;
    }

    selectedReference = reference;

    document.getElementById("detailReference").textContent = request.reference;
    document.getElementById("detailStudent").textContent = request.studentName;
    document.getElementById("detailWeather").textContent =
        request.weather || "Not recorded";
    document.getElementById("detailLocation").textContent =
        request.location || "Not recorded";
    document.getElementById("detailDate").textContent =
        formatDate(request.submittedAt);
    document.getElementById("detailDescription").textContent =
        request.description || "Not recorded";
    detailStatus.value = request.status;

    detailsPanel.hidden = false;
    detailsPanel.focus();
    displayRequests();
}

function hideDetails() {
    selectedReference = null;
    detailsPanel.hidden = true;
    displayRequests();
}

detailStatus.addEventListener("change", function() {
    const requests = getRequests();
    const request = requests.find(function(item) {
        return item.reference === selectedReference;
    });

    if (!request) {
        return;
    }

    request.status = detailStatus.value;

    if (!saveRequests(requests)) {
        message.textContent =
            "Unable to update the status. Check browser storage settings.";
        return;
    }

    displayRequests();
});

document.getElementById("closeDetails")
    .addEventListener("click", hideDetails);
searchInput.addEventListener("input", displayRequests);
statusFilter.addEventListener("change", displayRequests);

requestForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const studentName = document.getElementById("studentName")
        .value.trim();
    const category = document.getElementById("category").value;
    const priority = document.getElementById("priority").value;
    const location = document.getElementById("location")
        .value.trim();
    const description = document.getElementById("description")
        .value.trim();

    if (!studentName || !category || !priority ||
        !location || !description) {
        message.textContent = "Please complete all required fields.";
        return;
    }

    const request = {
        reference: generateReferenceNumber(),
        studentName: studentName,
        weather: getWeatherSnapshot(),
        category: category,
        priority: priority,
        location: location,
        description: description,
        status: "Pending",
        submittedAt: new Date().toISOString()
    };

    const requests = getRequests();
    requests.unshift(request);

    if (!saveRequests(requests)) {
        message.textContent =
            "Unable to save the request. Check browser storage settings.";
        return;
    }

    requestForm.reset();
    message.textContent =
        "Request submitted successfully! Reference number: "
        + request.reference;
    displayRequests();
});

requestForm.addEventListener("reset", function() {
    message.textContent = "";
});

// ---------------------------------------------------------------
// Weather (Open-Meteo API, no API key needed)
// ---------------------------------------------------------------
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_PLACE = {
    name: "Davao City",
    latitude: 7.1907,
    longitude: 125.4553
};
const REFRESH_MINUTES = 10;

const WEATHER_CODES = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Freezing fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Freezing drizzle", 57: "Freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Freezing rain", 67: "Freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Light showers", 81: "Showers", 82: "Violent showers",
    85: "Snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail",
    99: "Thunderstorm with hail"
};

const weatherArea = document.getElementById("weather");
let currentPlace = DEFAULT_PLACE;
let currentWeather = null;

function describeWeatherCode(code) {
    return WEATHER_CODES[code] || "Unknown conditions";
}

function renderWeatherMessage(text) {
    weatherArea.replaceChildren();

    const note = document.createElement("span");
    note.textContent = text;
    weatherArea.appendChild(note);
}

function renderWeather() {
    weatherArea.replaceChildren();

    const place = document.createElement("span");
    place.textContent = currentPlace.name;
    weatherArea.appendChild(place);

    const temp = document.createElement("strong");
    temp.textContent = Math.round(currentWeather.temperature) + "\u00B0C";
    weatherArea.appendChild(temp);

    const details = document.createElement("span");
    details.textContent = currentWeather.description
        + ", humidity " + currentWeather.humidity + "%"
        + ", wind " + Math.round(currentWeather.wind) + " km/h";
    weatherArea.appendChild(details);

    const locateButton = document.createElement("button");
    locateButton.type = "button";
    locateButton.textContent = "Use my location";
    locateButton.addEventListener("click", useMyLocation);
    weatherArea.appendChild(locateButton);
}

async function loadWeather(place) {
    currentPlace = place;
    renderWeatherMessage("Loading weather...");

    const params = new URLSearchParams({
        latitude: place.latitude,
        longitude: place.longitude,
        current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",
        timezone: "auto"
    });

    try {
        const response = await fetch(WEATHER_URL + "?" + params);

        if (!response.ok) {
            throw new Error("Weather service returned " + response.status);
        }

        const data = await response.json();
        const current = data.current;

        if (!current) {
            throw new Error("Weather data is missing.");
        }

        currentWeather = {
            temperature: current.temperature_2m,
            humidity: current.relative_humidity_2m,
            wind: current.wind_speed_10m,
            description: describeWeatherCode(current.weather_code)
        };

        renderWeather();
    } catch (error) {
        console.error("Unable to load weather:", error);
        currentWeather = null;
        renderWeatherMessage(
            "Weather is unavailable. Check your internet connection.");
    }
}

function useMyLocation() {
    if (!navigator.geolocation) {
        renderWeatherMessage("This browser does not support location access.");
        return;
    }

    renderWeatherMessage("Finding your location...");

    navigator.geolocation.getCurrentPosition(
        function(position) {
            loadWeather({
                name: "Your location",
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            });
        },
        function() {
            renderWeatherMessage(
                "Location access was blocked. Showing " + DEFAULT_PLACE.name
                + " instead.");
            setTimeout(function() {
                loadWeather(DEFAULT_PLACE);
            }, 2500);
        }
    );
}

function getWeatherSnapshot() {
    if (!currentWeather) {
        return "";
    }

    return Math.round(currentWeather.temperature) + "\u00B0C, "
        + currentWeather.description + " (" + currentPlace.name + ")";
}

loadWeather(DEFAULT_PLACE);
setInterval(function() {
    loadWeather(currentPlace);
}, REFRESH_MINUTES * 60 * 1000);

// ---------------------------------------------------------------
// Light / dark theme
// ---------------------------------------------------------------
const THEME_KEY = "studentHelpDeskTheme";
const themeToggle = document.getElementById("themeToggle");
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

function getSavedTheme() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        return saved === "dark" || saved === "light" ? saved : null;
    } catch (error) {
        return null;
    }
}

function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const label = theme === "dark"
        ? "Switch to light mode"
        : "Switch to dark mode";

    themeToggle.setAttribute("aria-label", label);
    themeToggle.title = label;
}

themeToggle.addEventListener("click", function() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";

    applyTheme(next);

    try {
        localStorage.setItem(THEME_KEY, next);
    } catch (error) {
        console.error("Unable to save theme preference:", error);
    }
});

// Follow the device setting until the user picks a theme themselves.
darkQuery.addEventListener("change", function(event) {
    if (!getSavedTheme()) {
        applyTheme(event.matches ? "dark" : "light");
    }
});

applyTheme(document.documentElement.getAttribute("data-theme") || "light");

displayRequests();