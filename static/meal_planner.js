const PROFILE_KEY = "nutriplan_user_profile";
const SESSION_KEY = "nutriplan_session_user";
const DAILY_LOG_KEY = "nutriplan_daily_log";
const LOGGED_MEALS_KEY = "nutriplan_logged_meals";
const MEAL_PLAN_KEY = "nutriplan_meal_plan";
const PLAN_RESET_FLAG = "nutriplan_meal_plan_cleared_v1";

function getMealPlannerScope() {
    try {
        const raw =
            localStorage.getItem("nutriplan_active_user") ||
            localStorage.getItem(SESSION_KEY);
        const user = raw ? JSON.parse(raw) : null;
        const id = user && (user.user_id || user.email);
        return id ? String(id).trim().toLowerCase() : "guest";
    } catch {
        return "guest";
    }
}

function scopedPlannerKey(baseKey) {
    return `${baseKey}::${getMealPlannerScope()}`;
}

const DAILY_GL_LOW_MAX = 80;
const DAILY_GL_MOD_MAX = 100;

const FOOD_LIBRARY = [
    { "id": "half-boiled-eggs-toast", "name": "2 Half-Boiled Eggs & 2 Wholemeal Toast", "category": "High Protein", "calories": 290.0, "protein": 18.0, "carbs": 28.0, "fat": 11.0, "fibre": 4.0, "sugar": 2.0, "gi": "Low GI" },
    { "id": "almond-butter", "name": "Almond Butter", "category": "Drinks & Snacks", "calories": 614.0, "protein": 20.0, "carbs": 19.0, "fat": 55.0, "fibre": 11.6, "sugar": 1.5, "gi": "Low GI" },
    { "id": "almond-milk", "name": "Almond Milk", "category": "Drinks & Snacks", "calories": 39.0, "protein": 1.0, "carbs": 1.5, "fat": 3.0, "fibre": 0.6, "sugar": 0.1, "gi": "Low GI" },
    { "id": "almonds", "name": "Almonds", "category": "Drinks & Snacks", "calories": 579.0, "protein": 21.2, "carbs": 21.6, "fat": 49.9, "fibre": 12.5, "sugar": 1.7, "gi": "Low GI" },
    { "id": "apple", "name": "Apple", "category": "Drinks & Snacks", "calories": 52.0, "protein": 0.3, "carbs": 14.0, "fat": 0.2, "fibre": 2.4, "sugar": 9.1, "gi": "Low GI" },
    { "id": "ayam-masak-lemak", "name": "Ayam masak lemak", "category": "Low-GI", "calories": 157.0, "protein": 9.81, "carbs": 0.77, "fat": 12.79, "fibre": 0.66, "sugar": 0.43, "gi": "Low GI" },
    { "id": "ayam-masak-merah", "name": "Ayam masak merah", "category": "Low-GI", "calories": 123.0, "protein": 10.5, "carbs": 3.3, "fat": 7.5, "fibre": 3.6, "sugar": 2.8, "gi": "Low GI" },
    { "id": "ayam-panggang-with-rice", "name": "Ayam panggang with rice (chicken only)", "category": "Low-GI", "calories": 238.0, "protein": 24.51, "carbs": 3.56, "fat": 13.96, "fibre": 0.0, "sugar": 2.8, "gi": "Low GI" },
    { "id": "ayam-penyet-with-rice", "name": "Ayam penyet with rice", "category": "Medium-GI", "calories": 185.0, "protein": 10.45, "carbs": 19.53, "fat": 6.75, "fibre": 1.92, "sugar": 0.9, "gi": "Medium GI" },
    { "id": "baked-pumpkin-cake", "name": "Baked Pumpkin Cake", "category": "Drinks & Snacks", "calories": 115.0, "protein": 4.0, "carbs": 20.2, "fat": 2.0, "fibre": 0.8, "sugar": 9.1, "gi": "High GI" },
    { "id": "banana", "name": "Banana", "category": "Drinks & Snacks", "calories": 96.0, "protein": 1.1, "carbs": 23.0, "fat": 0.2, "fibre": 2.6, "sugar": 15.0, "gi": "Low GI" },
    { "id": "banana-cake", "name": "Banana cake", "category": "High-GI", "calories": 379.0, "protein": 5.38, "carbs": 40.65, "fat": 21.65, "fibre": 0.0, "sugar": 23.35, "gi": "High GI" },
    { "id": "barbecued-chicken-wing", "name": "Barbecued chicken wing", "category": "Low-GI", "calories": 232.0, "protein": 26.8, "carbs": 2.6, "fat": 12.7, "fibre": 0.0, "sugar": 1.8, "gi": "Low GI" },
    { "id": "beef-burger-with-fries", "name": "Beef burger with fries", "category": "Medium-GI", "calories": 266.0, "protein": 10.68, "carbs": 18.3, "fat": 16.51, "fibre": 2.6, "sugar": 2.65, "gi": "Medium GI" },
    { "id": "beef-in-soya-sauce", "name": "Beef in Soya Sauce", "category": "Low-GI", "calories": 231.0, "protein": 30.0, "carbs": 0.0, "fat": 100.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "beef-rice-bowl", "name": "Beef rice bowl", "category": "Medium-GI", "calories": 178.0, "protein": 7.66, "carbs": 20.58, "fat": 6.6, "fibre": 2.78, "sugar": 1.3, "gi": "Medium GI" },
    { "id": "beehoon", "name": "Beehoon (soup)", "category": "Low-GI", "calories": 23.0, "protein": 2.13, "carbs": 2.46, "fat": 0.4, "fibre": 0.6, "sugar": 0.4, "gi": "Low GI" },
    { "id": "beehoon-soto", "name": "Beehoon soto", "category": "Medium-GI", "calories": 89.0, "protein": 4.8, "carbs": 11.03, "fat": 2.9, "fibre": 1.56, "sugar": 0.71, "gi": "Medium GI" },
    { "id": "big-breakfast", "name": "Big breakfast (scrambled eggs, english muffin, patty)", "category": "Medium-GI", "calories": 217.0, "protein": 12.89, "carbs": 17.06, "fat": 10.79, "fibre": 2.31, "sugar": 1.93, "gi": "Medium GI" },
    { "id": "boiled-egg-roasted-peanuts", "name": "Boiled egg + roasted peanuts", "category": "Drinks & Snacks", "calories": 267.3, "protein": 17.8, "carbs": 9.9, "fat": 14.8, "fibre": 4.0, "sugar": 1.0, "gi": "Low GI" },
    { "id": "boiled-tongkol-fish", "name": "Boiled Tongkol Fish", "category": "Low-GI", "calories": 84.0, "protein": 13.2, "carbs": 7.8, "fat": 0.0, "fibre": 0.6, "sugar": 0.8, "gi": "Low GI" },
    { "id": "broccoli", "name": "Broccoli", "category": "Low-GI", "calories": 55.0, "protein": 4.2, "carbs": 11.0, "fat": 0.6, "fibre": 2.6, "sugar": 0.9, "gi": "Low GI" },
    { "id": "brownie", "name": "Brownie", "category": "High-GI", "calories": 463.0, "protein": 6.69, "carbs": 44.09, "fat": 28.1, "fibre": 3.67, "sugar": 32.6, "gi": "High GI" },
    { "id": "brown-rice", "name": "Brown Rice", "category": "Malaysian", "calories": 216.0, "protein": 5.0, "carbs": 45.8, "fat": 1.8, "fibre": 3.5, "sugar": 3.7, "gi": "Medium GI" },
    { "id": "brown-rice-grilled-chicken-curry-salad", "name": "Brown rice + grilled chicken curry + salad", "category": "High Protein", "calories": 475.2, "protein": 31.7, "carbs": 49.5, "fat": 13.9, "fibre": 5.9, "sugar": 5.0, "gi": "Medium GI" },
    { "id": "butter-chicken", "name": "Butter chicken", "category": "Low-GI", "calories": 148.0, "protein": 10.05, "carbs": 6.07, "fat": 9.27, "fibre": 1.65, "sugar": 3.68, "gi": "Low GI" },
    { "id": "cabbage-soup", "name": "Cabbage Soup", "category": "Low-GI", "calories": 25.0, "protein": 1.2, "carbs": 6.0, "fat": 0.1, "fibre": 2.0, "sugar": 0.5, "gi": "Low GI" },
    { "id": "carrot", "name": "Carrot", "category": "Low-GI", "calories": 41.0, "protein": 0.9, "carbs": 10.0, "fat": 0.2, "fibre": 2.8, "sugar": 0.8, "gi": "Low GI" },
    { "id": "cashewnut-pajeri", "name": "Cashewnut Pajeri", "category": "Low-GI", "calories": 516.0, "protein": 17.8, "carbs": 88.7, "fat": 10.0, "fibre": 16.0, "sugar": 13.3, "gi": "Low GI" },
    { "id": "chendol", "name": "Chendol", "category": "Medium-GI", "calories": 81.0, "protein": 1.47, "carbs": 10.06, "fat": 3.15, "fibre": 3.34, "sugar": 4.65, "gi": "Medium GI" },
    { "id": "cheesecake", "name": "Cheesecake", "category": "High-GI", "calories": 351.0, "protein": 5.86, "carbs": 23.63, "fat": 25.8, "fibre": 0.58, "sugar": 13.4, "gi": "High GI" },
    { "id": "chickpeas", "name": "Chickpeas", "category": "Low-GI", "calories": 269.0, "protein": 15.0, "carbs": 45.0, "fat": 4.2, "fibre": 12.2, "sugar": 3.6, "gi": "Low GI" },
    { "id": "chicken-breast", "name": "Chicken Breast", "category": "Low-GI", "calories": 165.0, "protein": 31.0, "carbs": 0.0, "fat": 3.6, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "chicken-burger-with-fries", "name": "Chicken burger with fries", "category": "Medium-GI", "calories": 275.0, "protein": 9.06, "carbs": 24.12, "fat": 15.51, "fibre": 2.44, "sugar": 2.26, "gi": "Medium GI" },
    { "id": "chicken-chop-with-sauce", "name": "Chicken chop with sauce", "category": "Low-GI", "calories": 205.0, "protein": 23.2, "carbs": 1.8, "fat": 11.7, "fibre": 0.7, "sugar": 0.0, "gi": "Low GI" },
    { "id": "madras-chicken-curry", "name": "Chicken Curry", "category": "Low-GI", "calories": 229.0, "protein": 20.0, "carbs": 23.8, "fat": 6.0, "fibre": 1.9, "sugar": 2.4, "gi": "Low GI" },
    { "id": "chicken-kurma", "name": "Chicken Kurma", "category": "Low-GI", "calories": 392.0, "protein": 28.0, "carbs": 0.0, "fat": 250.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "chicken-nugget", "name": "Chicken Nugget", "category": "Medium-GI", "calories": 288.0, "protein": 13.9, "carbs": 20.8, "fat": 16.7, "fibre": 0.3, "sugar": 7.1, "gi": "Medium GI" },
    { "id": "rendang-tok", "name": "Chicken Rendang", "category": "Low-GI", "calories": 266.0, "protein": 30.5, "carbs": 9.0, "fat": 12.0, "fibre": 0.7, "sugar": 0.9, "gi": "Low GI" },
    { "id": "sambal-chicken", "name": "Chicken Sambal", "category": "Low-GI", "calories": 206.0, "protein": 22.88, "carbs": 1.4, "fat": 12.09, "fibre": 1.57, "sugar": 0.12, "gi": "Low GI" },
    { "id": "chicken-satay", "name": "Chicken Satay", "category": "High-GI", "calories": 223.0, "protein": 21.8, "carbs": 16.38, "fat": 7.4, "fibre": 1.92, "sugar": 16.3, "gi": "High GI" },
    { "id": "claypot-chicken", "name": "Claypot chicken", "category": "Low-GI", "calories": 110.0, "protein": 11.75, "carbs": 1.03, "fat": 6.54, "fibre": 1.18, "sugar": 0.5, "gi": "Low GI" },
    { "id": "claypot-chicken-rice", "name": "Claypot chicken rice", "category": "Medium-GI", "calories": 175.0, "protein": 12.35, "carbs": 17.81, "fat": 5.25, "fibre": 3.69, "sugar": 0.2, "gi": "Medium GI" },
    { "id": "cucumber", "name": "Cucumber", "category": "Low-GI", "calories": 16.0, "protein": 0.7, "carbs": 3.6, "fat": 0.1, "fibre": 0.5, "sugar": 0.3, "gi": "Low GI" },
    { "id": "cucumber-pickle", "name": "Cucumber Pickle", "category": "Low-GI", "calories": 311.0, "protein": 5.5, "carbs": 0.0, "fat": 100.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "curried-fish", "name": "Curried Fish", "category": "Low-GI", "calories": 193.0, "protein": 15.0, "carbs": 13.9, "fat": 8.6, "fibre": 1.1, "sugar": 1.4, "gi": "Low GI" },
    { "id": "dagang-rice", "name": "Dagang Rice", "category": "Malaysian", "calories": 311.0, "protein": 5.5, "carbs": 0.0, "fat": 100.0, "fibre": 0.0, "sugar": 0.0, "gi": "High GI" },
    { "id": "daging-masak-kicap", "name": "Daging masak kicap", "category": "Low-GI", "calories": 95.0, "protein": 7.88, "carbs": 3.78, "fat": 5.36, "fibre": 1.86, "sugar": 3.34, "gi": "Low GI" },
    { "id": "daging-masak-merah", "name": "Daging masak merah", "category": "Medium-GI", "calories": 199.0, "protein": 19.63, "carbs": 11.21, "fat": 8.36, "fibre": 1.43, "sugar": 10.99, "gi": "Medium GI" },
    { "id": "egg-fried-rice", "name": "Egg fried rice", "category": "High-GI", "calories": 217.0, "protein": 6.95, "carbs": 27.64, "fat": 8.71, "fibre": 0.51, "sugar": 0.0, "gi": "High GI" },
    { "id": "eggplant", "name": "Eggplant", "category": "Drinks & Snacks", "calories": 25.0, "protein": 1.0, "carbs": 6.0, "fat": 0.2, "fibre": 3.0, "sugar": 0.5, "gi": "Low GI" },
    { "id": "eggs", "name": "Eggs", "category": "Drinks & Snacks", "calories": 78.0, "protein": 6.0, "carbs": 0.6, "fat": 5.3, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "fish-porridge", "name": "Fish Porridge", "category": "High Protein", "calories": 322.0, "protein": 18.0, "carbs": 37.8, "fat": 11.0, "fibre": 1.9, "sugar": 1.9, "gi": "High GI" },
    { "id": "fried-chicken", "name": "Fried chicken (1 pc)", "category": "Low-GI", "calories": 215.0, "protein": 19.75, "carbs": 6.42, "fat": 12.25, "fibre": 0.66, "sugar": 0.36, "gi": "Low GI" },
    { "id": "fried-chicken-with-mashed-potato", "name": "Fried chicken (2 pc) with mashed potato", "category": "Medium-GI", "calories": 203.0, "protein": 13.55, "carbs": 11.66, "fat": 11.36, "fibre": 0.4, "sugar": 0.42, "gi": "Medium GI" },
    { "id": "glutinous-rice-ketupat-in-palas-leaves", "name": "Glutinous Rice Ketupat in Palas Leaves", "category": "Malaysian", "calories": 667.0, "protein": 12.5, "carbs": 90.3, "fat": 28.4, "fibre": 4.5, "sugar": 4.5, "gi": "High GI" },
    { "id": "grapes", "name": "Grapes", "category": "Low-GI", "calories": 69.0, "protein": 0.7, "carbs": 18.0, "fat": 0.2, "fibre": 0.9, "sugar": 11.7, "gi": "Low GI" },
    { "id": "green-beans", "name": "Green Beans", "category": "Low-GI", "calories": 31.0, "protein": 1.8, "carbs": 7.0, "fat": 0.2, "fibre": 3.4, "sugar": 0.6, "gi": "Low GI" },
    { "id": "almonds-apple", "name": "Green Apple & Handful of Roasted Almonds", "category": "Drinks & Snacks", "calories": 165.0, "protein": 5.0, "carbs": 18.0, "fat": 9.0, "fibre": 5.0, "sugar": 10.0, "gi": "Low GI" },
    { "id": "greek-yogurt", "name": "Greek Yogurt", "category": "Drinks & Snacks", "calories": 59.0, "protein": 10.0, "carbs": 3.6, "fat": 0.4, "fibre": 0.0, "sugar": 0.3, "gi": "Low GI" },
    { "id": "ayam-percik-suku", "name": "Grilled Ayam Percik & Stir-Fried Kangkung", "category": "Malaysian", "calories": 460.0, "protein": 36.0, "carbs": 42.0, "fat": 15.0, "fibre": 6.0, "sugar": 4.0, "gi": "Low GI" },
    { "id": "grilled-beef-kelantanese-style", "name": "Grilled Beef", "category": "Low-GI", "calories": 305.0, "protein": 51.5, "carbs": 0.0, "fat": 30.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "chicken-chop-veg", "name": "Grilled Chicken Chop with Steamed Broccoli", "category": "High Protein", "calories": 430.0, "protein": 38.0, "carbs": 26.0, "fat": 18.0, "fibre": 6.0, "sugar": 3.0, "gi": "Low GI" },
    { "id": "grilled-chicken-with-gravy", "name": "Grilled Chicken with Gravy", "category": "Low-GI", "calories": 638.0, "protein": 79.0, "carbs": 17.5, "fat": 28.0, "fibre": 1.4, "sugar": 1.8, "gi": "Low GI" },
    { "id": "grilled-fish-saut-ed-vegetables", "name": "Grilled fish + sautéed vegetables", "category": "Low-GI", "calories": 346.5, "protein": 29.7, "carbs": 14.8, "fat": 13.9, "fibre": 5.9, "sugar": 1.5, "gi": "Low GI" },
    { "id": "ikan-bakar-brown-rice", "name": "Grilled Ikan Kembung, Brown Rice & Ulam", "category": "Low-GI", "calories": 440.0, "protein": 35.0, "carbs": 48.0, "fat": 11.0, "fibre": 7.0, "sugar": 2.0, "gi": "Low GI" },
    { "id": "grilled-kembung-fish-in-banana-leaf", "name": "Grilled Kembung Fish in Banana Leaf", "category": "Drinks & Snacks", "calories": 96.0, "protein": 14.0, "carbs": 4.1, "fat": 2.6, "fibre": 0.3, "sugar": 0.4, "gi": "Low GI" },
    { "id": "grilled-salmon", "name": "Grilled Salmon", "category": "Low-GI", "calories": 206.0, "protein": 22.2, "carbs": 0.0, "fat": 13.4, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "grilled-tofu-saut-ed-vegetables", "name": "Grilled tofu + sautéed vegetables", "category": "Low-GI", "calories": 316.8, "protein": 21.8, "carbs": 17.8, "fat": 11.9, "fibre": 6.9, "sugar": 1.8, "gi": "Low GI" },
    { "id": "ikan-masak-pedas", "name": "Ikan masak pedas", "category": "Low-GI", "calories": 109.0, "protein": 11.0, "carbs": 2.6, "fat": 6.1, "fibre": 2.1, "sugar": 0.0, "gi": "Low GI" },
    { "id": "johor-laksa", "name": "Johor Laksa", "category": "Malaysian", "calories": 418.0, "protein": 25.0, "carbs": 0.0, "fat": 60.0, "fibre": 0.0, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "johor-mee-bandung", "name": "Johor Mee Bandung", "category": "Malaysian", "calories": 309.0, "protein": 19.0, "carbs": 0.0, "fat": 150.0, "fibre": 0.0, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "ketupat", "name": "Ketupat", "category": "Medium-GI", "calories": 92.0, "protein": 2.3, "carbs": 20.8, "fat": 0.0, "fibre": 1.0, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "korean-beef-bulgogi", "name": "Korean beef bulgogi (with rice)", "category": "Medium-GI", "calories": 189.0, "protein": 7.31, "carbs": 16.26, "fat": 10.55, "fibre": 1.98, "sugar": 2.24, "gi": "Medium GI" },
    { "id": "korean-chicken-bulgogi", "name": "Korean chicken bulgogi (with rice)", "category": "Medium-GI", "calories": 132.0, "protein": 8.3, "carbs": 14.6, "fat": 4.49, "fibre": 2.4, "sugar": 3.6, "gi": "Medium GI" },
    { "id": "kuih-koci", "name": "Kuih Koci", "category": "Drinks & Snacks", "calories": 92.0, "protein": 2.6, "carbs": 18.1, "fat": 1.0, "fibre": 0.7, "sugar": 8.1, "gi": "High GI" },
    { "id": "kuih-sepang", "name": "Kuih Sepang", "category": "Drinks & Snacks", "calories": 247.0, "protein": 3.6, "carbs": 55.9, "fat": 1.0, "fibre": 2.2, "sugar": 25.2, "gi": "High GI" },
    { "id": "laksam", "name": "Laksam", "category": "Malaysian", "calories": 720.0, "protein": 35.5, "carbs": 100.4, "fat": 19.6, "fibre": 6.0, "sugar": 8.0, "gi": "Medium GI" },
    { "id": "lamb-chop", "name": "Lamb chop", "category": "Low-GI", "calories": 286.0, "protein": 28.16, "carbs": 0.0, "fat": 19.33, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "layered-jelly-with-pandan-and-mango", "name": "Layered Jelly with Pandan and Mango", "category": "Drinks & Snacks", "calories": 96.0, "protein": 2.8, "carbs": 0.0, "fat": 20.0, "fibre": 0.0, "sugar": 0.0, "gi": "High GI" },
    { "id": "lean-beef", "name": "Lean Beef", "category": "Low-GI", "calories": 250.0, "protein": 26.0, "carbs": 0.0, "fat": 17.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "lentils", "name": "Lentils", "category": "Low-GI", "calories": 116.0, "protein": 9.0, "carbs": 20.0, "fat": 0.4, "fibre": 7.9, "sugar": 1.6, "gi": "Low GI" },
    { "id": "mamak-style-fried-noodle", "name": "Mamak-style Fried Noodle", "category": "Malaysian", "calories": 494.0, "protein": 29.6, "carbs": 62.4, "fat": 14.0, "fibre": 3.7, "sugar": 5.0, "gi": "Medium GI" },
    { "id": "mango", "name": "Mango", "category": "Drinks & Snacks", "calories": 60.0, "protein": 0.8, "carbs": 15.0, "fat": 0.4, "fibre": 1.6, "sugar": 9.8, "gi": "Low GI" },
    { "id": "mango-juice", "name": "Mango Juice", "category": "Drinks & Snacks", "calories": 150.0, "protein": 1.0, "carbs": 35.0, "fat": 0.0, "fibre": 2.0, "sugar": 22.8, "gi": "Low GI" },
    { "id": "mango-kerabu", "name": "Mango Kerabu", "category": "Drinks & Snacks", "calories": 144.0, "protein": 8.0, "carbs": 12.2, "fat": 7.0, "fibre": 2.2, "sugar": 1.8, "gi": "Low GI" },
    { "id": "mango-lassi", "name": "Mango Lassi", "category": "Drinks & Snacks", "calories": 180.0, "protein": 5.0, "carbs": 30.0, "fat": 5.0, "fibre": 0.0, "sugar": 19.5, "gi": "Low GI" },
    { "id": "mango-pickle", "name": "Mango Pickle", "category": "Drinks & Snacks", "calories": 120.0, "protein": 1.0, "carbs": 27.0, "fat": 0.0, "fibre": 3.0, "sugar": 17.6, "gi": "Low GI" },
    { "id": "johor-mee-rebus", "name": "Mee Rebus", "category": "Malaysian", "calories": 382.0, "protein": 18.0, "carbs": 0.0, "fat": 250.0, "fibre": 0.0, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "minced-meat-gravy-with-potato", "name": "Minced Meat Gravy with Potato", "category": "Low-GI", "calories": 249.0, "protein": 18.0, "carbs": 0.0, "fat": 30.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "mushroom-curry", "name": "Mushroom Curry", "category": "Low-GI", "calories": 200.0, "protein": 8.0, "carbs": 15.0, "fat": 14.0, "fibre": 4.0, "sugar": 1.2, "gi": "Low GI" },
    { "id": "mushrooms", "name": "Mushrooms", "category": "Low-GI", "calories": 22.0, "protein": 3.1, "carbs": 3.3, "fat": 0.3, "fibre": 1.0, "sugar": 0.3, "gi": "Low GI" },
    { "id": "mushroom-soup", "name": "Mushroom Soup", "category": "Low-GI", "calories": 41.0, "protein": 3.9, "carbs": 6.6, "fat": 0.7, "fibre": 1.6, "sugar": 0.5, "gi": "Low GI" },
    { "id": "nasi-briyani", "name": "Nasi briyani (chicken)", "category": "Medium-GI", "calories": 150.0, "protein": 7.13, "carbs": 13.84, "fat": 6.9, "fibre": 2.07, "sugar": 0.5, "gi": "Medium GI" },
    { "id": "nasi-goreng", "name": "Nasi goreng", "category": "Medium-GI", "calories": 153.0, "protein": 4.91, "carbs": 17.06, "fat": 6.9, "fibre": 1.39, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "nasi-lemak", "name": "Nasi lemak (chicken wing and chicken cutlet set)", "category": "Medium-GI", "calories": 233.0, "protein": 11.77, "carbs": 18.37, "fat": 12.09, "fibre": 1.82, "sugar": 1.68, "gi": "Medium GI" },
    { "id": "nasi-lemak", "name": "Nasi lemak (egg, ikan bilis, peanut set)", "category": "Medium-GI", "calories": 202.0, "protein": 6.85, "carbs": 24.16, "fat": 8.2, "fibre": 2.11, "sugar": 2.51, "gi": "Medium GI" },
    { "id": "nasi-lemak-controlled", "name": "Nasi Lemak (Portion-Controlled, Boiled Egg)", "category": "Malaysian", "calories": 450.0, "protein": 14.0, "carbs": 56.0, "fat": 18.0, "fibre": 4.0, "sugar": 6.0, "gi": "Medium GI" },
    { "id": "nasi-minyak", "name": "Nasi minyak", "category": "High-GI", "calories": 188.0, "protein": 2.9, "carbs": 35.0, "fat": 4.1, "fibre": 0.9, "sugar": 0.0, "gi": "High GI" },
    { "id": "nasi-tomato", "name": "Nasi tomato", "category": "High-GI", "calories": 185.0, "protein": 4.13, "carbs": 31.22, "fat": 4.87, "fibre": 1.3, "sugar": 5.63, "gi": "High GI" },
    { "id": "nyonya-style-chilli-fish", "name": "Nyonya-style Chilli Fish", "category": "Low-GI", "calories": 176.0, "protein": 17.0, "carbs": 8.1, "fat": 8.4, "fibre": 0.6, "sugar": 0.8, "gi": "Low GI" },
    { "id": "oats", "name": "Oats", "category": "Low-GI", "calories": 153.0, "protein": 5.3, "carbs": 26.3, "fat": 2.7, "fibre": 4.0, "sugar": 2.1, "gi": "Low GI" },
    { "id": "oats-porridge-boiled-egg-whites-milk", "name": "Oats porridge + boiled egg whites + milk", "category": "Drinks & Snacks", "calories": 356.4, "protein": 23.8, "carbs": 29.7, "fat": 9.9, "fibre": 4.9, "sugar": 3.0, "gi": "Low GI" },
    { "id": "oats-porridge-with-flax-seeds-2-boiled-e", "name": "Oats porridge with flax seeds + 2 boiled eggs", "category": "Drinks & Snacks", "calories": 346.5, "protein": 19.8, "carbs": 34.6, "fat": 11.9, "fibre": 5.9, "sugar": 3.5, "gi": "Low GI" },
    { "id": "orange", "name": "Orange", "category": "Drinks & Snacks", "calories": 43.0, "protein": 0.9, "carbs": 9.0, "fat": 0.1, "fibre": 2.3, "sugar": 5.9, "gi": "Low GI" },
    { "id": "terengganu-style-papaya-rojak", "name": "Papaya Rojak", "category": "Drinks & Snacks", "calories": 205.0, "protein": 11.2, "carbs": 18.2, "fat": 9.7, "fibre": 3.3, "sugar": 2.7, "gi": "Low GI" },
    { "id": "paru-goreng", "name": "Paru goreng", "category": "Low-GI", "calories": 246.0, "protein": 26.5, "carbs": 0.0, "fat": 15.5, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "pasembor", "name": "Pasembor", "category": "Low-GI", "calories": 176.0, "protein": 11.5, "carbs": 20.1, "fat": 5.5, "fibre": 2.0, "sugar": 3.0, "gi": "Low GI" },
    { "id": "peanuts", "name": "Peanuts", "category": "Drinks & Snacks", "calories": 567.0, "protein": 25.8, "carbs": 16.1, "fat": 49.2, "fibre": 8.5, "sugar": 1.3, "gi": "Low GI" },
    { "id": "pegaga-leaves-kerabu", "name": "Pegaga Leaves Kerabu", "category": "Low-GI", "calories": 132.0, "protein": 21.0, "carbs": 6.6, "fat": 2.4, "fibre": 1.2, "sugar": 1.0, "gi": "Low GI" },
    { "id": "penang-asam-laksa", "name": "Penang Asam Laksa", "category": "Malaysian", "calories": 532.0, "protein": 33.7, "carbs": 87.4, "fat": 5.3, "fibre": 5.2, "sugar": 7.0, "gi": "Medium GI" },
    { "id": "pineapple", "name": "Pineapple", "category": "Drinks & Snacks", "calories": 50.0, "protein": 0.5, "carbs": 13.0, "fat": 0.1, "fibre": 1.4, "sugar": 8.5, "gi": "Medium GI" },
    { "id": "prawn-and-petai-sambal", "name": "Prawn and Petai Sambal", "category": "Low-GI", "calories": 72.0, "protein": 2.0, "carbs": 10.4, "fat": 2.5, "fibre": 0.8, "sugar": 1.0, "gi": "Low GI" },
    { "id": "prawn-curry", "name": "Prawn Curry", "category": "Low-GI", "calories": 200.0, "protein": 25.0, "carbs": 10.0, "fat": 8.0, "fibre": 1.0, "sugar": 0.8, "gi": "Low GI" },
    { "id": "pulut-srikaya", "name": "Pulut Srikaya", "category": "High-GI", "calories": 295.0, "protein": 5.69, "carbs": 42.48, "fat": 11.32, "fibre": 0.0, "sugar": 42.48, "gi": "High GI" },
    { "id": "pumpkin-in-coconut-gravy", "name": "Pumpkin in Coconut Gravy", "category": "Low-GI", "calories": 236.0, "protein": 15.1, "carbs": 32.6, "fat": 5.0, "fibre": 5.9, "sugar": 4.9, "gi": "Low GI" },
    { "id": "puteri-mandi", "name": "Puteri Mandi", "category": "Malaysian", "calories": 255.0, "protein": 5.3, "carbs": 56.7, "fat": 0.8, "fibre": 2.3, "sugar": 25.5, "gi": "High GI" },
    { "id": "rasam", "name": "Rasam", "category": "Low-GI", "calories": 109.0, "protein": 2.7, "carbs": 12.4, "fat": 5.4, "fibre": 2.2, "sugar": 1.9, "gi": "Low GI" },
    { "id": "roast-chicken", "name": "Roast chicken", "category": "Low-GI", "calories": 175.0, "protein": 24.6, "carbs": 0.0, "fat": 8.5, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "roasted-chicken-rice", "name": "Roasted chicken rice", "category": "Medium-GI", "calories": 178.0, "protein": 8.22, "carbs": 23.3, "fat": 5.8, "fibre": 0.0, "sugar": 0.2, "gi": "Medium GI" },
    { "id": "roasted-duck-rice", "name": "Roasted duck rice", "category": "Medium-GI", "calories": 169.0, "protein": 8.22, "carbs": 22.17, "fat": 5.15, "fibre": 0.69, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "oats-chia", "name": "Rolled Oats with Chia Seeds & Berries", "category": "Low-GI", "calories": 320.0, "protein": 12.0, "carbs": 46.0, "fat": 9.0, "fibre": 8.0, "sugar": 5.0, "gi": "Low GI" },
    { "id": "salmon", "name": "Salmon", "category": "Low-GI", "calories": 206.0, "protein": 22.0, "carbs": 0.0, "fat": 13.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "salted-fish-in-sour-gravy", "name": "Salted Fish in Sour Gravy", "category": "Low-GI", "calories": 176.0, "protein": 17.0, "carbs": 8.1, "fat": 8.4, "fibre": 0.6, "sugar": 0.8, "gi": "Low GI" },
    { "id": "sambal-cili-padi-tempoyak-daun-kayu", "name": "Sambal Cili Padi Tempoyak Daun Kayu", "category": "Low-GI", "calories": 238.0, "protein": 10.9, "carbs": 14.9, "fat": 15.0, "fibre": 2.7, "sugar": 2.2, "gi": "Low GI" },
    { "id": "sambal-sotong", "name": "Sambal sotong", "category": "Low-GI", "calories": 115.0, "protein": 12.3, "carbs": 4.8, "fat": 5.2, "fibre": 2.3, "sugar": 3.0, "gi": "Low GI" },
    { "id": "tofu-tempeh-bowl", "name": "Sambal Tempeh, Steamed Tofu & Quinoa/Rice", "category": "High Protein", "calories": 390.0, "protein": 26.0, "carbs": 40.0, "fat": 13.0, "fibre": 8.0, "sugar": 3.0, "gi": "Low GI" },
    { "id": "sarawak-laksa", "name": "Sarawak Laksa", "category": "Malaysian", "calories": 463.0, "protein": 15.5, "carbs": 24.9, "fat": 33.5, "fibre": 1.5, "sugar": 2.0, "gi": "Medium GI" },
    { "id": "seafood-tom-yum-soup", "name": "Seafood tom yum soup (red)", "category": "Low-GI", "calories": 67.0, "protein": 2.95, "carbs": 6.64, "fat": 3.14, "fibre": 0.75, "sugar": 4.25, "gi": "Low GI" },
    { "id": "shrimp-stir-fry", "name": "Shrimp Stir-Fry", "category": "Low-GI", "calories": 140.0, "protein": 25.0, "carbs": 5.3, "fat": 1.7, "fibre": 1.0, "sugar": 0.4, "gi": "Low GI" },
    { "id": "singgang-selar-fish-with-beruas-shoots", "name": "Singgang Selar Fish with Beruas Shoots", "category": "Low-GI", "calories": 96.0, "protein": 14.0, "carbs": 4.1, "fat": 2.6, "fibre": 0.3, "sugar": 0.4, "gi": "Low GI" },
    { "id": "smoked-beef", "name": "Smoked Beef", "category": "Low-GI", "calories": 319.0, "protein": 19.0, "carbs": 15.8, "fat": 20.0, "fibre": 1.3, "sugar": 1.6, "gi": "Low GI" },
    { "id": "sotong-masak-hitam", "name": "Sotong masak hitam", "category": "Low-GI", "calories": 155.0, "protein": 14.3, "carbs": 0.7, "fat": 10.6, "fibre": 1.5, "sugar": 0.0, "gi": "Low GI" },
    { "id": "spicy-fish-in-banana-leaves", "name": "Spicy Fish in Banana Leaves", "category": "Drinks & Snacks", "calories": 69.0, "protein": 5.6, "carbs": 6.3, "fat": 2.4, "fibre": 0.5, "sugar": 0.6, "gi": "Low GI" },
    { "id": "spicy-smoked-cat-fish-with-asam-gelugor-", "name": "Spicy Smoked Cat Fish with Asam Gelugor Leaves", "category": "Low-GI", "calories": 165.0, "protein": 12.9, "carbs": 17.1, "fat": 5.0, "fibre": 1.4, "sugar": 1.7, "gi": "Low GI" },
    { "id": "spinach", "name": "Spinach", "category": "Low-GI", "calories": 23.0, "protein": 2.9, "carbs": 3.6, "fat": 0.4, "fibre": 2.2, "sugar": 0.3, "gi": "Low GI" },
    { "id": "spinach-salad", "name": "Spinach Salad", "category": "Low-GI", "calories": 23.0, "protein": 2.9, "carbs": 3.6, "fat": 0.4, "fibre": 2.2, "sugar": 0.3, "gi": "Low GI" },
    { "id": "steamed-broccoli", "name": "Steamed Broccoli", "category": "Drinks & Snacks", "calories": 55.0, "protein": 3.7, "carbs": 11.2, "fat": 0.6, "fibre": 3.3, "sugar": 0.9, "gi": "Low GI" },
    { "id": "steamed-chicken-rice", "name": "Steamed chicken rice", "category": "Medium-GI", "calories": 147.0, "protein": 5.95, "carbs": 21.88, "fat": 3.6, "fibre": 1.57, "sugar": 0.0, "gi": "Medium GI" },
    { "id": "steamed-haruan-fish", "name": "Steamed Haruan Fish", "category": "Drinks & Snacks", "calories": 97.0, "protein": 17.0, "carbs": 3.9, "fat": 1.5, "fibre": 0.3, "sugar": 0.4, "gi": "Low GI" },
    { "id": "steamed-otak-otak", "name": "Steamed Otak-otak", "category": "Drinks & Snacks", "calories": 306.0, "protein": 30.0, "carbs": 22.0, "fat": 10.9, "fibre": 1.8, "sugar": 2.2, "gi": "Low GI" },
    { "id": "steamed-tenggiri-fish-and-vegetables-in-", "name": "Steamed Tenggiri Fish and Vegetables in Banana Leaf", "category": "Drinks & Snacks", "calories": 281.0, "protein": 12.0, "carbs": 35.8, "fat": 10.0, "fibre": 2.9, "sugar": 3.6, "gi": "Low GI" },
    { "id": "stir-fried-beef-with-bitter-gourd", "name": "Stir-fried Beef with Bitter Gourd", "category": "Low-GI", "calories": 114.0, "protein": 10.0, "carbs": 11.3, "fat": 3.2, "fibre": 1.4, "sugar": 1.1, "gi": "Low GI" },
    { "id": "stir-fried-tofu", "name": "Stir-Fried Tofu", "category": "Low-GI", "calories": 144.0, "protein": 13.7, "carbs": 6.1, "fat": 8.6, "fibre": 1.5, "sugar": 0.5, "gi": "Low GI" },
    { "id": "sweet-and-sour-fish", "name": "Sweet and sour fish", "category": "Medium-GI", "calories": 352.0, "protein": 9.77, "carbs": 18.6, "fat": 26.45, "fibre": 0.83, "sugar": 6.95, "gi": "Medium GI" },
    { "id": "sweet-potato", "name": "Sweet Potato", "category": "Malaysian", "calories": 86.0, "protein": 1.6, "carbs": 20.0, "fat": 0.1, "fibre": 3.0, "sugar": 1.6, "gi": "High GI" },
    { "id": "sweet-potato-onde-onde", "name": "Sweet Potato Onde-onde", "category": "Drinks & Snacks", "calories": 306.0, "protein": 30.0, "carbs": 22.0, "fat": 10.9, "fibre": 0.9, "sugar": 9.9, "gi": "High GI" },
    { "id": "talapia-with-asam-tempoyak", "name": "Talapia with Asam Tempoyak", "category": "Low-GI", "calories": 97.0, "protein": 17.0, "carbs": 3.9, "fat": 1.5, "fibre": 0.3, "sugar": 0.4, "gi": "Low GI" },
    { "id": "tandoori-chicken", "name": "Tandoori chicken", "category": "Low-GI", "calories": 164.0, "protein": 18.4, "carbs": 2.7, "fat": 8.9, "fibre": 0.2, "sugar": 0.0, "gi": "Low GI" },
    { "id": "tandoori-fish", "name": "Tandoori Fish", "category": "Low-GI", "calories": 392.0, "protein": 28.0, "carbs": 0.0, "fat": 250.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "teh-o-kosong", "name": "Teh O Kosong (Unsweetened Tea)", "category": "Drinks & Snacks", "calories": 5.0, "protein": 0.0, "carbs": 1.0, "fat": 0.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "teh-tarik-kurang", "name": "Teh Tarik Kurang Manis", "category": "Drinks & Snacks", "calories": 110.0, "protein": 3.0, "carbs": 16.0, "fat": 3.5, "fibre": 0.0, "sugar": 12.0, "gi": "High GI" },
    { "id": "tenggiri-fish-curry-with-pegaga-shoots", "name": "Tenggiri Fish Curry with Pegaga Shoots", "category": "Low-GI", "calories": 301.0, "protein": 21.8, "carbs": 0.0, "fat": 109.0, "fibre": 0.0, "sugar": 0.0, "gi": "Low GI" },
    { "id": "terubuk-fish-with-tempoyak", "name": "Terubuk Fish with Tempoyak", "category": "Low-GI", "calories": 320.0, "protein": 16.0, "carbs": 37.9, "fat": 11.6, "fibre": 3.0, "sugar": 3.8, "gi": "Low GI" },
    { "id": "thai-green-curry", "name": "Thai green curry (chicken)", "category": "Low-GI", "calories": 170.0, "protein": 10.3, "carbs": 2.4, "fat": 13.2, "fibre": 0.7, "sugar": 2.0, "gi": "Low GI" },
    { "id": "tofu", "name": "Tofu", "category": "Low-GI", "calories": 144.0, "protein": 15.7, "carbs": 2.4, "fat": 8.0, "fibre": 1.1, "sugar": 0.2, "gi": "Low GI" },
    { "id": "tomato", "name": "Tomato", "category": "Low-GI", "calories": 18.0, "protein": 0.9, "carbs": 4.0, "fat": 0.2, "fibre": 1.2, "sugar": 0.3, "gi": "Low GI" },
    { "id": "tomato-soup", "name": "Tomato Soup", "category": "Low-GI", "calories": 74.0, "protein": 2.6, "carbs": 16.0, "fat": 0.6, "fibre": 2.4, "sugar": 1.3, "gi": "Low GI" },
    { "id": "veggie-burger", "name": "Veggie Burger", "category": "Drinks & Snacks", "calories": 124.0, "protein": 10.1, "carbs": 10.9, "fat": 4.5, "fibre": 5.6, "sugar": 0.9, "gi": "Low GI" },
    { "id": "walnuts", "name": "Walnuts", "category": "Low-GI", "calories": 654.0, "protein": 15.2, "carbs": 13.7, "fat": 65.2, "fibre": 6.7, "sugar": 1.1, "gi": "Low GI" },
    { "id": "watermelon", "name": "Watermelon", "category": "Drinks & Snacks", "calories": 30.0, "protein": 0.6, "carbs": 8.0, "fat": 0.2, "fibre": 0.6, "sugar": 5.2, "gi": "High GI" },
    { "id": "whole-wheat-bread", "name": "Whole Wheat Bread", "category": "Malaysian", "calories": 79.0, "protein": 2.9, "carbs": 15.4, "fat": 1.0, "fibre": 2.7, "sugar": 1.2, "gi": "Medium GI" },
    { "id": "yong-tau-foo-clear", "name": "Yong Tau Foo (Clear Soup, Tofu & Greens)", "category": "Low-GI", "calories": 340.0, "protein": 24.0, "carbs": 34.0, "fat": 10.0, "fibre": 6.0, "sugar": 3.0, "gi": "Low GI" }
];

