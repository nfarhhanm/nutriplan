(function () {
    const API_BASE = "";

    function getActiveUserId() {
        try {
            const s = JSON.parse(localStorage.getItem("nutriplan_session_user") || "null");
            return s && s.user_id ? s.user_id : null;
        } catch (e) {
            return null;
        }
    }

    window.calculateMacroTargets = async function (e) {
        e.preventDefault();

        const payload = {
            user_id: getActiveUserId(),
            age: parseFloat(document.getElementById("inputAge").value),
            gender: document.getElementById("inputSex").value,
            height_cm: parseFloat(document.getElementById("inputHeight").value),
            weight_kg: parseFloat(document.getElementById("inputWeight").value),
            activity_level: document.getElementById("inputActivity").value,
            goal: document.getElementById("inputGoal").value,
        };

        try {
            const res = await fetch(`${API_BASE}/api/predict-targets`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.error || "ML prediction error");

            const t = data.targets;

            document.getElementById("heroCalDisplay").innerHTML = `${t.calories.toLocaleString()} <span>kcal</span>`;
            document.getElementById("heroProDisplay").textContent = `${t.protein}g`;
            document.getElementById("heroCarbDisplay").textContent = `${t.carbs}g`;
            document.getElementById("heroFatDisplay").textContent = `${t.fat}g`;
            document.getElementById("heroFibDisplay").textContent = `${t.fibre}g`;

            const activeUser = (() => {
                try {
                    return JSON.parse(
                        localStorage.getItem("nutriplan_active_user") ||
                        localStorage.getItem("nutriplan_session_user") ||
                        "null"
                    );
                } catch {
                    return null;
                }
            })();
            const scope = (activeUser?.user_id || activeUser?.email || getActiveUserId() || "guest")
                .toString()
                .trim()
                .toLowerCase();
            const profileKey = `nutriplan_user_profile::${scope}`;

            const existingProfile = JSON.parse(localStorage.getItem("nutriplan_user_profile") || "{}");
            existingProfile.bmi = String(data.bmi);
            existingProfile.targets = t;
            localStorage.setItem("nutriplan_user_profile", JSON.stringify(existingProfile));

            const container = document.getElementById("modalContent");
            container.innerHTML = `
                <div class="modal-body-center">
                    <div class="modal-icon-circle">
                        <i class="fa-solid fa-robot"></i>
                    </div>
                    <h3 class="modal-title">ML Predicted Daily Targets</h3>
                    <p class="modal-desc">
                        <strong>${data.db_saved ? "Saved to MySQL Database!" : "Calculated via Flask ML"}</strong><br>
                        BMI: <strong>${data.bmi}</strong> &bull; BMR: <strong>${data.bmr} kcal</strong><br><br>
                        Target Energy: <strong>${t.calories.toLocaleString()} kcal</strong><br>
                        Protein: <strong>${t.protein}g</strong> &bull; Carbs: <strong>${t.carbs}g</strong> &bull; Fat: <strong>${t.fat}g</strong> &bull; Fibre: <strong>${t.fibre}g</strong> &bull; Sugar: <strong>&le; 25g</strong>
                    </p>
                    <button onclick="closeModal()" class="btn btn-primary btn-full btn-sm">Done</button>
                </div>
            `;
            document.getElementById("appModal").classList.remove("hidden");
        } catch (err) {
            console.error("ML API Error:", err);
        }
    };

    window.logMeal = async function (calories, protein, carbs, fat, fibre, sugar, name) {
        const giEstimate = name.toLowerCase().includes("nasi lemak") ? 70 : 58;

        try {
            const res = await fetch(`${API_BASE}/api/analyze-meal`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: getActiveUserId(),
                    meal_type: "Breakfast",
                    meal_input: {
                        food_name: name,
                        Calories: calories,
                        Carbs: carbs,
                        Protein: protein,
                        Fat: fat,
                        Fiber: fibre,
                        Glycemic_Index: giEstimate,
                    },
                }),
            });
            const data = await res.json();
            const a = data.analysis;

            const container = document.getElementById("modalContent");
            container.innerHTML = `
                <div class="modal-body-center">
                    <div class="modal-icon-circle">
                        <i class="fa-solid ${a.diabetes_suitable ? "fa-circle-check" : "fa-triangle-exclamation"}"></i>
                    </div>
                    <h3 class="modal-title">${name}</h3>
                    <p class="modal-desc">
                        <strong>ML Result:</strong> ${a.diabetes_suitable ? "Diabetes Suitable" : "Not Diabetes Suitable"} (${a.confidence_pct}% confidence)<br>
                        <strong>MySQL Status:</strong> ${data.db_saved ? "Logged to meal_logs table" : "Offline"}<br><br>
                        <strong>Reduce:</strong> ${a.reduce.join(", ")}<br>
                        <strong>Add:</strong> ${a.add.join(", ")}
                    </p>
                    <button onclick="closeModal()" class="btn btn-primary btn-full btn-sm">Close</button>
                </div>
            `;
            document.getElementById("appModal").classList.remove("hidden");
        } catch (err) {
            console.error("Meal ML API Error:", err);
        }
    };

    const originalQuickLogItem = window.quickLogItem;
    if (typeof originalQuickLogItem === "function") {
        window.quickLogItem = function (name, slot, calories, protein, carbs, fat, fibre, sugar, gi) {
            originalQuickLogItem(name, slot, calories, protein, carbs, fat, fibre, sugar, gi);
            const numericGi = gi === "Low GI" ? 45 : gi === "Medium GI" ? 60 : 75;

            fetch(`${API_BASE}/api/analyze-meal`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: getActiveUserId(),
                    meal_type: slot,
                    meal_input: {
                        food_name: name,
                        Calories: calories,
                        Carbs: carbs,
                        Protein: protein,
                        Fat: fat,
                        Fiber: fibre,
                        Glycemic_Index: numericGi,
                    },
                }),
            })
                .then((r) => r.json())
                .then((res) => {
                    if (res.success && typeof showToast === "function") {
                        const status = res.analysis.diabetes_suitable ? "Diabetes Suitable" : "High Glycemic Load";
                        showToast(`ML: ${status} (${res.analysis.confidence_pct}%) • Saved to MySQL`);
                    }
                })
                .catch((err) => console.error("Dashboard ML error:", err));
        };
    }
})();