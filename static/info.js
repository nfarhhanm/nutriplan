const SESSION_KEY = "nutriplan_session_user";

const TOPIC_DETAILS = {
    causes: {
        eyebrow: "DIABETES BASICS",
        title: "How Someone Gets Diabetes",
        summary: "Diabetes happens when the body either cannot produce enough insulin or cannot use insulin effectively (insulin resistance). Genetics plays a role, but it is rarely the only factor.",
        boxes: [
            { label: "Type 1 Diabetes", text: "An autoimmune condition where the immune system destroys insulin-producing cells in the pancreas. Usually not caused by diet or lifestyle; requires insulin therapy." },
            { label: "Type 2 Diabetes (Most Common)", text: "Driven by a mix of family history (genetics), excess visceral/belly fat, frequent refined carb or sugary drink intake, sedentary habits, and increasing age." },
            { label: "Other Risk Factors", text: "History of gestational diabetes (GDM), high blood pressure, abnormal cholesterol levels, chronic stress, and poor sleep." }
        ],
        source: "Sources: International Diabetes Federation (IDF) & Diabic"
    },
    symptoms: {
        eyebrow: "EARLY DETECTION",
        title: "Common Symptoms of Diabetes",
        summary: "Type 2 diabetes can develop silently over years. Knowing the warning signs helps you get screened early with a doctor.",
        boxes: [
            { label: "Classic Signs", text: "Frequent urination (especially at night), excessive thirst, unexplained weight loss, and feeling constantly hungry even after eating." },
            { label: "Everyday Warning Signs", text: "Persistent tiredness/fatigue, blurry vision, slow-healing cuts or sores, and tingling or numbness in the hands or feet." },
            { label: "What To Do", text: "If you notice several of these signs, schedule a simple fasting blood glucose or HbA1c test at your nearest Klinik Kesihatan or clinic." }
        ],
        source: "Sources: Diabic & IDF"
    },
    malaysia: {
        eyebrow: "MALAYSIA AWARENESS",
        title: "Why Diabetes Awareness Matters in Malaysia",
        summary: "Malaysia's rich food culture often combines refined white carbohydrates (white rice, noodles, roti canai) with sweetened drinks (teh tarik, Milo ais, bubble tea) and late-night suppers.",
        boxes: [
            { label: "Frequent Glucose Spikes", text: "Stacking refined carbs with sugary beverages throughout the day keeps insulin levels constantly elevated, speeding up insulin resistance." },
            { label: "Portion Blindness", text: "Many everyday restaurant meals contain double the recommended carbohydrate portion and very little fibre/vegetables." },
            { label: "Prevention Works", text: "Small, consistent swaps—like Suku Suku Separuh and ordering 'kosong'—make a massive long-term difference." }
        ],
        source: "Source: Ministry of Health Malaysia (KKM)"
    },
    remission: {
        eyebrow: "CONTROL & REMISSION",
        title: "Can Diabetes Be Cured? How to Improve It",
        summary: "There is currently no permanent 'cure' for diabetes. Type 1 requires lifelong insulin. However, Type 2 diabetes can often be significantly improved—and in some cases put into remission—through sustained weight loss and lifestyle changes.",
        boxes: [
            { label: "1. Food Quality & Portions", text: "Use the Suku Suku Separuh plate guide, choose Low-GI carbs (brown rice, oats), pair carbs with protein and fibre, and keep free sugar ≤ 25g/day." },
            { label: "2. Move Every Day", text: "Aim for at least 150 minutes/week of moderate activity plus a simple 10–15 minute walk after lunch or dinner to help muscles clear glucose." },
            { label: "3. Medical Follow-Up", text: "Never stop prescribed medication or insulin on your own. Track trends with your doctor and celebrate steady HbA1c improvements." }
        ],
        source: "Sources: IDF & Diabic"
    },
    hba1c: {
        eyebrow: "LAB TEST EXPLAINED",
        title: "What Is HbA1c?",
        summary: "HbA1c (glycated haemoglobin) measures how much glucose is attached to your red blood cells. Because red blood cells live for about 2–3 months, it gives a big-picture average of your blood sugar.",
        visualHtml: `
            <div class="hba1c-mini-scale">
                <div class="hba1c-seg seg-normal"><strong>&lt; 5.7%</strong><span>Normal Range</span></div>
                <div class="hba1c-seg seg-pre"><strong>5.7% – 6.4%</strong><span>Prediabetes</span></div>
                <div class="hba1c-seg seg-diab"><strong>&ge; 6.5%</strong><span>Diabetes</span></div>
            </div>
        `,
        boxes: [
            { label: "Why It Matters", text: "Unlike a single finger-prick reading (which changes hourly), HbA1c shows whether your daily habits are working over months." },
            { label: "How Often To Test", text: "People managing diabetes are typically checked every 3–6 months depending on their doctor's guidance." },
            { label: "Note on Ranges", text: "Target HbA1c goals are personalized by your doctor based on age, pregnancy, and overall health." }
        ],
        source: "Source: International Diabetes Federation (IDF)"
    },
    foods: {
        eyebrow: "MALAYSIAN FOOD GUIDE",
        title: "Good vs. Bad Foods (Including Durian)",
        summary: "No single food instantly causes diabetes—what matters is glycemic index (GI), total carbohydrates, fibre, and portion size.",
        boxes: [
            { label: "Foods to Prioritize (Good)", text: "Ulam, kangkung, sawi, broccoli, ikan kembung, grilled chicken, eggs, tofu, tempeh, oats, lentils (dhal), and low-GI fruits like guava or green apple." },
            { label: "Foods to Limit (High Spike)", text: "Sugary drinks (teh tarik, sirap, 3-in-1), white bread, pastries, deep-fried snacks, kuih manis, and large portions of white rice." },
            { label: "What About Durian?", text: "Durian is dense in both carbs/natural sugars and calories. Eating too much at once spikes blood sugar quickly. If you have diabetes, limit it to 1–2 small seeds occasionally and avoid pairing it with sweet drinks or pulut." }
        ],
        source: "Sources: KKM Pinggan Sihat Malaysia & Diabic"
    },
    maltodextrin: {
        eyebrow: "INGREDIENT ALERT",
        title: "Maltodextrin in Everyday Desserts & Drinks",
        summary: "Maltodextrin is a heavily processed starch powder used as a thickener, filler, or stabilizer in many ice creams, soft-serve mixes, instant beverage powders, sauces, and packaged snacks.",
        boxes: [
            { label: "Why It Spikes Blood Sugar", text: "Even though it doesn't always taste as sweet as table sugar, maltodextrin has a very high Glycemic Index (often around 85–105—higher than plain white sugar), so it digests and raises blood glucose very quickly." },
            { label: "Where You Might Find It", text: "Commercial creamy dessert mixes, boba/milk tea powders, instant coffee/chocolate sachets, and processed snack seasonings." },
            { label: "Smart Takeaway", text: "Always check ingredient labels on packaged foods. Enjoy sweet dessert drinks occasionally, ask for 0% or reduced sugar, and don't make them a daily habit." }
        ],
        source: "Source: Nutrition Label & Glycemic Index Reference"
    },
    gdm: {
        eyebrow: "PREGNANCY CARE",
        title: "Diabetes in Pregnant Women (Gestational Diabetes / GDM)",
        summary: "Gestational Diabetes Mellitus (GDM) occurs when pregnancy hormones make the mother's body more resistant to insulin during pregnancy, even if she didn't have diabetes before.",
        boxes: [
            { label: "Why Screening Matters", text: "In Malaysia, Klinik Kesihatan routinely screens pregnant women using an Oral Glucose Tolerance Test (OGTT). Unmanaged high sugar can affect both mother and baby's growth." },
            { label: "Safe Management", text: "Most cases are managed with balanced Low-GI meals, smaller frequent portions, gentle walking, blood sugar monitoring, and insulin if prescribed by a doctor." },
            { label: "After Delivery", text: "Blood sugar usually returns to normal after birth, but women who had GDM have a higher future risk of Type 2 diabetes and benefit from yearly check-ups." }
        ],
        source: "Sources: IDF & KKM"
    },
    nutrients: {
        eyebrow: "NUTRITION BASICS",
        title: "The 5 Core Nutrients",
        summary: "Every meal balances macronutrients, fibre, and free sugar to keep energy steady and blood glucose controlled.",
        boxes: [
            { label: "Protein & Fat", text: "Protein (fish, eggs, tofu, chicken) preserves muscle and slows glucose absorption (~25–30%). Healthy fats support hormones and satiety (~30%)." },
            { label: "Carbs & Fibre", text: "Carbohydrates are your main fuel (~40% in diabetes-aware mode). Fibre (ulam, oats, veg) slows carb digestion—aim for ~14g per 1,000 kcal." },
            { label: "Free Sugar Limit", text: "Added/free sugars spike glucose fast with low fullness. Aim for ≤ 25g/day by swapping sweet drinks to kosong or kurang manis." }
        ],
        source: "Sources: KKM, AHA & WHO"
    },
    lifestyle: {
        eyebrow: "DAILY HABITS",
        title: "Lifestyle, Stress & Movement",
        summary: "Managing blood sugar isn't just about what's on your plate—stress hormones, sleep, and post-meal movement all play a direct role.",
        boxes: [
            { label: "Stress & Cortisol", text: "Chronic stress releases cortisol, which raises fasting blood glucose and triggers cravings for refined carbs." },
            { label: "Post-Meal Walk", text: "A light 10–15 minute walk after lunch or dinner helps your leg muscles absorb glucose directly from your bloodstream." },
            { label: "Meal Timing & Sleep", text: "Consistent meal times and 7–8 hours of quality sleep help keep insulin sensitivity steadier." }
        ],
        source: "Sources: Diabic & IDF"
    }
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

function openTopicDetail(topicKey) {
    const info = TOPIC_DETAILS[topicKey];
    const panel = document.getElementById("topicDetailPanel");
    if (!info || !panel) return;

    document.getElementById("detailEyebrow").textContent = info.eyebrow;
    document.getElementById("detailTitle").textContent = info.title;
    document.getElementById("detailSummary").textContent = info.summary;
    document.getElementById("detailSource").textContent = info.source;

    const visualSlot = document.getElementById("detailVisualSlot");
    if (info.visualHtml) {
        visualSlot.innerHTML = info.visualHtml;
        visualSlot.classList.remove("is-hidden");
    } else {
        visualSlot.innerHTML = "";
        visualSlot.classList.add("is-hidden");
    }

    const boxesGrid = document.getElementById("detailBoxesGrid");
    boxesGrid.innerHTML = info.boxes
        .map(
            (b) => `
            <div class="nutrient-detail-box">
                <strong>${b.label}</strong>
                <span>${b.text}</span>
            </div>`
        )
        .join("");

    panel.classList.remove("is-hidden");
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function filterTopics(category, searchText) {
    const cards = document.querySelectorAll(".topic-card");
    const q = (searchText || "").trim().toLowerCase();
    let visibleCount = 0;

    cards.forEach((card) => {
        const catMatch = category === "all" || card.dataset.category === category;
        const haystack = (card.textContent + " " + (card.dataset.keywords || "")).toLowerCase();
        const textMatch = !q || haystack.includes(q);
        const show = catMatch && textMatch;
        card.classList.toggle("is-hidden", !show);
        if (show) visibleCount += 1;
    });

    document.getElementById("noResultsMsg")?.classList.toggle("is-hidden", visibleCount > 0);
}

document.addEventListener("DOMContentLoaded", () => {
    syncHeaderUser();

    let activeCategory = "all";
    const searchInput = document.getElementById("infoSearchInput");

    document.querySelectorAll(".hub-cat-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".hub-cat-btn").forEach((b) => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            activeCategory = btn.getAttribute("data-cat") || "all";
            filterTopics(activeCategory, searchInput?.value || "");
            document.getElementById("topicDetailPanel")?.classList.add("is-hidden");
        });
    });

    searchInput?.addEventListener("input", () => {
        filterTopics(activeCategory, searchInput.value);
    });

    document.getElementById("topicCardsGrid")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-topic]");
        if (!btn) return;
        openTopicDetail(btn.getAttribute("data-topic"));
    });

    document.getElementById("closeDetailBtn")?.addEventListener("click", () => {
        document.getElementById("topicDetailPanel")?.classList.add("is-hidden");
    });
});