const SLOTS = ["Breakfast", "Lunch", "Dinner", "Snacks"];
let currentFilter = "All";
let dbSyncTimer = null;

function showToast(msg) {
    const banner = document.getElementById("toastBanner");
    const label = document.getElementById("toastMessage");
    if (!banner || !label) return;
    label.textContent = msg;
    banner.classList.remove("is-hidden");
    clearTimeout(window._plannerToastTimer);
    window._plannerToastTimer = setTimeout(() => banner.classList.add("is-hidden"), 2800);
}

function getTargets() {
    const fallback = { calories: 1573, protein: 98, carbs: 177, fat: 52, fibre: 22, sugarLimit: 25 };
    try {
        const prof = JSON.parse(
            localStorage.getItem(scopedPlannerKey(PROFILE_KEY)) ||
            localStorage.getItem(PROFILE_KEY) ||
            "null"
        );
        if (prof && prof.targets) return { ...fallback, ...prof.targets };
    } catch { }
    return fallback;
}

function getEmptyPlan() {
    return { Breakfast: [], Lunch: [], Dinner: [], Snacks: [] };
}

function getMealPlan() {
    const resetKey = scopedPlannerKey(PLAN_RESET_FLAG);
    const planKey = scopedPlannerKey(MEAL_PLAN_KEY);

    if (!localStorage.getItem(resetKey)) {
        const empty = getEmptyPlan();
        localStorage.setItem(planKey, JSON.stringify(empty));
        localStorage.setItem(resetKey, "1");
        return empty;
    }
    try {
        const plan = JSON.parse(localStorage.getItem(planKey) || "null");
        if (plan && plan.Breakfast) return plan;
    } catch { }
    const empty = getEmptyPlan();
    localStorage.setItem(planKey, JSON.stringify(empty));
    return empty;
}

