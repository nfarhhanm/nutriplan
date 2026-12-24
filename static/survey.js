const TOTAL_STEPS = 3;
let currentStep = 1;

function getSurveyUserScope() {
    try {
        const raw =
            localStorage.getItem('nutriplan_active_user') ||
            localStorage.getItem('nutriplan_session_user');
        const user = raw ? JSON.parse(raw) : null;
        const scope = user && (user.user_id || user.email);
        return scope ? String(scope).trim().toLowerCase() : 'guest';
    } catch {
        return 'guest';
    }
}

function scopedKey(baseKey) {
    return `${baseKey}::${getSurveyUserScope()}`;
}

const STEP_META = {
    1: {
        badge: 'Step 1 of 3 • Basic Profile',
        percent: '33%',
        heading: 'Tell us a little about <span class="italic-accent">yourself.</span>',
        subtext: 'This helps us personalise your daily energy and macronutrient targets.'
    },
    2: {
        badge: 'Step 2 of 3 • Lifestyle & Activity',
        percent: '66%',
        heading: 'How does your <span class="italic-accent">daily routine</span> look?',
        subtext: 'Your occupation, exercise frequency, and stress level shape your energy needs.'
    },
    3: {
        badge: 'Step 3 of 3 • Health & Nutrition',
        percent: '100%',
        heading: 'Any <span class="italic-accent">health details</span> to keep in mind?',
        subtext: 'We tailor sugar and macronutrient awareness around your nutritional status.'
    }
};

function showError(message) {
    const errorBox = document.getElementById('surveyError');
    const errorText = document.getElementById('surveyErrorText');
    errorText.textContent = message;
    errorBox.classList.remove('hidden');
}

function hideError() {
    document.getElementById('surveyError').classList.add('hidden');
}

function updateLiveBMI() {
    const weight = parseFloat(document.getElementById('weight').value);
    const height = parseFloat(document.getElementById('height').value);
    const rawHba1c = document.getElementById('hba1c')?.value;
    const hba1c =
        rawHba1c !== undefined && rawHba1c !== null && String(rawHba1c).trim() !== ''
            ? Math.min(20, Math.max(3, parseFloat(rawHba1c)))
            : null;
    const carbRatio = hba1c !== null && hba1c >= 7.0 ? 0.45 : 0.50;
    const fatRatio = Math.max(0.05, 1.0 - carbRatio - 0.25);
    const previewBox = document.getElementById('bmiPreviewBox');

    if (weight > 20 && height > 80) {
        const heightM = height / 100;
        const bmi = (weight / (heightM * heightM)).toFixed(1);
        let category = 'Normal weight';
        let autoStatus = 'normal';

        if (bmi < 18.5) {
            category = 'Underweight';
            autoStatus = 'underweight';
        } else if (bmi >= 23 && bmi < 27.5) {
            category = 'Overweight (Asian BMI)';
            autoStatus = 'overweight';
        } else if (bmi >= 27.5) {
            category = 'Obese (Asian BMI)';
            autoStatus = 'obese';
        }

        document.getElementById('bmiValue').textContent = bmi;
        document.getElementById('bmiCategoryBadge').textContent = category;
        document.getElementById('nutritionalStatus').value = autoStatus;
        previewBox.classList.remove('hidden');
    } else {
        previewBox.classList.add('hidden');
    }
}

function validateStep(step) {
    hideError();

    if (step === 1) {
        const age = parseInt(document.getElementById('age').value, 10);
        const weight = parseFloat(document.getElementById('weight').value);
        const height = parseFloat(document.getElementById('height').value);
        const rawHba1c = document.getElementById('hba1c')?.value;
        const hba1c =
            rawHba1c !== undefined && rawHba1c !== null && String(rawHba1c).trim() !== ''
                ? Math.min(20, Math.max(3, parseFloat(rawHba1c)))
                : null;
        const carbRatio = hba1c !== null && hba1c >= 7.0 ? 0.45 : 0.50;
        const fatRatio = Math.max(0.05, 1.0 - carbRatio - 0.25);

        if (!age || age < 12 || age > 110) {
            showError('Please enter a valid age between 12 and 110.');
            return false;
        }
        if (!weight || weight < 25 || weight > 200) {
            showError('Please enter a valid weight in kg.');
            return false;
        }
        if (!height || height < 100 || height > 200) {
            showError('Please enter a valid height in cm.');
            return false;
        }
    }

    return true;
}

function renderStep() {
    hideError();

    for (let i = 1; i <= TOTAL_STEPS; i += 1) {
        document.getElementById(`step${i}`).classList.toggle('hidden', i !== currentStep);
    }

    const meta = STEP_META[currentStep];
    document.getElementById('stepBadge').textContent = meta.badge;
    document.getElementById('stepPercent').textContent = meta.percent;
    document.getElementById('progressBar').style.width = meta.percent;
    document.getElementById('stepHeading').innerHTML = meta.heading;
    document.getElementById('stepSubtext').textContent = meta.subtext;

    document.getElementById('prevBtn').classList.toggle('is-invisible', currentStep === 1);
    document.getElementById('nextBtn').classList.toggle('hidden', currentStep === TOTAL_STEPS);
    document.getElementById('submitBtn').classList.toggle('hidden', currentStep !== TOTAL_STEPS);
}

