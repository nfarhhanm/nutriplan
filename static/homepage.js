// 1. Mobile Navigation Toggle
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileMenu = document.getElementById('mobileMenu');

if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
    });

    // Close mobile menu when a link is clicked
    document.querySelectorAll('.mobile-link').forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.add('hidden');
        });
    });
}

// 2. Switch Info Tabs (Diabetes vs Macronutrients)
function switchInfoTab(tab) {
    const diabetesContent = document.getElementById('tabDiabetesContent');
    const macroContent = document.getElementById('tabMacrosContent');
    const diabetesBtn = document.getElementById('tabDiabetesBtn');
    const macroBtn = document.getElementById('tabMacroBtn');

    if (tab === 'diabetes') {
        diabetesContent.classList.remove('hidden');
        macroContent.classList.add('hidden');
        diabetesBtn.classList.add('active');
        macroBtn.classList.remove('active');
    } else {
        macroContent.classList.remove('hidden');
        diabetesContent.classList.add('hidden');
        macroBtn.classList.add('active');
        diabetesBtn.classList.remove('active');
    }
}

// 3. TDEE & Macro Calculator (Mifflin-St Jeor Equation)
function calculateMacroTargets(e) {
    e.preventDefault();

    const age = parseFloat(document.getElementById('inputAge').value);
    const sex = document.getElementById('inputSex').value;
    const height = parseFloat(document.getElementById('inputHeight').value);
    const weight = parseFloat(document.getElementById('inputWeight').value);
    const activity = parseFloat(document.getElementById('inputActivity').value);
    const goal = document.getElementById('inputGoal').value;

    // Basal Metabolic Rate (BMR)
    let bmr = (10 * weight) + (6.25 * height) - (5 * age);
    bmr += (sex === 'male') ? 5 : -161;

    // Total Daily Energy Expenditure (TDEE)
    let tdee = bmr * activity;

    // Goal Adjustment
    if (goal === 'lose') {
        tdee *= 0.85;
    } else if (goal === 'gain') {
        tdee *= 1.10;
    }

    const calories = Math.round(tdee);

    // Diabetes-conscious balanced macro split (20% Protein, 45% Carbs, 35% Fat)
    const protein = Math.round((calories * 0.20) / 4);
    const carbs = Math.round((calories * 0.45) / 4);
    const fat = Math.round((calories * 0.35) / 9);
    const fibre = Math.round((calories / 1000) * 14); // ~14g per 1000 kcal

    // Update Hero Preview Card
    document.getElementById('heroCalDisplay').innerHTML = `${calories.toLocaleString()} <span>kcal</span>`;
    document.getElementById('heroProDisplay').textContent = `${protein}g`;
    document.getElementById('heroCarbDisplay').textContent = `${carbs}g`;
    document.getElementById('heroFatDisplay').textContent = `${fat}g`;
    document.getElementById('heroFibDisplay').textContent = `${fibre}g`;

    // Show Result Modal
    const container = document.getElementById('modalContent');
    container.innerHTML = `
        <div class="modal-body-center">
            <div class="modal-icon-circle">
                <i class="fa-solid fa-calculator"></i>
            </div>
            <h3 class="modal-title">Your Daily Targets</h3>
            <p class="modal-desc">
                Based on your profile, your estimated daily energy target is <strong>${calories.toLocaleString()} kcal</strong>:
                <br><br>
                Protein: <strong>${protein}g</strong> &bull; Carbs: <strong>${carbs}g</strong> &bull; Fat: <strong>${fat}g</strong> &bull; Fibre: <strong>${fibre}g</strong> &bull; Sugar: <strong>&le; 25g</strong>
            </p>
            <button onclick="closeModal()" class="btn btn-primary btn-full btn-sm">Done</button>
        </div>
    `;
    document.getElementById('appModal').classList.remove('hidden');
}