function giLabelToNumber(gi) {
    if (typeof gi === "number" && Number.isFinite(gi)) return gi;
    if (gi === "High GI") return 70;
    if (gi === "Medium GI") return 60;
    return 50;
}

function buildDashboardLogFromPlan(plan) {
    const log = [];
    SLOTS.forEach((slot) => {
        (plan[slot] || []).forEach((item, idx) => {
            const giLabel = item.gi || "Low GI";
            log.push({
                uid: item.uid || `mp-${slot}-${item.id || idx}`,
                meal_type: slot,
                slot,
                food_name: item.name,
                name: item.name,
                Calories: Number(item.calories) || 0,
                Protein: Number(item.protein) || 0,
                Carbs: Number(item.carbs) || 0,
                Fat: Number(item.fat) || 0,
                Fiber: Number(item.fibre) || 0,
                Sugar: Number(item.sugar) || 0,
                Glycemic_Index: giLabelToNumber(giLabel),
                gi: giLabel
            });
        });
    });
    return log;
}

async function persistMealsToDb(log) {
    try {
        await fetch("/api/sync-meals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ meals: log })
        });
    } catch {
        // LocalStorage sync already succeeded
    }
}

function syncMealPlanToDashboard(plan, { immediateDb = false } = {}) {
    const log = buildDashboardLogFromPlan(plan);
    localStorage.setItem(scopedPlannerKey(LOGGED_MEALS_KEY), JSON.stringify(log));
    localStorage.setItem(scopedPlannerKey(DAILY_LOG_KEY), JSON.stringify(log));

    clearTimeout(dbSyncTimer);
    if (immediateDb) {
        return persistMealsToDb(log);
    }
    dbSyncTimer = setTimeout(() => {
        persistMealsToDb(log);
    }, 500);
    return Promise.resolve(log);
}

