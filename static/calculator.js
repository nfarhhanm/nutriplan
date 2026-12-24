const BASE_PROFILE_KEY = "nutriplan_user_profile";
const BASE_HISTORY_KEY = "nutriplan_macro_history";
const SESSION_KEY = "nutriplan_session_user";

function getUserScope() {
    try {
        const rawSession =
            localStorage.getItem("nutriplan_active_user") ||
            localStorage.getItem(SESSION_KEY);
        const session = JSON.parse(rawSession || "null");
        const raw = session?.user_id ?? session?.email ?? session?.name ?? "guest";
        return String(raw).trim().toLowerCase() || "guest";
    } catch {
        return "guest";
    }
}

function getProfileKey() {
    return `${BASE_PROFILE_KEY}::${getUserScope()}`;
}

function getHistoryKey() {
    return `${BASE_HISTORY_KEY}::${getUserScope()}`;
}

const STRESS_FACTOR_MAP = {
    low: 1.0,
    moderate: 1.05,
    high: 1.10,
    "very high": 1.15,
};

function getBmiCategory(bmi) {
    const val = Number(bmi);
    if (val < 18.5) return "Underweight";
    if (val < 23.0) return "Normal";
    if (val < 27.5) return "Overweight";
    return "Obese";
}

function computeSafeBmr(profile = {}) {
    const age = Number(profile.age) || 32;
    const weightKg = Number(profile.weight_kg ?? profile.weight) || 72;
    const heightCm = Number(profile.height_cm ?? profile.height) || 168;
    const gender = String(profile.gender || "female").toLowerCase();
    const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return Math.round(gender === "male" ? base + 5 : base - 161);
}

