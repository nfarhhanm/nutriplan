const WATER_STORAGE_KEY = "nutriplan_water_glasses";
const QUICK_MEAL_PRESETS = {
    "nasi-lemak": { name: "Nasi lemak (egg, ikan bilis, peanut set)", meal_type: "Breakfast", Calories: 202.0, Protein: 6.85, Carbs: 24.16, Fat: 8.2, Fiber: 2.11, Sugar: 2.51, Glycemic_Index: 55 },
    "teh-tarik": { name: "Teh Tarik Kurang Manis", meal_type: "Snacks", Calories: 110.0, Protein: 3.0, Carbs: 16.0, Fat: 3.5, Fiber: 0.0, Sugar: 12.0, Glycemic_Index: 70 },
    "oats-chia": { name: "Rolled Oats with Chia Seeds & Berries", meal_type: "Breakfast", Calories: 320.0, Protein: 12.0, Carbs: 46.0, Fat: 9.0, Fiber: 8.0, Sugar: 5.0, Glycemic_Index: 45 },
    "nasi-goreng": { name: "Nasi goreng", meal_type: "Lunch", Calories: 153.0, Protein: 4.91, Carbs: 17.06, Fat: 6.9, Fiber: 1.39, Sugar: 0.0, Glycemic_Index: 55 },
};

function getUserScope() {
    const user = getActiveUser();
    const raw = user && (user.user_id || user.email);
    return raw ? String(raw).trim().toLowerCase() : "guest";
}

function scopedKey(baseKey) {
    return `${baseKey}::${getUserScope()}`;
}

function bindQuickLogMeals() {
    const container = document.getElementById("quickLogGrid") || document.getElementById("quickLogMeals") || document.querySelector(".quick-log-grid");
    if (!container) return;

    container.addEventListener("click", async (e) => {
        const card = e.target.closest(".quick-meal-btn, [data-quick-meal]");
        if (!card || !container.contains(card)) return;

        const key = String(card.dataset.quickMeal || "").trim().toLowerCase();
        const heading = card.querySelector("strong")?.textContent?.trim() || "Quick Meal";
        const preset = QUICK_MEAL_PRESETS[key] || { name: heading, meal_type: "Snacks", Calories: 200, Protein: 8, Carbs: 25, Fat: 6, Fiber: 2, Sugar: 5, Glycemic_Index: 55 };

        const newEntry = {
            food_name: preset.name || heading,
            meal_type: preset.meal_type,
            Calories: preset.Calories,
            Protein: preset.Protein,
            Carbs: preset.Carbs,
            Fat: preset.Fat,
            Fiber: preset.Fiber,
            Sugar: preset.Sugar,
            Glycemic_Index: preset.Glycemic_Index,
            logged_at: new Date().toISOString(),
        };

        const keyMeals = scopedKey("nutriplan_logged_meals");
        let meals = [];
        try {
            meals = JSON.parse(localStorage.getItem(keyMeals) || "[]");
            if (!Array.isArray(meals)) meals = [];
        } catch {
            meals = [];
        }
        meals.unshift(newEntry);
        localStorage.setItem(keyMeals, JSON.stringify(meals));
        renderTargetsAndMeals();

        try {
            await fetch("/api/sync-meals", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ meals }),
            });
        } catch {
            // Keep local entry if offline
        }
    });
}