function saveMealPlan(plan, { immediateDb = false } = {}) {
    localStorage.setItem(scopedPlannerKey(PLAN_RESET_FLAG), "1");
    localStorage.setItem(scopedPlannerKey(MEAL_PLAN_KEY), JSON.stringify(plan));
    return syncMealPlanToDashboard(plan, { immediateDb });
}

function getSlotIcon(slot) {
    if (slot === "Breakfast") return "fa-sun";
    if (slot === "Lunch") return "fa-bowl-food";
    if (slot === "Dinner") return "fa-moon";
    return "fa-mug-hot";
}

function getMealWeightedGI(items) {
    if (!items || !items.length) return { avgGi: 0, level: "Low GI" };

    let weightedSum = 0;
    let carbSum = 0;
    let fallbackSum = 0;

    for (const item of items) {
        const giVal = giLabelToNumber(item.gi);
        const carbs = Math.max(0, Number(item.carbs) || 0);
        weightedSum += giVal * carbs;
        carbSum += carbs;
        fallbackSum += giVal;
    }

    const avgGi = carbSum > 0 ? weightedSum / carbSum : fallbackSum / items.length;
    const level = avgGi >= 70 ? "High GI" : avgGi >= 56 ? "Medium GI" : "Low GI";
    return { avgGi: Math.round(avgGi), level };
}

