"use strict";

var catalog = [];
var signupStorageKey = "albertoSignups";
var contactStorageKey = "albertoContacts";
var watchPositionId = null;

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            "\"": "&quot;",
            "'": "&#39;"
        }[character];
    });
}

function showProducts(category) {
    var cards = document.querySelectorAll(".watch-card");
    for (var i = 0; i < cards.length; i++) {
        cards[i].style.display = category === "all" || cards[i].getAttribute("data-category") === category ? "" : "none";
    }
}

function setActiveFilterButton(category) {
    document.querySelectorAll("[data-filter]").forEach(function (filterButton) {
        var isMatch = filterButton.getAttribute("data-filter") === category;
        filterButton.classList.toggle("btn-dark", isMatch);
        filterButton.classList.toggle("btn-outline-dark", !isMatch);
        filterButton.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
    showProducts(category);
}

function showDetails(name, details, price, category) {
    document.getElementById("watchCategory").textContent = category || "";
    document.getElementById("watchName").textContent = name;
    document.getElementById("watchDetails").textContent = details;
    document.getElementById("watchPrice").textContent = price;
    bootstrap.Modal.getOrCreateInstance(document.getElementById("watchModal")).show();
}

function renderCatalog(products) {
    var grid = document.getElementById("watchGrid");
    grid.innerHTML = products.map(function (product) {
        return '<div class="col-md-6 col-lg-3 watch-card" data-category="' + escapeHtml(product.category) + '">' +
            '<article class="watch-card-inner d-flex flex-column">' +
            '<div class="watch-img-wrap">' +
            '<img src="' + escapeHtml(product.image) + '" class="watch-img" alt="' + escapeHtml(product.imageAlt) + '" loading="lazy">' +
            '</div>' +
            '<div class="card-body d-flex flex-column">' +
            '<div class="watch-category">' + escapeHtml(product.category) + '</div>' +
            '<h3>' + escapeHtml(product.name) + '</h3>' +
            '<p class="watch-description">' + escapeHtml(product.description) + '</p>' +
            '<div class="d-flex justify-content-between align-items-center mt-auto pt-2 border-top">' +
            '<strong class="watch-price">' + escapeHtml(product.price) + '</strong>' +
            '<button class="btn-discover" type="button" data-product-id="' + escapeHtml(product.id) + '">Details →</button>' +
            '</div></div></article></div>';
    }).join("");

    grid.querySelectorAll("[data-product-id]").forEach(function (button) {
        button.addEventListener("click", function () {
            var product = products.find(function (item) {
                return item.id === button.getAttribute("data-product-id");
            });
            if (product) {
                showDetails(product.name, product.details, product.price, product.category);
            }
        });
    });
}

function loadCatalog() {
    fetch("assests/data/watches.json")
        .then(function (response) {
            if (!response.ok) {
                throw new Error("Catalog request failed.");
            }
            return response.json();
        })
        .then(function (data) {
            if (Array.isArray(data.products) && data.products.length > 0) {
                catalog = data.products;
                renderCatalog(catalog);
            }
        })
        .catch(function () {
            // Keep built-in HTML cards when watches.json is unavailable
        });
}

function showTime() {
    var now = new Date();
    var formatted = new Intl.DateTimeFormat("en-PK", {
        timeZone: "Asia/Karachi",
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    }).format(now);
    document.getElementById("dateTime").textContent = formatted + " PKT";
}

function updateVisitorCount() {
    try {
        var count = Number(localStorage.getItem("visitorCount") || 0) + 1;
        localStorage.setItem("visitorCount", String(count));
        document.getElementById("visitorCount").textContent = String(count);
    } catch (error) {
        document.getElementById("visitorCount").textContent = "1";
    }
}

function updateSignupButton() {
    try {
        var signups = JSON.parse(localStorage.getItem(signupStorageKey) || "[]");
        if (signups.length > 0) {
            document.getElementById("signupNavButton").textContent = "Welcome, " + signups[signups.length - 1].name.split(/\s+/)[0];
        }
    } catch (error) {
        // Ignore storage errors
    }
}

/* Render Saved Contact Form Submissions from localStorage */
function renderSavedContacts() {
    var listEl = document.getElementById("savedContactsList");
    var countEl = document.getElementById("savedContactCount");
    var clearBtn = document.getElementById("clearContactsBtn");

    try {
        var contacts = JSON.parse(localStorage.getItem(contactStorageKey) || "[]");
        countEl.textContent = String(contacts.length);

        if (contacts.length === 0) {
            clearBtn.hidden = true;
            listEl.innerHTML = "No messages saved in this browser yet.";
            return;
        }

        clearBtn.hidden = false;
        var recent = contacts.slice(-3).reverse();
        listEl.innerHTML = recent.map(function (entry) {
            var dateLabel = new Date(entry.createdAt).toLocaleDateString("en-PK", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });
            return '<div class="saved-enquiry-item">' +
                '<div class="d-flex justify-content-between text-dark fw-semibold">' +
                '<span>' + escapeHtml(entry.name) + ' · ' + escapeHtml(entry.subject) + '</span>' +
                '<span class="text-muted fw-normal">' + escapeHtml(dateLabel) + '</span>' +
                '</div>' +
                '<div class="text-truncate text-muted mt-1">' + escapeHtml(entry.message) + '</div>' +
                '</div>';
        }).join("");
    } catch (error) {
        listEl.textContent = "Unable to read local message history.";
    }
}

/* Ask User Permission & Update Bottom Ticker with Live Location, Latitude, and Longitude */
function requestUserLocation() {
    var locEls = document.querySelectorAll(".js-ticker-location");
    var latEls = document.querySelectorAll(".js-ticker-lat");
    var lngEls = document.querySelectorAll(".js-ticker-lng");
    var btnLabel = document.getElementById("tickerBtnLabel");

    function updateDisplay(locationText, latStr, lngStr) {
        locEls.forEach(function (el) { el.textContent = locationText; });
        latEls.forEach(function (el) { el.textContent = latStr; });
        lngEls.forEach(function (el) { el.textContent = lngStr; });
    }

    if (!("geolocation" in navigator)) {
        btnLabel.textContent = "Unsupported";
        updateDisplay("Geolocation not supported", "N/A", "N/A");
        return;
    }

    btnLabel.textContent = "Asking…";
    updateDisplay("Requesting location permission…", "Pending…", "Pending…");

    if (watchPositionId !== null) {
        navigator.geolocation.clearWatch(watchPositionId);
    }

    watchPositionId = navigator.geolocation.watchPosition(
        function (position) {
            var lat = position.coords.latitude;
            var lng = position.coords.longitude;
            var latDir = lat >= 0 ? "N" : "S";
            var lngDir = lng >= 0 ? "E" : "W";
            var latStr = Math.abs(lat).toFixed(5) + "° " + latDir + " (" + lat.toFixed(5) + ")";
            var lngStr = Math.abs(lng).toFixed(5) + "° " + lngDir + " (" + lng.toFixed(5) + ")";

            btnLabel.textContent = "Live GPS";
            updateDisplay("GPS Located", latStr, lngStr);

            fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" + lat + "&lon=" + lng)
                .then(function (res) { return res.json(); })
                .then(function (data) {
                    if (data && data.address) {
                        var area = data.address.suburb || data.address.neighbourhood || data.address.road || "";
                        var city = data.address.city || data.address.town || data.address.state || "";
                        var country = data.address.country || "";
                        var parts = [area, city, country].filter(Boolean);
                        if (parts.length > 0) {
                            updateDisplay(parts.join(", "), latStr, lngStr);
                        }
                    }
                })
                .catch(function () {
                    // Keep "GPS Located" with exact lat/lng if offline
                });
        },
        function (error) {
            if (error.code === error.PERMISSION_DENIED) {
                btnLabel.textContent = "Allow GPS";
                updateDisplay("Permission denied — click 'Allow GPS' to retry", "Blocked", "Blocked");
            } else if (error.code === error.POSITION_UNAVAILABLE) {
                btnLabel.textContent = "Retry GPS";
                updateDisplay("Location unavailable", "N/A", "N/A");
            } else {
                btnLabel.textContent = "Retry GPS";
                updateDisplay("Location request timed out", "N/A", "N/A");
            }
        },
        {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 0
        }
    );
}

// Event Listeners
document.addEventListener("DOMContentLoaded", function () {
    // Built-in card detail triggers
    document.querySelectorAll("[data-watch-details]").forEach(function (button) {
        button.addEventListener("click", function () {
            var info = JSON.parse(button.getAttribute("data-watch-details"));
            showDetails(info.name, info.details, info.price, info.category);
        });
    });

    // Category filter click handlers
    document.querySelectorAll("[data-filter]").forEach(function (button) {
        button.addEventListener("click", function () {
            setActiveFilterButton(button.getAttribute("data-filter"));
        });
    });

    // Sitemap collection filter links
    document.querySelectorAll("[data-sitemap-filter]").forEach(function (link) {
        link.addEventListener("click", function () {
            setActiveFilterButton(link.getAttribute("data-sitemap-filter"));
        });
    });

    // Contact Form Submission (Saves to localStorage)
    document.getElementById("contactForm").addEventListener("submit", function (event) {
        event.preventDefault();
        var form = event.currentTarget;
        var status = document.getElementById("contactStatus");

        if (!form.reportValidity()) {
            return;
        }

        var entry = {
            id: "msg_" + Date.now(),
            name: form.elements.namedItem("name").value.trim(),
            email: form.elements.namedItem("email").value.trim().toLowerCase(),
            phone: form.elements.namedItem("phone").value.trim(),
            subject: form.elements.namedItem("subject").value,
            message: form.elements.namedItem("message").value.trim(),
            createdAt: new Date().toISOString()
        };

        try {
            var existing = JSON.parse(localStorage.getItem(contactStorageKey) || "[]");
            existing.push(entry);
            localStorage.setItem(contactStorageKey, JSON.stringify(existing));

            status.className = "small mb-2 text-success fw-semibold";
            status.textContent = "Thank you, " + entry.name + ". Your enquiry has been saved and our Karachi team will respond shortly.";
            form.reset();
            renderSavedContacts();
        } catch (error) {
            status.className = "small mb-2 text-danger";
            status.textContent = "Unable to save your message in this browser.";
        }
    });

    // Clear saved contact history button
    document.getElementById("clearContactsBtn").addEventListener("click", function () {
        localStorage.removeItem(contactStorageKey);
        renderSavedContacts();
    });

    // Sign-up modal submission
    document.getElementById("signupForm").addEventListener("submit", function (event) {
        event.preventDefault();
        var form = event.currentTarget;
        var status = document.getElementById("signupStatus");
        if (!form.reportValidity()) {
            return;
        }

        var signup = {
            name: form.elements.namedItem("name").value.trim(),
            email: form.elements.namedItem("email").value.trim().toLowerCase(),
            phone: form.elements.namedItem("phone").value.trim(),
            createdAt: new Date().toISOString()
        };

        try {
            var signups = JSON.parse(localStorage.getItem(signupStorageKey) || "[]");
            signups.push(signup);
            localStorage.setItem(signupStorageKey, JSON.stringify(signups));
            status.className = "small mb-3 text-success fw-semibold";
            status.textContent = "Thank you, " + signup.name + ". You're on the Alberto list.";
            updateSignupButton();
            form.reset();
        } catch (error) {
            status.className = "small mb-3 text-danger";
            status.textContent = "Could not save your details in this browser.";
        }
    });

    // Bottom ticker manual GPS trigger
    document.getElementById("requestLocationBtn").addEventListener("click", requestUserLocation);

    // Initialize state
    document.getElementById("currentYear").textContent = new Date().getFullYear();
    showTime();
    setInterval(showTime, 1000);
    updateVisitorCount();
    updateSignupButton();
    renderSavedContacts();
    loadCatalog();
    requestUserLocation();
});