function setTextIfExists(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

function syncHeaderUser() {
    try {
        const session = JSON.parse(localStorage.getItem("nutriplan_session_user") || "null");
        if (!session || !session.name) return;
        const initials = session.name
            .split(" ")
            .filter(Boolean)
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "NP";
        setTextIfExists("navUserAvatar", initials);
        setTextIfExists("navUserName", session.name);
    } catch {
        // Ignore malformed localStorage
    }
}

function resetTargetsUI(badgeText = "Not calculated yet") {
    setTextIfExists("bmiBadge", badgeText);
    setTextIfExists("bmrValue", "—");
    setTextIfExists("calorieTargetValue", "—");
    setTextIfExists("proteinTargetValue", "—");
    setTextIfExists("carbsTargetValue", "—");
    setTextIfExists("fatTargetValue", "—");
    setTextIfExists("fibreTargetValue", "—");
    setTextIfExists("sugarTargetValue", "—");
}

function updateTargetsUI(data) {
    if (!data || !data.targets) {
        resetTargetsUI();
        return;
    }
    const t = data.targets;
    const bmiNum = Number(data.bmi);
    const hasBmi = Number.isFinite(bmiNum) && bmiNum > 0;
    const bmrNum = Number(data.bmr);
    const hasBmr = Number.isFinite(bmrNum) && bmrNum > 0;
    const calNum = Number(t.calories);

    setTextIfExists("bmiBadge", hasBmi ? `BMI ${bmiNum.toFixed(1)} (${getBmiCategory(bmiNum)})` : "No targets yet");
    setTextIfExists("bmrValue", hasBmr ? Math.round(bmrNum).toLocaleString() : "—");
    setTextIfExists("calorieTargetValue", Number.isFinite(calNum) && calNum > 0 ? Math.round(calNum).toLocaleString() : "—");
    setTextIfExists("proteinTargetValue", t.protein != null ? `${t.protein}g` : "—");
    setTextIfExists("carbsTargetValue", t.carbs != null ? `${t.carbs}g` : "—");
    setTextIfExists("fatTargetValue", t.fat != null ? `${t.fat}g` : "—");
    setTextIfExists("fibreTargetValue", t.fibre != null ? `${t.fibre}g` : "—");

    const sugarEl = document.getElementById("sugarTargetValue");
    if (sugarEl) sugarEl.innerHTML = `&le;${t.sugarLimit || 25}g`;
}

function populateFormFromProfile(profile) {
    if (!profile) return;
    const ageEl = document.getElementById("calcAge");
    const genderEl = document.getElementById("calcGender");
    const heightEl = document.getElementById("calcHeight");
    const weightEl = document.getElementById("calcWeight");
    const activityEl = document.getElementById("calcActivity");
    const stressEl = document.getElementById("calcStress");
    const goalEl = document.getElementById("calcGoal");

    if (ageEl && profile.age) ageEl.value = profile.age;
    if (genderEl && profile.gender) genderEl.value = String(profile.gender).toLowerCase();
    if (heightEl && (profile.height_cm ?? profile.height)) heightEl.value = profile.height_cm ?? profile.height;
    const hba1cEl = document.getElementById("calcHba1c");
    if (weightEl && (profile.weight_kg ?? profile.weight)) weightEl.value = profile.weight_kg ?? profile.weight;
    if (hba1cEl && profile.hba1c !== undefined && profile.hba1c !== null && profile.hba1c !== "") {
        hba1cEl.value = profile.hba1c;
    }
    if (activityEl && profile.activity_level) activityEl.value = String(profile.activity_level).toLowerCase();
    if (stressEl && profile.stress) stressEl.value = String(profile.stress).toLowerCase();
    if (goalEl && profile.goal) goalEl.value = String(profile.goal).toLowerCase();
}

function getMacroHistory() {
    try {
        const list = JSON.parse(localStorage.getItem(getHistoryKey()) || "[]");
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function saveMacroHistoryEntry(entry) {
    const history = getMacroHistory();
    const record = {
        id: Date.now(),
        savedAt: new Date().toLocaleDateString("en-MY", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        }),
        ...entry,
    };
    history.unshift(record);
    localStorage.setItem(getHistoryKey(), JSON.stringify(history.slice(0, 10))); renderMacroHistory();
}

function renderMacroHistory() {
    const listEl = document.getElementById("calcHistoryList");
    if (!listEl) return;

    const history = getMacroHistory();
    if (history.length === 0) {
        listEl.innerHTML = `<div class="history-empty">No previous calculations yet. Calculate your targets above to save them here.</div>`;
        return;
    }

    const goalLabels = {
        maintain: "Maintain",
        lose: "Weight Loss",
        gain: "Muscle Gain",
        diabetes: "Diabetes-Aware",
    };

    listEl.innerHTML = history
        .map((item) => {
            const t = item.targets || {};
            const age = item.age ?? "—";
            const genderRaw = String(item.gender || "female").toLowerCase();
            const gender = genderRaw === "male" ? "Male" : "Female";
            const weight = item.weight_kg ?? item.weight ?? "—";
            const height = item.height_cm ?? item.height ?? "—";
            const hba1cText =
                item.hba1c !== null && item.hba1c !== undefined && item.hba1c !== ""
                    ? `${Number(item.hba1c).toFixed(1)}%`
                    : "—";
            const activity = item.activity_level || "lightly active";
            const stress = item.stress || "Moderate";
            const goal = goalLabels[item.goal] || item.goal || "Maintain";
            return `
                <div class="history-card">
                    <div class="history-top">
                        <div>
                            <div class="history-cal-title">
                                ${Number(t.calories || 0).toLocaleString()} kcal/day
                                <span class="history-bmi-chip">BMI ${Number(item.bmi || 0).toFixed(1)}</span>
                            </div>
                            <div class="history-meta">
                                ${item.savedAt || "Saved"} &bull; ${age}y, ${gender}, ${weight}kg, ${height}cm, HbA1c: ${hba1cText}
                                &bull; ${activity} &bull; Stress: ${stress} &bull; Goal: ${goal}
                            </div>
                        </div>
                        <div class="history-actions">
                            <button type="button" class="btn-use-targets" data-history-id="${item.id}">Use Targets</button>
                            <button type="button" class="history-delete-btn" data-delete-id="${item.id}" aria-label="Delete history item">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </div>
                    <div class="history-macros-grid">
                        <div class="history-macro-cell"><span>Protein</span>${t.protein ?? 0}g</div>
                        <div class="history-macro-cell"><span>Carbs</span>${t.carbs ?? 0}g</div>
                        <div class="history-macro-cell"><span>Fat</span>${t.fat ?? 0}g</div>
                        <div class="history-macro-cell"><span>Fibre</span>${t.fibre ?? 0}g</div>
                        <div class="history-macro-cell"><span>Sugar</span>&le;${t.sugarLimit ?? 25}g</div>
                    </div>
                </div>
            `;
        })
        .join("");
}

async function hydrateHistoryFromServerIfEmpty() {
    try {
        const res = await fetch("/api/target-history", { credentials: "include" });
        const data = await res.json();
        if (data.success && Array.isArray(data.history)) {
            const trimmed = data.history.slice(0, 10);
            localStorage.setItem(getHistoryKey(), JSON.stringify(trimmed));
            renderMacroHistory();
        }
    } catch {
        // Offline / local fallback
    }
}

async function syncSessionFromServer() {
    try {
        const res = await fetch("/api/me", { credentials: "include" });
        const data = await res.json();
        if (data.authenticated && data.user) {
            localStorage.setItem("nutriplan_active_user", JSON.stringify(data.user));
            localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
            syncHeaderUser();
        }
    } catch {
        // Offline / local fallback
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    await syncSessionFromServer();
    syncHeaderUser();

    resetTargetsUI("Not calculated yet");

    let savedProfile = null;
    try {
        savedProfile = JSON.parse(localStorage.getItem(getProfileKey()) || "null");
        if (savedProfile) {
            populateFormFromProfile(savedProfile);
        }
    } catch {
        // Ignore malformed localStorage
    }

    renderMacroHistory();
    await hydrateHistoryFromServerIfEmpty();

    const history = getMacroHistory();
    const latestHistory = history.length > 0 ? history[0] : null;
    const hasCalculated = Boolean(savedProfile?.hasCalculatedTargets) || (savedProfile?.targets && savedProfile?.bmi);

    if (hasCalculated) {
        updateTargetsUI(savedProfile);
    } else if (latestHistory && latestHistory.targets) {
        updateTargetsUI(latestHistory);
        populateFormFromProfile(latestHistory);
        localStorage.setItem(getProfileKey(), JSON.stringify({ ...latestHistory, hasCalculatedTargets: true }));
    } else if (savedProfile && (savedProfile.weight_kg ?? savedProfile.weight) && (savedProfile.height_cm ?? savedProfile.height)) {
        const stress = String(savedProfile.stress || "moderate").toLowerCase();
        const autoPayload = {
            age: Number(savedProfile.age) || 32,
            gender: String(savedProfile.gender || "female").toLowerCase(),
            height_cm: Number(savedProfile.height_cm ?? savedProfile.height),
            weight_kg: Number(savedProfile.weight_kg ?? savedProfile.weight),
            hba1c: savedProfile.hba1c ?? null,
            activity_level: savedProfile.activity_level || "lightly active",
            stress,
            stress_factor: STRESS_FACTOR_MAP[stress] ?? 1.05,
            goal: savedProfile.goal || "maintain",
        };
        setTextIfExists("calcStatus", "Calculating initial targets from your survey...");
        try {
            const res = await fetch("/api/predict-targets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(autoPayload),
            });
            const data = await res.json();
            if (data && data.success) {
                const merged = { ...savedProfile, ...autoPayload, ...data, hasCalculatedTargets: true };
                updateTargetsUI(merged);
                localStorage.setItem(getProfileKey(), JSON.stringify(merged));
                saveMacroHistoryEntry(merged);
                setTextIfExists("calcStatus", "Initial targets calculated from your survey.");
            }
        } catch {
            // Keep blank if offline
        }
    }

    const form = document.getElementById("calculatorForm");
    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const status = document.getElementById("calcStatus");
            if (status) status.textContent = "Calculating via ML model...";

            const stress = (document.getElementById("calcStress")?.value || "moderate").toLowerCase();
            const payload = {
                age: parseFloat(document.getElementById("calcAge")?.value) || 32,
                gender: document.getElementById("calcGender")?.value || "female",
                height_cm: parseFloat(document.getElementById("calcHeight")?.value),
                weight_kg: parseFloat(document.getElementById("calcWeight")?.value),
                hba1c: (() => {
                    const raw = document.getElementById("calcHba1c")?.value;
                    if (raw === undefined || raw === null || String(raw).trim() === "") return null;
                    const num = parseFloat(raw);
                    return Number.isFinite(num) ? num : null;
                })(),
                activity_level: document.getElementById("calcActivity")?.value || "lightly active",
                stress,
                stress_factor: STRESS_FACTOR_MAP[stress] ?? 1.05,
                goal: document.getElementById("calcGoal")?.value || "maintain",
            };

            try {
                const res = await fetch("/api/predict-targets", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify(payload),
                });
                const data = await res.json();
                if (data.success) {
                    const merged = { ...payload, ...data, hasCalculatedTargets: true };
                    updateTargetsUI(merged);
                    localStorage.setItem(getProfileKey(), JSON.stringify(merged));
                    saveMacroHistoryEntry(merged);
                    if (status) {
                        status.textContent = data.db_saved
                            ? "Calculated, saved to history & MySQL."
                            : "Calculated & saved to history.";
                    }
                } else if (status) {
                    status.textContent = data.error || "Prediction failed.";
                }
            } catch {
                if (status) status.textContent = "Unable to connect to Flask server.";
            }
        });
    }

    document.getElementById("calcHistoryList")?.addEventListener("click", async (e) => {
        const useBtn = e.target.closest("[data-history-id]");
        if (useBtn) {
            const id = Number(useBtn.getAttribute("data-history-id"));
            const entry = getMacroHistory().find((item) => Number(item.id) === id);
            if (!entry) return;
            updateTargetsUI(entry);
            populateFormFromProfile(entry);
            localStorage.setItem(getProfileKey(), JSON.stringify(entry));
            setTextIfExists("calcStatus", "Applied targets from history.");
            return;
        }

        const delBtn = e.target.closest("[data-delete-id]");
        if (delBtn) {
            const id = Number(delBtn.getAttribute("data-delete-id"));
            const updated = getMacroHistory().filter((item) => Number(item.id) !== id);
            localStorage.setItem(getHistoryKey(), JSON.stringify(updated));
            renderMacroHistory();

            try {
                await fetch(`/api/target-history/${id}`, {
                    method: "DELETE",
                    credentials: "include",
                });
            } catch {
                // Keep local removal if offline
            }
        }
    });

    document.getElementById("clearHistoryBtn")?.addEventListener("click", async () => {
        localStorage.removeItem(getHistoryKey());
        renderMacroHistory();
        setTextIfExists("calcStatus", "Cleared calculation history.");

        try {
            const res = await fetch("/api/target-history", {
                method: "DELETE",
                credentials: "include",
            });
            if (!res.ok) {
                setTextIfExists("calcStatus", "Cleared locally, but server history could not be removed.");
            }
        } catch {
            setTextIfExists("calcStatus", "Cleared locally (server unreachable).");
        }
    });

    document.getElementById("saveTargetsBtn")?.addEventListener("click", () => {
        setTextIfExists("calcStatus", "Saved to My Targets & Dashboard.");
    });
});