function classifyDailyGL(totalGl) {
    if (totalGl <= DAILY_GL_LOW_MAX) return { level: "Low", attr: "low" };
    if (totalGl <= DAILY_GL_MOD_MAX) return { level: "Moderate", attr: "medium" };
    return { level: "High", attr: "high" };
}

function syncHeaderUser() {
    try {
        const raw =
            localStorage.getItem("nutriplan_active_user") ||
            localStorage.getItem(SESSION_KEY);
        const s = JSON.parse(raw || "null");
        if (!s || !s.name) return;
        const initials = s.name.split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "FH";
        const av = document.getElementById("navUserAvatar");
        const nm = document.getElementById("navUserName");
        if (av) av.textContent = initials;
        if (nm) nm.textContent = s.name;
    } catch { }
}

async function hydratePlannerTargetsFromServer() {
    try {
        const meRes = await fetch("/api/me", { credentials: "include" });
        const me = await meRes.json();
        if (me.authenticated && me.user) {
            localStorage.setItem("nutriplan_active_user", JSON.stringify(me.user));
            localStorage.setItem(SESSION_KEY, JSON.stringify(me.user));
            syncHeaderUser();
        }

        const histRes = await fetch("/api/target-history", { credentials: "include" });
        const hist = await histRes.json();
        if (hist.success && Array.isArray(hist.history) && hist.history.length > 0) {
            const latest = hist.history[0];
            const key = scopedPlannerKey(PROFILE_KEY);
            const existing = JSON.parse(localStorage.getItem(key) || "null") || {};
            localStorage.setItem(key, JSON.stringify({ ...existing, ...latest }));
            renderBudget();
            window.refreshNutriPlanGlycemic();
        }
    } catch {
        // Offline fallback
    }
}

