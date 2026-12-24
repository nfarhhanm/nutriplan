const SESSION_KEY = "nutriplan_session_user";
const PROFILE_KEY = "nutriplan_user_profile";

const ACTIVITY_MULT = {
    sedentary: 1.2,
    "lightly active": 1.375,
    "moderately active": 1.55,
    "very active": 1.725
};

function syncHeaderUser() {
    try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        if (!s || !s.name) return;
        const initials = s.name
            .split(" ")
            .filter(Boolean)
            .map((p) => p[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "NP";
        const av = document.getElementById("navUserAvatar");
        const nm = document.getElementById("navUserName");
        if (av) av.textContent = initials;
        if (nm) nm.textContent = s.name;
    } catch { }
}

function getBmiCategory(bmi) {
    if (bmi < 18.5) return "Underweight";
    if (bmi < 23.0) return "Normal";
    if (bmi < 27.5) return "Overweight";
    return "Obese";
}

function loadLiveTrace() {
    try {
        let scope = "guest";
        try {
            const rawUser =
                localStorage.getItem("nutriplan_active_user") ||
                localStorage.getItem(SESSION_KEY);
            const user = rawUser ? JSON.parse(rawUser) : null;
            const id = user && (user.user_id || user.email);
            if (id) scope = String(id).trim().toLowerCase();
        } catch { }

        const prof = JSON.parse(
            localStorage.getItem(`${PROFILE_KEY}::${scope}`) ||
            localStorage.getItem(PROFILE_KEY) ||
            "null"
        );
        if (!prof) return;

        const w = Number(prof.weight_kg ?? 72);
        const h = Number(prof.height_cm ?? 168);
        const age = Number(prof.age ?? 32);
        const gender = String(prof.gender || "female").toLowerCase();
        const actLabel = String(prof.activity_level || "lightly active").toLowerCase();
        const actMult = ACTIVITY_MULT[actLabel] || 1.375;
        const stressLabel = String(prof.stress || "Moderate");
        const stressMult = Number(prof.stress_factor || 1.05);

        const hm = h / 100;
        const bmi = Number(prof.bmi ?? (w / (hm * hm))).toFixed(1);
        const bmr = Math.round(Number(prof.bmr ?? (10 * w + 6.25 * h - 5 * age + (gender === "male" ? 5 : -161))));
        const t = prof.targets || {};
        const calories = Math.round(Number(t.calories ?? bmr * actMult * stressMult));
        const hba1cVal = prof.hba1c !== undefined && prof.hba1c !== null && prof.hba1c !== "" ? Number(prof.hba1c) : null;
        const pCarb = hba1cVal !== null && hba1cVal >= 7.0 ? 0.45 : 0.50;

        document.getElementById("traceBmiEq").textContent = `${w}kg ÷ (${hm.toFixed(2)}m)²`;
        document.getElementById("traceBmiVal").textContent = `= ${bmi} kg/m² (${getBmiCategory(Number(bmi))})`;

        document.getElementById("traceBmrLabel").textContent = `2. YOUR BMR (${gender.toUpperCase()})`;
        document.getElementById("traceBmrEq").textContent = `(10×${w}) + (6.25×${h}) − (5×${age}) ${gender === "male" ? "+ 5" : "− 161"}`;
        document.getElementById("traceBmrVal").textContent = `= ${bmr.toLocaleString()} kcal/day`;

        document.getElementById("traceTdeeEq").textContent = `${bmr} × ${actMult} × ${stressMult} (${stressLabel})`;
        document.getElementById("traceTdeeVal").textContent = `= ${calories.toLocaleString()} kcal/day`;

        document.getElementById("traceMacroEq").textContent = `P: ${t.protein ?? 0}g • C: ${t.carbs ?? 0}g (P_carb=${pCarb}) • F: ${t.fat ?? 0}g`;
        document.getElementById("traceMacroVal").textContent = `Fibre: ${t.fibre ?? 0}g • Sugar ≤${t.sugarLimit ?? 25}g`;
    } catch { }
}

document.addEventListener("DOMContentLoaded", () => {
    syncHeaderUser();
    loadLiveTrace();

    document.getElementById("refreshTraceBtn")?.addEventListener("click", () => {
        loadLiveTrace();
    });
});