function clearAllUserLocalData() {
    const user = getActiveUser();
    const scopes = ["guest"];
    if (user && user.user_id) scopes.push(String(user.user_id).toLowerCase());
    if (user && user.email) scopes.push(String(user.email).toLowerCase());

    const bases = [
        "nutriplan_user_profile",
        "nutriplan_logged_meals",
        "nutriplan_daily_log",
        WATER_STORAGE_KEY,
    ];
    scopes.forEach((s) => bases.forEach((b) => localStorage.removeItem(`${b}::${s}`)));
    localStorage.removeItem("nutriplan_user_profile");
    localStorage.removeItem("nutriplan_logged_meals");
    localStorage.removeItem("nutriplan_daily_log");
    localStorage.removeItem(WATER_STORAGE_KEY);
    localStorage.removeItem("nutriplan_active_user");
    localStorage.removeItem("nutriplan_session_user");
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function getInitials(name) {
    if (!name || name === "Account") return "NP";
    return name
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "NP";
}

function getBmiCategory(bmi) {
    const val = Number(bmi);
    if (val < 18.5) return "Underweight (Asian MY)";
    if (val < 23.0) return "Normal (Asian MY)";
    if (val < 27.5) return "Overweight (Asian MY)";
    return "Obese (Asian MY)";
}

function setProgressBar(barId, current, goal) {
    const el = document.getElementById(barId);
    if (!el) return;
    const pct = goal > 0 ? Math.min(100, Math.round((current / goal) * 100)) : 0;
    el.style.width = `${pct}%`;
}

function getActiveUser() {
    const raw =
        localStorage.getItem("nutriplan_active_user") ||
        localStorage.getItem("nutriplan_session_user");
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function getSavedProfile() {
    try {
        return JSON.parse(localStorage.getItem(scopedKey("nutriplan_user_profile")) || "null");
    } catch {
        return null;
    }
}

function syncHeaderUserPill() {
    const user = getActiveUser();
    const profile = getSavedProfile();
    const name = (user && user.name) || (profile && profile.name) || "Account";
    const initials = getInitials(name);

    setText("navUserName", name);
    setText("navUserAvatar", initials);
}

async function hydrateUserFromServer() {
    try {
        const prevUser = getActiveUser();
        const res = await fetch("/api/me", { credentials: "include" });
        const data = await res.json();
        if (!data.authenticated || !data.user) return;

        if (prevUser && String(prevUser.user_id) !== String(data.user.user_id)) {
            localStorage.removeItem(scopedKey("nutriplan_user_profile"));
            localStorage.removeItem(scopedKey("nutriplan_logged_meals"));
            localStorage.removeItem(scopedKey("nutriplan_water_glasses"));
        }

        localStorage.setItem("nutriplan_active_user", JSON.stringify(data.user));
        localStorage.setItem("nutriplan_session_user", JSON.stringify(data.user));

        const histRes = await fetch("/api/target-history", { credentials: "include" }); const histData = await histRes.json();
        if (histData.success && Array.isArray(histData.history) && histData.history.length > 0) {
            const latest = histData.history[0];
            const existing = getSavedProfile() || {};
            const merged = {
                ...existing,
                name: data.user.name,
                email: data.user.email,
                age: latest.age,
                gender: latest.gender,
                height_cm: latest.height_cm,
                weight_kg: latest.weight_kg,
                hba1c: latest.hba1c ?? null,
                activity_level: latest.activity_level,
                goal: latest.goal,
                bmi: latest.bmi,
                targets: latest.targets,
            };
            localStorage.setItem(scopedKey("nutriplan_user_profile"), JSON.stringify(merged));
        }

        renderDashboardHeader();
        renderProfileMetrics();
        renderTargetsAndMeals();
    } catch {
        // Keep scoped localStorage fallback if offline
    }
}

function renderDashboardHeader() {
    const today = new Date();
    const formatted = today.toLocaleDateString("en-MY", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
    setText("todayDatePill", formatted);
    setText("todayDateSubtitle", `Daily nutrition targets, logged meals, and profile summary • ${formatted}`);

    syncHeaderUserPill();

    const user = getActiveUser();
    const profile = getSavedProfile();
    const fullName = (user && user.name) || (profile && profile.name) || "";
    if (fullName) {
        const firstName = fullName.split(" ")[0];
        const initials = getInitials(fullName);
        setText("welcomeHeading", `Welcome back, ${firstName}!`);
        setText("profileName", fullName);
        setText("profileAvatar", initials);
    }
    if (user && user.email) {
        setText("profileEmail", user.email);
    }
}

function renderProfileMetrics() {
    const saved = getSavedProfile();
    const user = getActiveUser();
    const name = (saved && saved.name) || (user && user.name) || "Account";

    if (saved) {
        const age = saved.age ? `${saved.age}` : null;
        const gender = saved.gender
            ? saved.gender.charAt(0).toUpperCase() + saved.gender.slice(1)
            : null;
        setText("profileAgeSex", age && gender ? `${age} • ${gender}` : age || gender || "—");
        setText("profileHeight", saved.height_cm ? `${saved.height_cm} cm` : "—");
        setText("profileWeight", saved.weight_kg ? `${saved.weight_kg} kg` : "—");
        setText("profileActivity", saved.activity_level || "—");
        setText("profileGoal", saved.goal || "Maintain");

        const parts = [name];
        if (saved.bmi) parts.push(`BMI ${Number(saved.bmi).toFixed(1)}`);
        if (saved.activity_level) parts.push(saved.activity_level);
        if (saved.goal) parts.push(saved.goal);
        setText("profileSummaryLine", parts.join(" • "));
    }
}

function renderTargetsAndMeals() {
    const defaultProfile = {
        bmi: 25.3,
        targets: {
            calories: 1874,
            protein: 117,
            carbs: 211,
            fat: 62,
            fibre: 26,
            sugarLimit: 25
        }
    };

    const saved = getSavedProfile();
    const profile = (saved && saved.targets) ? saved : defaultProfile;

    const t = profile.targets;
    const targetCalories = Math.round(Number(t.calories) || 1874);
    const bmiVal = Number(profile.bmi || 25.3).toFixed(1);

    setText("dashTargetCalories", targetCalories.toLocaleString());
    setText("dashBmiValue", bmiVal);
    setText("dashBmiCategory", getBmiCategory(bmiVal));

    setText("goalProText", `${t.protein}g`);
    setText("goalCarbText", `${t.carbs}g`);
    setText("goalFatText", `${t.fat}g`);
    setText("goalFibText", `${t.fibre}g`);
    setText("goalSugarText", t.sugarLimit || 25);

    let meals = [];
    try {
        meals = JSON.parse(
            localStorage.getItem(scopedKey("nutriplan_logged_meals")) ||
            localStorage.getItem(scopedKey("nutriplan_daily_log")) ||
            "[]"
        );
    } catch {
        meals = [];
    }

    let sumCal = 0;
    let sumPro = 0;
    let sumCarb = 0;
    let sumFat = 0;
    let sumFib = 0;
    let sumSugar = 0;

    const listEl = document.getElementById("dashMealsList");
    if (listEl) {
        if (!meals.length) {
            listEl.innerHTML = `<div class="logged-meal-card"><span class="meal-meta">No meals logged yet today. Visit the Meal Planner to analyze a dish.</span></div>`;
        } else {
            meals.forEach((m) => {
                sumCal += Number(m.Calories || m.calories || 0);
                sumPro += Number(m.Protein || m.protein || 0);
                sumCarb += Number(m.Carbs || m.carbs || 0);
                sumFat += Number(m.Fat || m.fat || 0);
                sumFib += Number(m.Fiber || m.fibre || 0);
                sumSugar += Number(m.Sugar || m.sugar || 0);
            });

            listEl.innerHTML = meals.slice(0, 5).map((m) => {
                const name = m.food_name || m.name || "Logged Meal";
                const type = m.meal_type || m.slot || "Meal";
                const kcal = Math.round(Number(m.Calories || m.calories || 0));
                const gi = m.Glycemic_Index ? ` • GI ${m.Glycemic_Index}` : "";
                return `
                    <div class="logged-meal-card">
                        <div>
                            <div><span class="meal-slot-badge">${type}</span><strong>${name}</strong></div>
                            <span class="meal-meta">${kcal} kcal${gi}</span>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    const consumed = Math.round(sumCal);
    const remaining = Math.max(0, targetCalories - consumed);
    const pct = targetCalories > 0 ? Math.min(100, Math.round((consumed / targetCalories) * 100)) : 0;

    setText("dashConsumedCalories", `${consumed.toLocaleString()} kcal`);
    setText("dashRemainingCalories", `/ ${remaining.toLocaleString()} kcal left`);
    setText("caloriePct", `${pct}%`);

    const remStatus = document.getElementById("dashRemainingStatus");
    if (remStatus) {
        if (consumed > targetCalories) {
            remStatus.textContent = `${consumed - targetCalories} kcal above target`;
            remStatus.style.color = "#9f1239";
        } else {
            remStatus.textContent = "On track for your goal";
            remStatus.style.color = "";
        }
    }

    setText("progProText", `${Math.round(sumPro)}g`);
    setText("progCarbText", `${Math.round(sumCarb)}g`);
    setText("progFatText", `${Math.round(sumFat)}g`);
    setText("progFibText", `${Math.round(sumFib)}g`);
    setText("progSugarText", `${Math.round(sumSugar)}g`);

    setProgressBar("barProtein", sumPro, t.protein);
    setProgressBar("barCarbs", sumCarb, t.carbs);
    setProgressBar("barFat", sumFat, t.fat);
    setProgressBar("barFibre", sumFib, t.fibre);
    setProgressBar("barSugar", sumSugar, t.sugarLimit || 25);
}

function renderWaterTracker() {
    const container = document.getElementById("waterGlasses");
    const countText = document.getElementById("waterCountText");
    if (!container || !countText) return;

    let count = parseInt(localStorage.getItem(scopedKey(WATER_STORAGE_KEY)) || "0", 10);
    if (Number.isNaN(count) || count < 0) count = 0;
    if (count > 8) count = 8;

    countText.textContent = `${count} / 8 glasses (${(count * 0.25).toFixed(2)} L)`;
    container.innerHTML = "";
    for (let i = 1; i <= 8; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `glass-btn ${i <= count ? "filled" : ""}`;
        btn.setAttribute("aria-label", `Water glass ${i}`);
        btn.innerHTML = `<i class="fa-solid fa-glass-water"></i>`;
        btn.addEventListener("click", () => {
            const next = i === count ? i - 1 : i;
            localStorage.setItem(WATER_STORAGE_KEY, String(next));
            renderWaterTracker();
        });
        container.appendChild(btn);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    renderDashboardHeader();
    renderProfileMetrics();
    renderTargetsAndMeals();
    renderWaterTracker();
    bindQuickLogMeals();
    hydrateUserFromServer();

    document.getElementById("resetWaterBtn")?.addEventListener("click", () => {
        localStorage.setItem(scopedKey(WATER_STORAGE_KEY, "0"));
        renderWaterTracker();
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        try {
            await fetch("/api/logout", { method: "POST" });
        } catch {
            // Ignore network errors on logout
        }
        clearAllUserLocalData();
        window.location.href = "/login";
    });

    document.getElementById("clearLogBtn")?.addEventListener("click", async () => {
        const emptyPlan = { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] };
        localStorage.setItem(scopedKey("nutriplan_logged_meals"), JSON.stringify([]));
        localStorage.removeItem(scopedKey("nutriplan_daily_log"));
        localStorage.setItem(scopedKey("nutriplan_meal_plan"), JSON.stringify(emptyPlan));
        localStorage.setItem(scopedKey("nutriplan_meal_plan_cleared_v1"), "1");
        renderTargetsAndMeals();

        try {
            await fetch("/api/meal-logs/today", {
                method: "DELETE",
                credentials: "include",
            });
            await fetch("/api/sync-meals", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ meals: [] }),
            });
        } catch {
            // Keep local clear if offline
        }
    });
});