function renderSlots() {
    const plan = getMealPlan();
    const container = document.getElementById("mealSlotsContainer");
    if (!container) return;

    container.innerHTML = SLOTS.map((slot) => {
        const items = plan[slot] || [];
        const slotCal = items.reduce((sum, i) => sum + (Number(i.calories) || 0), 0);
        const mealGi = getMealWeightedGI(items);
        const mealGiClass = mealGi.level === "Low GI" ? "low" : mealGi.level === "Medium GI" ? "med" : "high";

        return `
            <div class="meal-slot-card">
                <div class="meal-slot-head">
                    <div class="meal-slot-left">
                        <span class="meal-slot-icon"><i class="fa-solid ${getSlotIcon(slot)}"></i></span>
                        <div>
                            <h3 class="meal-slot-title">${slot}</h3>
                            <span class="meal-slot-count">${items.length} item(s)</span>
                        </div>
                    </div>
                    <div class="meal-slot-badges">
                        <span class="gi-pill ${mealGiClass}">${items.length ? `${mealGi.level} (${mealGi.avgGi})` : "No GI"}</span>
                        <span class="meal-slot-kcal">${slotCal} kcal</span>
                    </div>
                </div>
                ${items.length === 0 ? `
                    <div class="meal-slot-empty">Select a food from the library to add to ${slot}.</div>
                ` : items.map((item, idx) => `
                    <div class="meal-slot-item">
                        <div>
                            <strong>${item.name}</strong>
                            <span>${item.calories} kcal &bull; ${item.protein}g P &bull; ${item.carbs}g C &bull; ${item.sugar}g Sugar</span>
                        </div>
                        <button type="button" class="icon-delete-btn" data-remove-slot="${slot}" data-remove-idx="${idx}" aria-label="Remove item">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                `).join("")}
            </div>
        `;
    }).join("");
}