function changeStep(direction) {
    if (direction === 1 && !validateStep(currentStep)) {
        return;
    }

    currentStep = Math.min(TOTAL_STEPS, Math.max(1, currentStep + direction));
    renderStep();
}

function toggleNoneCondition(checkbox) {
    if (checkbox.checked) {
        document.querySelectorAll('.cond-item').forEach((item) => {
            item.checked = false;
        });
    }
}

function uncheckNone() {
    document.getElementById('condNone').checked = false;
}

async function handleSurveySubmit(event) {
    event.preventDefault();

    if (!validateStep(1)) {
        currentStep = 1;
        renderStep();
        return;
    }

    const age = parseInt(document.getElementById('age').value, 10);
    const genderEl = document.querySelector('input[name="gender"]:checked');
    const gender = genderEl ? genderEl.value : 'female';
    const weight = parseFloat(document.getElementById('weight').value);
    const height = parseFloat(document.getElementById('height').value);
    const rawHba1c = document.getElementById('hba1c')?.value;
    const hba1c =
        rawHba1c !== undefined && rawHba1c !== null && String(rawHba1c).trim() !== ''
            ? Math.min(20, Math.max(3, parseFloat(rawHba1c)))
            : null;
    const carbRatio = hba1c !== null && hba1c >= 7.0 ? 0.45 : 0.50;
    const fatRatio = Math.max(0.05, 1.0 - carbRatio - 0.25);

    const rawStress = document.getElementById('stressFactor').value;
    const stressLabelMap = { low: 'Low', mild: 'Moderate', moderate: 'High', high: 'Very High' };
    const stressMultMap = { Low: 1.0, Moderate: 1.05, High: 1.10, 'Very High': 1.15 };
    const stress = stressLabelMap[rawStress] || 'Moderate';
    const stressFactor = stressMultMap[stress];

    const heightM = height / 100;
    const bmi = Number((weight / (heightM * heightM)).toFixed(1));
    let bmiStatus = 'Normal';
    if (bmi < 18.5) bmiStatus = 'Underweight';
    else if (bmi >= 23 && bmi < 27.5) bmiStatus = 'Overweight';
    else if (bmi >= 27.5) bmiStatus = 'Obese range';

    const activityValueMap = {
        sedentary: 'sedentary',
        light: 'lightly active',
        moderate: 'moderately active',
        vigorous: 'very active',
    };
    const activityEl = document.querySelector('input[name="activity"]:checked');
    const activityRaw = activityEl ? String(activityEl.value).toLowerCase() : 'light';
    const activityLevel = activityValueMap[activityRaw] || 'lightly active';
    const activityFactor = activityEl ? parseFloat(activityEl.dataset.factor) : 1.375;

    const occupationEl = document.querySelector('input[name="occupation"]:checked');
    const occupationRaw = occupationEl ? occupationEl.value : 'worker';
    const occupation = occupationRaw.charAt(0).toUpperCase() + occupationRaw.slice(1);

    const selectedConditions = Array.from(
        document.querySelectorAll('input[name="condition"]:checked')
    ).map((el) => el.value);

    const profileData = {
        age,
        gender,
        height_cm: height,
        weight_kg: weight,
        hba1c,
        bmi,
        bmiStatus,
        occupation,
        activity_level: activityLevel,
        activityFactor,
        stress,
        stressFactor,
        goal: 'maintain',
        nutritionalStatus: document.getElementById('nutritionalStatus').value,
        healthConditions: selectedConditions.length ? selectedConditions : ['None'],
        otherCondition: document.getElementById('otherCondition').value.trim(),
        hasCalculatedTargets: false,
    };

    const payload = {
        age,
        gender,
        height_cm: height,
        weight_kg: weight,
        hba1c,
        activity_level: activityLevel,
        stress: stress.toLowerCase(),
        stress_factor: stressFactor,
        goal: 'maintain',
    };

    try {
        const res = await fetch('/api/predict-targets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data && data.success) {
            const merged = {
                ...profileData,
                ...data,
                hasCalculatedTargets: true,
                autoCalculatedFromSurvey: true,
            };
            localStorage.setItem(scopedKey('nutriplan_user_profile'), JSON.stringify(merged));

            const historyKey = scopedKey('nutriplan_macro_history');
            const existingHistory = JSON.parse(localStorage.getItem(historyKey) || '[]');
            const record = {
                id: Date.now(),
                savedAt: new Date().toLocaleDateString('en-MY', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                }),
                ...merged,
            };
            existingHistory.unshift(record);
            localStorage.setItem(historyKey, JSON.stringify(existingHistory.slice(0, 10)));
            window.location.href = '/dashboard';
            return;
        }
    } catch {
        // Offline / fallback to local profile save
    }

    localStorage.setItem(scopedKey('nutriplan_user_profile'), JSON.stringify(profileData));
    window.location.href = '/dashboard';
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('weight').addEventListener('input', updateLiveBMI);
    document.getElementById('height').addEventListener('input', updateLiveBMI);
    document.getElementById('prevBtn').addEventListener('click', () => changeStep(-1));
    document.getElementById('nextBtn').addEventListener('click', () => changeStep(1));
    document.getElementById('condNone').addEventListener('change', function onNoneChange() {
        toggleNoneCondition(this);
    });
    document.querySelectorAll('.cond-item').forEach((item) => {
        item.addEventListener('change', uncheckNone);
    });
    document.getElementById('surveyForm').addEventListener('submit', handleSurveySubmit);
});