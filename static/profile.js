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
    if (val < 18.5) return "Underweight";
    if (val < 23.0) return "Normal";
    if (val < 27.5) return "Overweight";
    return "Obese";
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

function getUserScope() {
    const user = getActiveUser();
    const raw = user && (user.user_id || user.email);
    return raw ? String(raw).trim().toLowerCase() : "guest";
}

function scopedKey(baseKey) {
    return `${baseKey}::${getUserScope()}`;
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
        const res = await fetch("/api/me");
        const data = await res.json();
        if (data.authenticated && data.user) {
            localStorage.setItem("nutriplan_active_user", JSON.stringify(data.user));
            localStorage.setItem("nutriplan_session_user", JSON.stringify(data.user));
            populateForm();
        }
    } catch {
        // Keep localStorage fallback if offline
    }
}

function mapStressLabel(val) {
    const num = Number(val);
    if (num >= 1.1) return "High";
    if (num >= 1.05) return "Moderate";
    return "Low";
}

function mapActivityLabel(val) {
    const map = {
        sedentary: "0 days/week",
        "lightly active": "1–2 times/week",
        "moderately active": "3–4 times/week",
        "very active": "5+ times/week"
    };
    return map[String(val || "").toLowerCase()] || "1–2 times/week";
}

function updateSidebarAndHeader(user, profile) {
    syncHeaderUserPill();
    const name = (user && user.name) || (profile && profile.name) || "Account";
    const email = (user && user.email) || (profile && profile.email) || "—";
    const initials = getInitials(name);

    setText("sidebarName", name);
    setText("sidebarEmail", email);
    setText("sidebarAvatar", initials);

    const calRaw = Number(profile?.targets?.calories);
    const bmiNum = Number(profile?.bmi);
    setText("snapCalories", Number.isFinite(calRaw) && calRaw > 0 ? Math.round(calRaw).toLocaleString() : "—");
    setText(
        "snapBmi",
        Number.isFinite(bmiNum) && bmiNum > 0
            ? `BMI: ${bmiNum.toFixed(1)} kg/m² (${getBmiCategory(bmiNum)})`
            : "BMI: —"
    );
    const sugar = profile?.targets?.sugarLimit || 25;

    setText("snapOccupation", profile?.occupation || "Worker");
    setText("snapExercise", mapActivityLabel(profile?.activity_level));
    setText("snapStress", mapStressLabel(profile?.stress_factor || 1.05));
    setText("snapSugar", `≤ ${sugar}g / day`);
}

function populateForm() {
    const user = getActiveUser();
    const profile = getSavedProfile() || {};

    document.getElementById("profName").value = (user && user.name) || profile.name || "";
    document.getElementById("profEmail").value = (user && user.email) || profile.email || "";
    document.getElementById("profAge").value = profile.age ?? "";
    document.getElementById("profGender").value = (profile.gender || "female").toLowerCase();
    document.getElementById("profWeight").value = profile.weight_kg ?? "";
    document.getElementById("profHeight").value = profile.height_cm ?? "";
    const hba1cEl = document.getElementById("profHba1c");
    if (hba1cEl) {
        hba1cEl.value = profile.hba1c !== undefined && profile.hba1c !== null ? profile.hba1c : "";
    } document.getElementById("profOccupation").value = profile.occupation || "Worker";
    document.getElementById("profActivity").value = (profile.activity_level || "lightly active").toLowerCase();
    document.getElementById("profStress").value = String(profile.stress_factor || "1.05");
    document.getElementById("profGoal").value = (profile.goal || "maintain").toLowerCase();
    document.getElementById("profNotes").value = profile.notes || "";

    const savedConditions = Array.isArray(profile.conditions)
        ? profile.conditions
        : ["None / Generally healthy"];
    document.querySelectorAll('input[name="conditions"]').forEach((cb) => {
        cb.checked = savedConditions.includes(cb.value);
    });

    updateSidebarAndHeader(user, profile);
}

function showFeedback(message) {
    const banner = document.getElementById("profileFeedback");
    setText("profileFeedbackText", message);
    if (banner) {
        banner.classList.remove("is-hidden");
        setTimeout(() => banner.classList.add("is-hidden"), 4000);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    populateForm();
    hydrateUserFromServer();

    document.getElementById("profileForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();

        const name = document.getElementById("profName").value.trim();
        const email = document.getElementById("profEmail").value.trim().toLowerCase();
        const age = parseFloat(document.getElementById("profAge").value) || 32;
        const gender = document.getElementById("profGender").value;
        const weight_kg = parseFloat(document.getElementById("profWeight").value) || 72;
        const height_cm = parseFloat(document.getElementById("profHeight").value) || 168;
        const rawHba1c = document.getElementById("profHba1c")?.value;
        const hba1c =
            rawHba1c !== undefined && rawHba1c !== null && String(rawHba1c).trim() !== ""
                ? Math.min(20, Math.max(3, parseFloat(rawHba1c)))
                : null; const occupation = document.getElementById("profOccupation").value;
        const activity_level = document.getElementById("profActivity").value;
        const stress_factor = parseFloat(document.getElementById("profStress").value) || 1.0;
        const goal = document.getElementById("profGoal").value;
        const notes = document.getElementById("profNotes").value.trim();
        const conditions = Array.from(document.querySelectorAll('input[name="conditions"]:checked')).map((cb) => cb.value);

        const existingUser = getActiveUser() || {};
        const updatedUser = { ...existingUser, name, email };
        localStorage.setItem("nutriplan_active_user", JSON.stringify(updatedUser));
        localStorage.setItem("nutriplan_session_user", JSON.stringify(updatedUser));

        const payload = {
            user_id: updatedUser.user_id || null,
            name,
            email,
            age,
            gender,
            weight_kg,
            height_cm,
            hba1c,
            occupation,
            activity_level,
            stress_factor,
            goal,
            conditions,
            notes
        };

        try {
            const res = await fetch("/api/predict-targets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.success) {
                const merged = { ...payload, ...data };
                localStorage.setItem(scopedKey("nutriplan_user_profile"), JSON.stringify(merged));
                updateSidebarAndHeader(updatedUser, merged);
                showFeedback(
                    data.db_saved
                        ? "Profile saved to MySQL & nutrition targets updated!"
                        : "Profile saved & nutrition targets updated!"
                );
                return;
            }
        } catch {
            // Fall through to local update if Flask is offline
        }

        const existingProfile = getSavedProfile() || {};
        const fallbackProfile = { ...existingProfile, ...payload };
        localStorage.setItem(scopedKey("nutriplan_user_profile"), JSON.stringify(fallbackProfile));
        updateSidebarAndHeader(updatedUser, fallbackProfile);
        showFeedback("Profile saved locally (server unreachable for recalculation).");
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
        try {
            await fetch("/api/logout", { method: "POST" });
        } catch {
            // Ignore network errors
        }
        const u = getActiveUser();
        [u?.user_id, u?.email, "guest"].filter(Boolean).forEach((s) => {
            const scope = String(s).trim().toLowerCase();
            localStorage.removeItem(`nutriplan_user_profile::${scope}`);
            localStorage.removeItem(`nutriplan_logged_meals::${scope}`);
            localStorage.removeItem(`nutriplan_daily_log::${scope}`);
            localStorage.removeItem(`nutriplan_water_glasses::${scope}`);
        });
        localStorage.removeItem("nutriplan_active_user");
        localStorage.removeItem("nutriplan_session_user");
        window.location.href = "/login";
    });
});