function renderFoodLibrary() {
    const listEl = document.getElementById("foodDbList");
    if (!listEl) return;

    const items = currentFilter === "All"
        ? FOOD_LIBRARY
        : FOOD_LIBRARY.filter((f) => f.category === currentFilter);

    listEl.innerHTML = items.map((food) => {
        const giClass = food.gi === "Low GI" ? "low" : food.gi === "Medium GI" ? "med" : "high";
        return `
            <div class="food-card">
                <div class="food-card-top">
                    <div>
                        <div class="food-card-badges">
                            <span class="gi-pill ${giClass}">${food.gi}</span>
                            <span class="food-cat-label">${food.category}</span>
                        </div>
                        <h4 class="food-card-name">${food.name}</h4>
                    </div>
                    <span class="food-card-kcal">${food.calories} kcal</span>
                </div>
                <div class="food-macro-chips">
                    <span class="macro-chip">P: <strong>${food.protein}g</strong></span>
                    <span class="macro-chip">C: <strong>${food.carbs}g</strong></span>
                    <span class="macro-chip">F: <strong>${food.fat}g</strong></span>
                    <span class="macro-chip">Fibre: <strong>${food.fibre}g</strong></span>
                    <span class="macro-chip ${food.sugar > 10 ? "is-high-sugar" : ""}">Sugar: <strong>${food.sugar}g</strong></span>
                </div>
                <div class="food-add-row">
                    <span class="food-add-label">Add to:</span>
                    ${SLOTS.map((slot) => `
                        <button type="button" class="slot-add-btn" data-food-id="${food.id}" data-slot="${slot}">+ ${slot}</button>
                    `).join("")}
                </div>
            </div>
        `;
    }).join("");
}

function renderBudget() {
    const t = getTargets();
    const plan = getMealPlan();
    const all = SLOTS.flatMap((s) => plan[s] || []);
    const totals = all.reduce((acc, i) => {
        acc.cal += Number(i.calories) || 0;
        acc.pro += Number(i.protein) || 0;
        acc.carb += Number(i.carbs) || 0;
        acc.fat += Number(i.fat) || 0;
        acc.fib += Number(i.fibre) || 0;
        acc.sug += Number(i.sugar) || 0;
        return acc;
    }, { cal: 0, pro: 0, carb: 0, fat: 0, fib: 0, sug: 0 });

    document.getElementById("plannedKcal").textContent = `${Math.round(totals.cal).toLocaleString()} / ${Number(t.calories).toLocaleString()}`;
    document.getElementById("plannedPro").textContent = `${Math.round(totals.pro)} / ${t.protein}g`;
    document.getElementById("plannedCarb").textContent = `${Math.round(totals.carb)} / ${t.carbs}g`;
    document.getElementById("plannedFat").textContent = `${Math.round(totals.fat)} / ${t.fat}g`;
    document.getElementById("plannedFib").textContent = `${Math.round(totals.fib)} / ${t.fibre}g`;
    document.getElementById("plannedSugar").innerHTML = `${Math.round(totals.sug)} / &le;${t.sugarLimit}g`;

    const calCard = document.getElementById("budgetCalCard");
    if (calCard) {
        const over = totals.cal > t.calories;
        calCard.classList.toggle("is-over", over);
        calCard.classList.toggle("is-sage", !over);
    }
    const sugCard = document.getElementById("budgetSugCard");
    if (sugCard) sugCard.classList.toggle("is-over", totals.sug > t.sugarLimit);
}

function computeDailyGlycemicTotals() {
    const plan = getMealPlan();
    const all = SLOTS.flatMap((slot) => plan[slot] || []);

    const totals = all.reduce((acc, item) => {
        const carbs = Math.max(0, Number(item.carbs) || 0);
        const fibre = Math.max(0, Number(item.fibre) || 0);
        const netCarbs = Math.max(0, carbs - fibre);
        const giVal = giLabelToNumber(item.gi);
        const itemGl = (giVal * netCarbs) / 100;

        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        acc.carbs += carbs;
        acc.fat += Number(item.fat) || 0;
        acc.fiber += fibre;
        acc.sugar += Number(item.sugar) || 0;
        acc.netCarbs += netCarbs;
        acc.totalGl += itemGl;
        acc.giWeighted += giVal * carbs;
        acc.carbWeight += carbs;
        return acc;
    }, {
        calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0,
        netCarbs: 0, totalGl: 0, giWeighted: 0, carbWeight: 0
    });

    totals.avgGi = totals.carbWeight > 0 ? totals.giWeighted / totals.carbWeight : 55;
    return totals;
}