// 4. Malaysian Meal Log Simulation
function logMeal(calories, protein, carbs, fat, fibre, sugar, name) {
    const container = document.getElementById('modalContent');
    container.innerHTML = `
        <div class="modal-body-center">
            <div class="modal-icon-circle">
                <i class="fa-solid fa-circle-check"></i>
            </div>
            <h3 class="modal-title">Logged: ${name}</h3>
            <p class="modal-desc">
                Added ${calories} kcal (${carbs}g Carbs, ${protein}g Protein, ${fat}g Fat, ${fibre}g Fibre, ${sugar}g Sugar) to your current day demo tracker.
            </p>
            <button onclick="closeModal()" class="btn btn-primary btn-full btn-sm">Close</button>
        </div>
    `;
    document.getElementById('appModal').classList.remove('hidden');
}

// 5. Nutrient Education Modal
function openNutrientModal(title, description) {
    const container = document.getElementById('modalContent');
    container.innerHTML = `
        <div class="modal-body-center">
            <div class="modal-icon-circle">
                <i class="fa-solid fa-book-open"></i>
            </div>
            <h3 class="modal-title">${title}</h3>
            <p class="modal-desc">${description}</p>
            <button onclick="closeModal()" class="btn btn-primary btn-full btn-sm">Got it</button>
        </div>
    `;
    document.getElementById('appModal').classList.remove('hidden');
}

// 6. Auth Modal (Log In / Sign Up)
function openModal(type) {
    const container = document.getElementById('modalContent');
    const isLogin = type === 'logIn';

    container.innerHTML = `
        <div>
            <h3 class="modal-title">${isLogin ? 'Welcome Back' : 'Create an Account'}</h3>
            <p class="modal-desc" style="margin-top: 0.25rem;">
                ${isLogin ? 'Log in to view your saved nutrition targets.' : 'Sign up to save your personalized macro goals.'}
            </p>
            <form class="modal-form" onsubmit="handleAuthSubmit(event, '${type}')">
                ${!isLogin ? `
                <div class="form-field">
                    <label>Full Name</label>
                    <input type="text" placeholder="Your name" required>
                </div>` : ''}
                <div class="form-field">
                    <label>Email Address</label>
                    <input type="email" placeholder="you@example.com" required>
                </div>
                <div class="form-field">
                    <label>Password</label>
                    <input type="password" placeholder="••••••••" required>
                </div>
                <button type="submit" class="btn btn-primary btn-full btn-sm">
                    ${isLogin ? 'Log In' : 'Sign Up'}
                </button>
            </form>
        </div>
    `;
    document.getElementById('appModal').classList.remove('hidden');
}

function handleAuthSubmit(e, type) {
    e.preventDefault();
    const container = document.getElementById('modalContent');
    container.innerHTML = `
        <div class="modal-body-center">
            <div class="modal-icon-circle">
                <i class="fa-solid fa-check"></i>
            </div>
            <h3 class="modal-title">${type === 'logIn' ? 'Logged In!' : 'Account Created!'}</h3>
            <p class="modal-desc">Prototype authentication successful.</p>
            <button onclick="closeModal()" class="btn btn-primary btn-sm">Continue</button>
        </div>
    `;
}

// 7. Contact Form Submission
function handleContactSubmit(e) {
    e.preventDefault();
    e.target.reset();
    const container = document.getElementById('modalContent');
    container.innerHTML = `
        <div class="modal-body-center">
            <div class="modal-icon-circle">
                <i class="fa-solid fa-check"></i>
            </div>
            <h3 class="modal-title">Message Sent!</h3>
            <p class="modal-desc">Thank you for reaching out to NutriPlan. Our team will get back to you shortly.</p>
            <button onclick="closeModal()" class="btn btn-primary btn-sm">Close</button>
        </div>
    `;
    document.getElementById('appModal').classList.remove('hidden');
}

// 8. Modal Close Controls
function closeModal() {
    document.getElementById('appModal').classList.add('hidden');
}

function handleBackdropClick(e) {
    if (e.target.id === 'appModal') {
        closeModal();
    }
}