function renderDailyGlycemicWidget(t) {
    const targets = getTargets();
    const isEmpty = t.calories <= 0 && t.carbs <= 0;

    const netEl = document.getElementById("mpNetCarbsValue");
    const badge = document.getElementById("mpGlBadge");
    const marker = document.getElementById("mpGlMarker");
    const warnEl = document.getElementById("mpGlWarning");
    const reduceEl = document.getElementById("mpReduceList");
    const addEl = document.getElementById("mpAddList");

    if (isEmpty) {
        if (netEl) netEl.textContent = "0.0 g";
        if (badge) {
            badge.textContent = "Daily GL 0.0 \u2022 Low";
            badge.setAttribute("data-level", "low");
        }
        if (marker) marker.style.left = "0%";
        if (warnEl) warnEl.textContent = "";
        if (reduceEl) reduceEl.innerHTML = "<li>None \u2014 no meals planned yet.</li>";
        if (addEl) addEl.innerHTML = "<li>Add meals to check fibre &amp; protein targets.</li>";
        return;
    }

    const band = classifyDailyGL(t.totalGl);
    const pct = Math.max(0, Math.min(100, (t.totalGl / 140) * 100));

    if (netEl) netEl.textContent = `${t.netCarbs.toFixed(1)} g`;
    if (badge) {
        badge.textContent = `Daily GL ${t.totalGl.toFixed(1)} \u2022 ${band.level}`;
        badge.setAttribute("data-level", band.attr);
    }
    if (marker) marker.style.left = `${pct.toFixed(1)}%`;

    const reduce = [];
    if (t.carbs > targets.carbs) reduce.push(`Carbs by ~${(t.carbs - targets.carbs).toFixed(0)}g (target: ${targets.carbs}g)`);
    if (t.fat > targets.fat) reduce.push(`Fat by ~${(t.fat - targets.fat).toFixed(0)}g (target: ${targets.fat}g)`);
    if (t.sugar > (targets.sugarLimit ?? 25)) reduce.push(`Sugar by ~${(t.sugar - (targets.sugarLimit ?? 25)).toFixed(0)}g (limit: \u2264${targets.sugarLimit ?? 25}g)`);
    if (t.totalGl > DAILY_GL_MOD_MAX) reduce.push(`Daily GL by ~${(t.totalGl - DAILY_GL_MOD_MAX).toFixed(1)} (aim \u2264100)`);
    if (!reduce.length) reduce.push("None \u2014 within daily limits");

    const add = [];
    if (t.fiber < targets.fibre) add.push(`Fibre by +${(targets.fibre - t.fiber).toFixed(0)}g (ulam or vegetables)`);
    if (t.protein < targets.protein) add.push(`Protein by +${(targets.protein - t.protein).toFixed(0)}g (fish, eggs, tofu)`);
    if (!add.length) add.push("None \u2014 meets daily fibre & protein");

    if (reduceEl) reduceEl.innerHTML = reduce.map((x) => `<li>${x}</li>`).join("");
    if (addEl) addEl.innerHTML = add.map((x) => `<li>${x}</li>`).join("");
    if (warnEl) {
        warnEl.textContent = band.attr === "high"
            ? `Daily GL (${t.totalGl.toFixed(1)}) is above 100. Swap high-carb staples or sugary drinks.`
            : "";
    }
}

let mpGlTimer = null;
window.refreshNutriPlanGlycemic = function refreshNutriPlanGlycemic() {
    clearTimeout(mpGlTimer);
    mpGlTimer = setTimeout(() => {
        renderDailyGlycemicWidget(computeDailyGlycemicTotals());
    }, 80);
};

function renderAll() {
    renderSlots();
    renderFoodLibrary();
    renderBudget();
    window.refreshNutriPlanGlycemic();
}

document.addEventListener("DOMContentLoaded", () => {
    syncHeaderUser();
    const initialPlan = getMealPlan();
    syncMealPlanToDashboard(initialPlan);
    renderAll();
    hydratePlannerTargetsFromServer();

    document.getElementById("foodFilterChips")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-filter]");
        if (!btn) return;
        currentFilter = btn.getAttribute("data-filter");
        document.querySelectorAll("#foodFilterChips .filter-chip").forEach((b) => {
            b.classList.toggle("is-active", b === btn);
        });
        renderFoodLibrary();
    });

    document.getElementById("foodDbList")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-food-id][data-slot]");
        if (!btn) return;
        const food = FOOD_LIBRARY.find((f) => f.id === btn.getAttribute("data-food-id"));
        const slot = btn.getAttribute("data-slot");
        if (!food || !slot) return;
        const plan = getMealPlan();
        plan[slot].push({ ...food, uid: `${food.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
        saveMealPlan(plan);
        renderAll();
        showToast(`Added "${food.name}" to ${slot} & synced to Dashboard.`);
    });

    document.getElementById("mealSlotsContainer")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-remove-slot][data-remove-idx]");
        if (!btn) return;
        const slot = btn.getAttribute("data-remove-slot");
        const idx = Number(btn.getAttribute("data-remove-idx"));
        const plan = getMealPlan();
        if (plan[slot]) {
            plan[slot].splice(idx, 1);
            saveMealPlan(plan);
            renderAll();
            showToast(`Removed item from ${slot} & synced Dashboard.`);
        }
    });

    document.getElementById("clearSlotsBtn")?.addEventListener("click", () => {
        const empty = getEmptyPlan();
        saveMealPlan(empty, { immediateDb: true });
        renderAll();
        showToast("Cleared all meal planner slots & Dashboard log.");
    });

    let lastAutoFillPresetIndex = -1;

    function getLowGiFoodById(id) {
        const item = FOOD_LIBRARY.find((f) => f.id === id);
        if (!item || item.gi === "High GI") return null;
        return item;
    }

    function buildLowGiAutoFillSets() {
        const targets = getTargets();
        const sugarCap = Number(targets.sugarLimit ?? 25);

        const candidateSets = [
            {
                name: "Set 1 — Oats & Grilled Ikan Kembung",
                Breakfast: ["oats-chia"],
                Lunch: ["ikan-bakar-brown-rice"],
                Dinner: ["chicken-chop-veg"],
                Snacks: ["almonds-apple", "teh-o-kosong"]
            },
            {
                name: "Set 2 — Eggs, Ayam Percik & Tofu Bowl",
                Breakfast: ["half-boiled-eggs-toast"],
                Lunch: ["ayam-percik-suku"],
                Dinner: ["tofu-tempeh-bowl"],
                Snacks: ["greek-yogurt", "teh-o-kosong"]
            },
            {
                name: "Set 3 — Oats Porridge, Yong Tau Foo & Salmon",
                Breakfast: ["oats-porridge-with-flax-seeds-2-boiled-e"],
                Lunch: ["yong-tau-foo-clear"],
                Dinner: ["grilled-salmon", "steamed-broccoli"],
                Snacks: ["almonds", "teh-o-kosong"]
            },
            {
                name: "Set 4 — High-Protein Oats, Sambal Chicken & Tofu",
                Breakfast: ["oats-porridge-boiled-egg-whites-milk"],
                Lunch: ["sambal-chicken", "brown-rice"],
                Dinner: ["stir-fried-tofu", "spinach-salad"],
                Snacks: ["boiled-egg-roasted-peanuts", "teh-o-kosong"]
            }
        ];

        return candidateSets
            .map((preset) => {
                const plan = {
                    Breakfast: (preset.Breakfast || []).map(getLowGiFoodById).filter(Boolean),
                    Lunch: (preset.Lunch || []).map(getLowGiFoodById).filter(Boolean),
                    Dinner: (preset.Dinner || []).map(getLowGiFoodById).filter(Boolean),
                    Snacks: (preset.Snacks || []).map(getLowGiFoodById).filter(Boolean)
                };
                const all = SLOTS.flatMap((s) => plan[s]);
                const totalSugar = all.reduce((sum, i) => sum + (Number(i.sugar) || 0), 0);
                const totalCal = all.reduce((sum, i) => sum + (Number(i.calories) || 0), 0);
                return { name: preset.name, plan, totalSugar, totalCal };
            })
            .filter((entry) =>
                SLOTS.every((s) => entry.plan[s].length > 0) &&
                entry.totalSugar <= sugarCap
            );
    }

    document.getElementById("autoFillBtn")?.addEventListener("click", () => {
        const sets = buildLowGiAutoFillSets();

        if (!sets.length) {
            const lowGiPool = FOOD_LIBRARY.filter((f) => f.gi === "Low GI");
            const pick = (offset) => lowGiPool[(Math.floor(Math.random() * lowGiPool.length) + offset) % lowGiPool.length];
            const fallbackPlan = {
                Breakfast: [pick(0)].filter(Boolean),
                Lunch: [pick(1)].filter(Boolean),
                Dinner: [pick(2)].filter(Boolean),
                Snacks: [pick(3), getLowGiFoodById("teh-o-kosong")].filter(Boolean)
            };
            saveMealPlan(fallbackPlan);
            renderAll();
            showToast("Auto-filled a Low-GI meal set & synced Dashboard.");
            return;
        }

        lastAutoFillPresetIndex = (lastAutoFillPresetIndex + 1) % sets.length;
        const chosen = sets[lastAutoFillPresetIndex];

        saveMealPlan(chosen.plan);
        renderAll();
        showToast(`Auto-filled ${chosen.name} & synced Dashboard.`);
    });

    document.getElementById("syncDashboardBtn")?.addEventListener("click", async () => {
        const plan = getMealPlan();
        const log = buildDashboardLogFromPlan(plan);
        if (log.length === 0) {
            showToast("Add at least one meal before syncing.");
            return;
        }
        await syncMealPlanToDashboard(plan, { immediateDb: true });
        showToast(`Synced ${log.length} planned meals to Dashboard.`);
        setTimeout(() => {
            window.location.href = "/dashboard";
        }, 250);
    });
});