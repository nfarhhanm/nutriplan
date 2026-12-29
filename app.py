import json
import os
import secrets
import urllib.request
import joblib
import mysql.connector
import pandas as pd
import re
import hashlib
import resend
from mysql.connector import Error
from datetime import datetime, timedelta, timezone
from flask import redirect
from flask import Flask, jsonify, render_template, request, session
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

GOOGLE_CLIENT_ID = os.environ.get(
    "GOOGLE_CLIENT_ID",
    "663354609898-vrkji9cn1ev6bn2urppdvriar3evqj1d.apps.googleusercontent.com",
)

app = Flask(__name__, template_folder="templates", static_folder="static")
app.secret_key = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)
CORS(app, supports_credentials=True)

# ==========================================
# 1. MYSQL CONFIGURATION (Local defaults + Env overrides for hosting)
# ==========================================
DB_CONFIG = {
    "host": os.environ.get("DB_HOST", "localhost").strip(),
    "port": int(str(os.environ.get("DB_PORT", "3306")).strip()),
    "user": os.environ.get("DB_USER", "root").strip(),
    "password": os.environ.get("DB_PASSWORD", "").strip(),
    "database": os.environ.get("DB_NAME", "nutriplan_db").strip(),
    "connection_timeout": 15,
    "use_pure": True,
}


def get_db_connection():
    try:
        return mysql.connector.connect(**DB_CONFIG)
    except Error as err:
        print(f"[MySQL Warning] Connection failed: {err}", flush=True)
        return None


# ==========================================
# 2. LOAD TRAINED ML MODELS
# ==========================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")

cal_model = joblib.load(os.path.join(MODELS_DIR, "nutriplan_calorie_model.pkl"))
food_model = joblib.load(os.path.join(MODELS_DIR, "nutriplan_food_suitability_model.pkl"))
benchmarks_df = pd.read_csv(
    os.path.join(MODELS_DIR, "diabetic_meal_benchmarks.csv"),
    index_col="Meal",
)

catalog_path = os.path.join(MODELS_DIR, "food_catalog.csv")
food_catalog_df = pd.read_csv(catalog_path) if os.path.exists(catalog_path) else None

meta_path = os.path.join(MODELS_DIR, "imputation_meta.joblib")
imputation_meta = joblib.load(meta_path) if os.path.exists(meta_path) else {}
FIBER_CONTENT_MEDIAN = float(imputation_meta.get("fiber_content_median", 4.0))

VALID_ACTIVITIES = {
    "sedentary",
    "lightly active",
    "moderately active",
    "very active",
    "extra active",
}

STRESS_MULTIPLIERS = {
    "low": 1.0,
    "moderate": 1.05,
    "high": 1.10,
    "very high": 1.15,
}

CALORIE_FEATURES = ["age", "weight_kg", "height_cm", "BMI", "BMR", "gender", "activity_level"]
FOOD_FEATURES = [
    "Glycemic Index",
    "Calories",
    "Carbohydrates",
    "Protein",
    "Fat",
    "Fiber Content",
    "Net_Carbs",
    "Glycemic_Load",
    "Sodium Content",
    "Potassium Content",
    "Magnesium Content",
    "Calcium Content",
]


def map_activity_factor_to_label(val) -> str:
    s = str(val).strip().lower()
    if s in VALID_ACTIVITIES:
        return s
    try:
        num = float(s)
        if num <= 1.25:
            return "sedentary"
        if num <= 1.45:
            return "lightly active"
        if num <= 1.65:
            return "moderately active"
        return "very active"
    except ValueError:
        return "lightly active"


def resolve_stress_factor(data: dict) -> tuple[str, float]:
    raw_label = str(data.get("stress", "moderate")).strip().lower()
    label_map = {
        "low": "Low",
        "moderate": "Moderate",
        "high": "High",
        "very high": "Very High",
    }
    label = label_map.get(raw_label, "Moderate")
    if "stress_factor" in data and data["stress_factor"] not in (None, ""):
        try:
            factor = float(data["stress_factor"])
            return label, max(0.85, min(1.30, factor))
        except (TypeError, ValueError):
            pass
    return label, STRESS_MULTIPLIERS[label.lower()]


def calculate_bmi(weight_kg: float, height_cm: float) -> float:
    height_m = height_cm / 100.0
    return float(weight_kg / (height_m ** 2))


def calculate_bmr(weight_kg: float, height_cm: float, age: float, gender: str) -> float:
    g = str(gender).strip().lower()
    base = 10.0 * weight_kg + 6.25 * height_cm - 5.0 * age
    return float(base + 5.0) if g == "male" else float(base - 161.0)


def classify_glycemic_load(gl: float) -> dict:
    val = float(gl)
    if val <= 10.0:
        level, color = "Low", "green"
    elif val < 20.0:
        level, color = "Medium", "amber"
    else:
        level, color = "High", "red"
    slider_pct = max(0.0, min(100.0, (val / 45.0) * 100.0))
    return {"level": level, "color": color, "slider_pct": round(slider_pct, 1)}


def calculate_ibw_and_adjbw(weight_kg: float, height_cm: float, gender: str) -> dict:
    inches = height_cm / 2.54
    g = str(gender).strip().lower()
    ibw = (50.0 + 2.3 * (inches - 60.0)) if g == "male" else (45.5 + 2.3 * (inches - 60.0))
    adj_bw = ibw + 0.25 * (weight_kg - ibw)
    return {"ibw_kg": round(ibw, 1), "adj_bw_kg": round(adj_bw, 1)}


def calculate_fiber_target_g(target_calories: float, gender: str) -> int:
    min_floor = 30.0 if str(gender).strip().lower() == "male" else 25.0
    return round(min(35.0, max(min_floor, 0.014 * float(target_calories))))


def calculate_carb_exchanges_and_bolus(carbs_g: float, icr: float | None = None) -> dict:
    exchanges = float(carbs_g) / 15.0
    bolus_units = (float(carbs_g) / float(icr)) if (icr and float(icr) > 0) else None
    return {
        "carb_exchanges": round(exchanges, 1),
        "estimated_bolus_units": round(bolus_units, 1) if bolus_units is not None else None,
    }


ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.20,
    "lightly active": 1.375,
    "moderately active": 1.55,
    "very active": 1.725,
}


def parse_hba1c(val) -> float | None:
    if val is None or str(val).strip() == "":
        return None
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None
    if num != num:
        return None
    return max(3.0, min(20.0, round(num, 2)))


def get_carb_ratio(hba1c: float | None, goal: str = "maintain") -> float:
    if hba1c is not None and hba1c >= 7.0:
        return 0.45
    return 0.50


def run_ml_calorie_prediction(data: dict) -> dict:
    age = float(data.get("age", 32))
    weight_kg = float(data.get("weight_kg", 72.0))
    height_cm = float(data.get("height_cm", 168.0))
    gender = str(data.get("gender", "female")).strip().lower()
    if gender not in {"male", "female"}:
        gender = "female"

    activity_level = map_activity_factor_to_label(data.get("activity_level", "lightly active"))
    goal = str(data.get("goal", "maintain")).strip().lower()
    stress_label, stress_factor = resolve_stress_factor(data)

    bmi = calculate_bmi(weight_kg, height_cm)
    bmr = calculate_bmr(weight_kg, height_cm, age, gender)

    user_df = pd.DataFrame(
        [
            {
                "age": age,
                "weight_kg": weight_kg,
                "height_cm": height_cm,
                "BMI": bmi,
                "BMR": bmr,
                "gender": gender,
                "activity_level": activity_level,
            }
        ]
    )[CALORIE_FEATURES]

    activity_mult = ACTIVITY_MULTIPLIERS.get(activity_level, 1.375)
    formula_calories = bmr * activity_mult * stress_factor
    ml_calories = float(cal_model.predict(user_df)[0]) * stress_factor
    pred_calories = ml_calories if ml_calories >= bmr * 1.15 else formula_calories

    if goal == "lose":
        pred_calories *= 0.85
    elif goal == "gain":
        pred_calories *= 1.10

    hba1c = parse_hba1c(data.get("hba1c"))
    carb_ratio = get_carb_ratio(hba1c, goal)
    protein_ratio = 0.30 if goal == "diabetes" else 0.25
    fat_ratio = max(0.05, 1.0 - carb_ratio - protein_ratio)

    return {
        "bmi": round(bmi, 1),
        "bmr": round(bmr),
        "activity_level": activity_level,
        "stress": stress_label,
        "stress_factor": stress_factor,
        "goal": goal,
        "hba1c": hba1c,
        "carb_ratio": carb_ratio,
        "targets": {
            "calories": round(pred_calories),
            "protein": round((pred_calories * protein_ratio) / 4.0),
            "carbs": round((pred_calories * carb_ratio) / 4.0),
            "fat": round((pred_calories * fat_ratio) / 9.0),
            "fibre": calculate_fiber_target_g(pred_calories, gender),
            "sugarLimit": 25,
        },
    }


def _parse_meal_num(meal_input: dict, key: str, default: float) -> float:
    raw = meal_input.get(key, default)
    if raw is None or raw == "":
        return default
    try:
        return float(raw)
    except (TypeError, ValueError):
        return default


def nutriplan_merged_pipeline(
    user_input: dict,
    meal_input: dict,
    meal_type: str = "Lunch",
    cal_model_obj=cal_model,
    food_model_obj=food_model,
    benchmarks: pd.DataFrame = benchmarks_df,
    food_catalog: pd.DataFrame | None = food_catalog_df,
    fiber_median: float = FIBER_CONTENT_MEDIAN,
) -> dict:
    calories = _parse_meal_num(meal_input, "Calories", 400.0)
    carbs = _parse_meal_num(meal_input, "Carbs", 45.0)
    protein = _parse_meal_num(meal_input, "Protein", 15.0)
    fat = _parse_meal_num(meal_input, "Fat", 10.0)
    fiber = _parse_meal_num(meal_input, "Fiber", fiber_median)
    gi = _parse_meal_num(meal_input, "Glycemic_Index", 55.0)
    sodium = _parse_meal_num(meal_input, "Sodium", 300.0)
    potassium = _parse_meal_num(meal_input, "Potassium", 200.0)
    magnesium = _parse_meal_num(meal_input, "Magnesium", 30.0)
    calcium = _parse_meal_num(meal_input, "Calcium", 50.0)

    net_carbs = max(0.0, carbs - fiber)
    glycemic_load = (gi * net_carbs) / 100.0
    gl_band = classify_glycemic_load(glycemic_load)

    food_df = pd.DataFrame(
        [
            {
                "Glycemic Index": gi,
                "Calories": calories,
                "Carbohydrates": carbs,
                "Protein": protein,
                "Fat": fat,
                "Fiber Content": fiber,
                "Net_Carbs": net_carbs,
                "Glycemic_Load": glycemic_load,
                "Sodium Content": sodium,
                "Potassium Content": potassium,
                "Magnesium Content": magnesium,
                "Calcium Content": calcium,
            }
        ]
    )[FOOD_FEATURES]

    suitable_flag = int(food_model_obj.predict(food_df)[0])
    if hasattr(food_model_obj, "predict_proba"):
        proba_arr = food_model_obj.predict_proba(food_df)[0]
        if hasattr(food_model_obj, "classes_") and 1 in list(food_model_obj.classes_):
            pos_idx = list(food_model_obj.classes_).index(1)
            suitable_prob = float(proba_arr[pos_idx])
        else:
            suitable_prob = float(proba_arr[-1])
    else:
        suitable_prob = float(suitable_flag)

    mtype = meal_type if meal_type in benchmarks.index else benchmarks.index[0]
    bench = benchmarks.loc[mtype]

    reduce_items = []
    add_items = []
    warnings = []

    if carbs > bench["Carbs"]:
        reduce_items.append(f"Carbohydrates by ~{carbs - bench['Carbs']:.1f}g (benchmark: {bench['Carbs']:.1f}g)")
        warnings.append(f"Carbs exceed {mtype} diabetic benchmark ({bench['Carbs']:.1f}g).")
    if gi > 55:
        reduce_items.append(f"High-GI foods (current GI: {gi:.0f}; aim for Low GI <= 55)")
        warnings.append(f"Glycemic Index is {gi:.0f} (> 55).")
    if gl_band["level"] != "Low":
        warnings.append(f"Glycemic Load is {gl_band['level']} ({glycemic_load:.1f}).")
    if fiber < bench["Fiber"]:
        add_items.append(f"Dietary fibre by +{bench['Fiber'] - fiber:.1f}g (ulam, vegetables, oats)")
    if protein < bench["Protein"]:
        add_items.append(f"Lean protein by +{bench['Protein'] - protein:.1f}g (fish, eggs, tofu)")

    effective_suitable = bool(suitable_flag == 1) and gl_band["level"] != "High" and len(warnings) == 0

    catalog_match = None
    food_name = meal_input.get("food_name", "Logged Meal")
    if food_catalog is not None and food_name:
        key = str(food_name).strip().lower()
        if "food_key" in food_catalog.columns:
            matches = food_catalog[food_catalog["food_key"] == key]
        elif "Food Name" in food_catalog.columns:
            matches = food_catalog[food_catalog["Food Name"].astype(str).str.lower().str.strip() == key]
        else:
            matches = pd.DataFrame()
        if not matches.empty:
            row = matches.iloc[0]
            catalog_match = {
                "matched_food": row.get("Food Name", food_name),
                "category": row.get("category", "General / Diabetes Food"),
                "iron_mg": round(float(row["iron"]), 2) if "iron" in row and pd.notna(row["iron"]) else None,
                "vitamin_c_mg": round(float(row["vitamin_c"]), 2) if "vitamin_c" in row and pd.notna(row["vitamin_c"]) else None,
            }

    target_summary = run_ml_calorie_prediction(user_input) if user_input else None
    exch_bolus = calculate_carb_exchanges_and_bolus(carbs, meal_input.get("ICR"))

    return {
        "user_metrics": target_summary,
        "meal_metrics": {
            "food_name": food_name,
            "net_carbs_g": round(net_carbs, 1),
            "carb_exchanges": exch_bolus["carb_exchanges"],
            "estimated_bolus_units": exch_bolus["estimated_bolus_units"],
            "glycemic_load": round(glycemic_load, 1),
            "gl_level": gl_band["level"],
            "gl_color": gl_band["color"],
            "gl_slider_pct": gl_band["slider_pct"],
        },
        "ml_suitability": {
            "diabetes_suitable": effective_suitable,
            "ml_raw_suitable": bool(suitable_flag == 1),
            "confidence_pct": round(suitable_prob * 100.0, 1),
            "warnings": warnings,
        },
        "recommendations": {
            "reduce": reduce_items if reduce_items else ["None — within target limits"],
            "add": add_items if add_items else ["None — meets target fibre and protein"],
        },
        "catalog_match": catalog_match,
    }


def run_ml_food_suitability(meal_input: dict, meal_type: str = "Lunch", user_input: dict | None = None) -> dict:
    merged = nutriplan_merged_pipeline(
        user_input=user_input or {},
        meal_input=meal_input,
        meal_type=meal_type,
    )
    return {
        "food_name": merged["meal_metrics"]["food_name"],
        "net_carbs_g": merged["meal_metrics"]["net_carbs_g"],
        "glycemic_load": merged["meal_metrics"]["glycemic_load"],
        "gl_level": merged["meal_metrics"]["gl_level"],
        "gl_color": merged["meal_metrics"]["gl_color"],
        "gl_slider_pct": merged["meal_metrics"]["gl_slider_pct"],
        "diabetes_suitable": merged["ml_suitability"]["diabetes_suitable"],
        "ml_raw_suitable": merged["ml_suitability"]["ml_raw_suitable"],
        "confidence_pct": merged["ml_suitability"]["confidence_pct"],
        "warnings": merged["ml_suitability"]["warnings"],
        "reduce": merged["recommendations"]["reduce"],
        "add": merged["recommendations"]["add"],
        "meal_metrics": merged["meal_metrics"],
        "ml_suitability": merged["ml_suitability"],
        "recommendations": merged["recommendations"],
        "catalog_match": merged["catalog_match"],
    }


# ==========================================
# 3. HTML PAGE ROUTES
# ==========================================
@app.route("/")
@app.route("/homepage.html")
def homepage():
    return render_template("homepage.html")


@app.route("/login")
@app.route("/login.html")
def login_page():
    return render_template("login.html")


@app.route("/survey")
@app.route("/survey.html")
def survey_page():
    return render_template("survey.html")


@app.route("/dashboard")
@app.route("/dashboard.html")
def dashboard_page():
    return render_template("dashboard.html")


@app.route("/calculator")
@app.route("/calculator.html")
def calculator_page():
    return render_template("calculator.html")


@app.route("/meal-planner")
@app.route("/meal_planner.html")
def meal_planner_page():
    return render_template("meal_planner.html")


@app.route("/info")
@app.route("/info.html")
def info_page():
    return render_template("info.html")


@app.route("/formula")
@app.route("/formula.html")
def formula_page():
    return render_template("formula.html")


@app.route("/profile")
@app.route("/profile.html")
def profile_page():
    return render_template("profile.html")


# ==========================================
# 4. AUTH API ROUTES
# ==========================================
@app.route("/api/signup", methods=["POST"])
def api_signup():
    data = request.get_json(force=True)
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    provider = str(data.get("provider", "email")).strip().lower()

    PASSWORD_POLICY_RE = re.compile(r"^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$")
    RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "").strip()
    EMAIL_FROM = os.environ.get("EMAIL_FROM", "NutriPlan <onboarding@resend.dev>").strip()
    APP_BASE_URL = os.environ.get("APP_BASE_URL", "http://127.0.0.1:5000").rstrip("/")


    def is_strong_password(password: str) -> bool:
        return bool(PASSWORD_POLICY_RE.match(password or ""))

    if not name or not email:
        return jsonify({"success": False, "error": "Name and email are required."}), 400
    if provider == "email" and not is_strong_password(password):
        return jsonify({
            "success": False,
            "error": "Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 symbol.",
        }), 400
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
    except Error as err:
        print(f"[MySQL Signup Error] {err}", flush=True)
        return jsonify({"success": False, "error": f"MySQL error: {err}"}), 500
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT user_id FROM users WHERE email = %s", (email,))
        if cursor.fetchone():
            return jsonify({"success": False, "error": "Email already registered."}), 409

        pw_hash = generate_password_hash(password) if password else None
        is_verified = 1 if provider == "google" else 0
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        expires_at = (datetime.now(timezone.utc) + timedelta(hours=24)).strftime("%Y-%m-%d %H:%M:%S")

        cursor.execute(
            """
            INSERT INTO users
              (full_name, email, password_hash, auth_provider, email_verified, verification_token_hash, verification_expires_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (name, email, pw_hash, provider, is_verified, token_hash, expires_at if not is_verified else None),
        )
        conn.commit()
        user_id = cursor.lastrowid

        if not is_verified:
            verify_url = f"{APP_BASE_URL}/verify-email?token={raw_token}"
            if not RESEND_API_KEY:
                print("[Resend Warning] RESEND_API_KEY is not set; verification email skipped.", flush=True)
            else:
                try:
                    resend.api_key = RESEND_API_KEY
                    resp = resend.Emails.send({
                        "from": EMAIL_FROM,
                        "to": [email],
                        "subject": "Verify your NutriPlan email",
                        "html": f"<p>Hi {name},</p><p>Click <a href='{verify_url}'>here</a> to verify your email (expires in 24 hours).</p>",
                    })
                    print(f"[Resend Sent] {resp}", flush=True)
                except Exception as err:
                    print(f"[Resend Error] {err}", flush=True)
            return jsonify({
                "success": True,
                "requires_verification": True,
                "message": "Account created. Check your email for the verification link before logging in.",
            }), 201

        session.clear()
        session["user_id"] = user_id
        return jsonify({
            "success": True,
            "requires_verification": False,
            "user": {"user_id": user_id, "name": name, "email": email, "method": provider},
        })
    finally:
        cursor.close()
        conn.close()


@app.route("/api/login", methods=["POST"])
def api_login():
    data = request.get_json(force=True)
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    PASSWORD_POLICY_RE = re.compile(r"^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$")
    RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "").strip()
    EMAIL_FROM = os.environ.get("EMAIL_FROM", "NutriPlan <onboarding@resend.dev>").strip()
    APP_BASE_URL = os.environ.get("APP_BASE_URL", "http://127.0.0.1:5000").rstrip("/")


    def is_strong_password(password: str) -> bool:
        return bool(PASSWORD_POLICY_RE.match(password or ""))

    if not email:
        return jsonify({"success": False, "error": "Email is required."}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "error": "Cannot connect to MySQL database."}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()

        if not user:
            return jsonify({"success": False, "error": "No account found with this email."}), 404

        if user["password_hash"] and not check_password_hash(user["password_hash"], password):
            return jsonify({"success": False, "error": "Incorrect password."}), 401

        if user.get("auth_provider") == "email" and not user.get("email_verified"):
            return jsonify({
                "success": False,
                "error": "Please verify your email address using the link sent to your inbox before logging in.",
            }), 403

        session.clear()
        session["user_id"] = user["user_id"]
        return jsonify(
            {
                "success": True,
                "user": {
                    "user_id": user["user_id"],
                    "name": user["full_name"],
                    "email": user["email"],
                    "method": user["auth_provider"] or "email",
                },
            }
        )
    finally:
        cursor.close()
        conn.close()


@app.route("/api/auth/google", methods=["POST"])
def api_auth_google():
    data = request.get_json(force=True)
    mode = str(data.get("mode", "login")).strip().lower()
    access_token = data.get("access_token")
    if not access_token:
        return jsonify({"success": False, "error": "Missing Google access token."}), 400

    try:
        req = urllib.request.Request(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            userinfo = json.loads(resp.read().decode())
        email = str(userinfo.get("email", "")).strip().lower()
        name = (
            str(userinfo.get("name", "")).strip()
            or (email.split("@")[0].title() if email else "Google User")
        )
    except Exception:
        return jsonify({"success": False, "error": "Invalid Google access token."}), 401

    if not email:
        return jsonify({"success": False, "error": "Google account email not found."}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "error": "Cannot connect to MySQL database."}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()

        if user:
            if mode == "signup":
                return jsonify({"success": False, "error": "Email already registered. Please log in instead."}), 409

            is_new_user = False
            user_obj = {
                "user_id": user["user_id"],
                "name": user["full_name"],
                "email": user["email"],
                "method": user["auth_provider"] or "google",
            }
        else:
            is_new_user = True
            cursor.execute(
                "INSERT INTO users (full_name, email, password_hash, auth_provider) VALUES (%s, %s, %s, %s)",
                (name, email, None, "google"),
            )
            conn.commit()
            user_obj = {
                "user_id": cursor.lastrowid,
                "name": name,
                "email": email,
                "method": "google",
            }

        session["user_id"] = user_obj["user_id"]
        return jsonify({"success": True, "is_new_user": is_new_user, "user": user_obj})
    finally:
        cursor.close()
        conn.close()


@app.route("/api/logout", methods=["POST"])
def api_logout():
    session.clear()
    return jsonify({"success": True})


@app.route("/api/me", methods=["GET"])
def api_me():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"authenticated": False, "user": None})

    conn = get_db_connection()
    if conn is None:
        return jsonify({"authenticated": False, "user": None})

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT user_id, full_name, email, auth_provider FROM users WHERE user_id = %s",
            (user_id,),
        )
        user = cursor.fetchone()
        if not user:
            return jsonify({"authenticated": False, "user": None})

        return jsonify(
            {
                "authenticated": True,
                "user": {
                    "user_id": user["user_id"],
                    "name": user["full_name"],
                    "email": user["email"],
                    "method": user["auth_provider"] or "email",
                },
            }
        )
    finally:
        cursor.close()
        conn.close()

@app.route("/verify-email", methods=["GET"])
def verify_email():
    import hashlib

    token = str(request.args.get("token", "")).strip()
    if not token:
        return "Invalid verification link.", 400

    token_hash = hashlib.sha256(token.encode()).hexdigest()
    conn = get_db_connection()
    if conn is None:
        return "Database unavailable.", 500

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT user_id, verification_expires_at
            FROM users
            WHERE verification_token_hash = %s
            """,
            (token_hash,),
        )
        user = cursor.fetchone()
        if not user:
            return "Verification link is invalid or already used.", 400

        exp = user.get("verification_expires_at")
        if exp and datetime.now(timezone.utc) > exp.replace(tzinfo=timezone.utc):
            return "Verification link has expired. Please sign up again or request a new link.", 400

        cursor.execute(
            """
            UPDATE users
            SET email_verified = 1, verification_token_hash = NULL, verification_expires_at = NULL
            WHERE user_id = %s
            """,
            (user["user_id"],),
        )
        conn.commit()
        session.clear()
        session["user_id"] = user["user_id"]
        return redirect("/survey?verified=1")
    finally:
        cursor.close()
        conn.close()


# ==========================================
# 5. ML PREDICTION, TARGET HISTORY & MEAL LOG API ROUTES
# ==========================================
@app.route("/api/predict-targets", methods=["POST"])
def api_predict_targets():
    data = request.get_json(force=True)
    ml_res = run_ml_calorie_prediction(data)
    t = ml_res["targets"]

    conn = get_db_connection()
    db_saved = False
    if conn is not None:
        cursor = conn.cursor()
        try:
            cursor.execute(
                """
                INSERT INTO user_targets
                (user_id, age, gender, height_cm, weight_kg, hba1c, activity_level, stress, goal, diabetes_aware,
                 bmi, bmr_kcal, target_calories_kcal, carbs_g, protein_g, fat_g, fiber_g, sugar_limit_g)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    session.get("user_id"),
                    int(float(data.get("age", 32))),
                    str(data.get("gender", "female")),
                    float(data.get("height_cm", 168)),
                    float(data.get("weight_kg", 72)),
                    ml_res["hba1c"],
                    ml_res["activity_level"],
                    ml_res["stress"],
                    ml_res["goal"],
                    1,
                    ml_res["bmi"],
                    ml_res["bmr"],
                    t["calories"],
                    t["carbs"],
                    t["protein"],
                    t["fat"],
                    t["fibre"],
                    t["sugarLimit"],
                ),
            )
            conn.commit()
            db_saved = True
        except Error as err:
            print(f"[MySQL Error] {err}")
        finally:
            cursor.close()
            conn.close()

    return jsonify({"success": True, "db_saved": db_saved, **ml_res})


@app.route("/api/target-history", methods=["GET"])
def api_target_history():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": True, "history": []})

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "history": []})

    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT * FROM user_targets
            WHERE user_id = %s
            ORDER BY target_id DESC
            LIMIT 10
            """,
            (user_id,),
        )
        rows = cursor.fetchall()
        history = []
        for r in rows:
            history.append(
                {
                    "id": r.get("target_id"),
                    "savedAt": str(r.get("created_at") or ""),
                    "age": r.get("age"),
                    "gender": r.get("gender"),
                    "height_cm": r.get("height_cm"),
                    "weight_kg": r.get("weight_kg"),
                    "hba1c": r.get("hba1c"),
                    "activity_level": r.get("activity_level"),
                    "stress": r.get("stress") or "Moderate",
                    "goal": r.get("goal"),
                    "bmi": r.get("bmi"),
                    "bmr": r.get("bmr_kcal"),
                    "targets": {
                        "calories": r.get("target_calories_kcal"),
                        "protein": r.get("protein_g"),
                        "carbs": r.get("carbs_g"),
                        "fat": r.get("fat_g"),
                        "fibre": r.get("fiber_g"),
                        "sugarLimit": r.get("sugar_limit_g") or 25,
                    },
                }
            )
        return jsonify({"success": True, "history": history})
    finally:
        cursor.close()
        conn.close()


@app.route("/api/target-history", methods=["DELETE"])
def api_delete_target_history():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "error": "Not authenticated."}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "error": "Cannot connect to MySQL database."}), 500

    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM user_targets WHERE user_id = %s", (user_id,))
        conn.commit()
        deleted_rows = cursor.rowcount
        return jsonify({"success": True, "deleted": deleted_rows})
    except Error as err:
        print(f"[MySQL Delete Error] {err}")
        return jsonify({"success": False, "error": "Failed to clear target history."}), 500
    finally:
        cursor.close()
        conn.close()


@app.route("/api/target-history/<int:target_id>", methods=["DELETE"])
def api_delete_target_history_item(target_id: int):
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "error": "Not authenticated."}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "error": "Cannot connect to MySQL database."}), 500

    cursor = conn.cursor()
    try:
        cursor.execute(
            "DELETE FROM user_targets WHERE target_id = %s AND user_id = %s",
            (target_id, user_id),
        )
        conn.commit()
        return jsonify({"success": True, "deleted": cursor.rowcount})
    except Error as err:
        print(f"[MySQL Delete Item Error] {err}")
        return jsonify({"success": False, "error": "Failed to delete history item."}), 500
    finally:
        cursor.close()
        conn.close()

@app.route("/api/meal-logs/today", methods=["DELETE"])
def api_clear_today_meals():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "error": "Not authenticated."}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "error": "Cannot connect to MySQL database."}), 500

    cursor = conn.cursor()
    try:
        cursor.execute(
            "DELETE FROM meal_logs WHERE user_id = %s AND DATE(created_at) = CURDATE()",
            (user_id,),
        )
        conn.commit()
        return jsonify({"success": True, "deleted": cursor.rowcount})
    except Error as err:
        print(f"[MySQL Clear Meals Error] {err}", flush=True)
        return jsonify({"success": False, "error": "Failed to clear today's meals."}), 500
    finally:
        cursor.close()
        conn.close()


@app.route("/api/analyze-meal", methods=["POST"])
def api_analyze_meal():
    data = request.get_json(force=True)
    meal_input = data.get("meal_input", {})
    meal_type = data.get("meal_type", "Lunch")
    user_input = data.get("user_input", {})

    merged = nutriplan_merged_pipeline(
        user_input=user_input,
        meal_input=meal_input,
        meal_type=meal_type,
    )
    ml_meal = run_ml_food_suitability(meal_input, meal_type, user_input=user_input)

    calories_val = _parse_meal_num(meal_input, "Calories", 0.0)
    carbs_val = _parse_meal_num(meal_input, "Carbs", 0.0)
    protein_val = _parse_meal_num(meal_input, "Protein", 0.0)
    fat_val = _parse_meal_num(meal_input, "Fat", 0.0)
    fiber_val = _parse_meal_num(meal_input, "Fiber", 0.0)
    gi_val = _parse_meal_num(meal_input, "Glycemic_Index", 55.0)

    conn = get_db_connection()
    db_saved = False
    if conn is not None:
        cursor = conn.cursor()
        try:
            cursor.execute(
                """
                INSERT INTO meal_logs
                (user_id, meal_type, food_name, calories, carbs_g, protein_g, fat_g, fiber_g,
                 glycemic_index, net_carbs_g, glycemic_load, diabetes_suitable,
                 suitability_confidence_pct, reduce_advice, add_advice)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    session.get("user_id"),
                    meal_type,
                    ml_meal["food_name"],
                    calories_val,
                    carbs_val,
                    protein_val,
                    fat_val,
                    fiber_val,
                    gi_val,
                    ml_meal["net_carbs_g"],
                    ml_meal["glycemic_load"],
                    1 if ml_meal["diabetes_suitable"] else 0,
                    ml_meal["confidence_pct"],
                    "; ".join(ml_meal["reduce"]),
                    "; ".join(ml_meal["add"]),
                ),
            )
            conn.commit()
            db_saved = True
        except Error as err:
            print(f"[MySQL Meal Log Error] {err}")
        finally:
            cursor.close()
            conn.close()

    return jsonify(
        {
            "success": True,
            "db_saved": db_saved,
            "analysis": ml_meal,
            "meal_metrics": merged["meal_metrics"],
            "recommendations": merged["recommendations"],
            "ml_suitability": merged["ml_suitability"],
            "catalog_match": merged["catalog_match"],
        }
    )

@app.route("/api/sync-meals", methods=["POST"])
def api_sync_meals():
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "db_saved": False, "error": "Guest session"}), 200

    data = request.get_json(force=True) or {}
    meals = data.get("meals") or []

    conn = get_db_connection()
    if conn is None:
        return jsonify({"success": False, "db_saved": False, "error": "MySQL unavailable"}), 500

    cursor = conn.cursor()
    try:
        cursor.execute(
            "DELETE FROM meal_logs WHERE user_id = %s AND DATE(created_at) = CURDATE()",
            (user_id,),
        )
        for m in meals:
            meal_type = str(m.get("meal_type") or m.get("slot") or "Lunch")
            food_name = str(m.get("food_name") or m.get("name") or "Planned Meal")
            calories_val = _parse_meal_num(m, "Calories", 0.0)
            carbs_val = _parse_meal_num(m, "Carbs", 0.0)
            protein_val = _parse_meal_num(m, "Protein", 0.0)
            fat_val = _parse_meal_num(m, "Fat", 0.0)
            fiber_val = _parse_meal_num(m, "Fiber", 0.0)
            gi_val = _parse_meal_num(m, "Glycemic_Index", 55.0)
            net_carbs = max(0.0, carbs_val - fiber_val)
            gl = (gi_val * net_carbs) / 100.0

            cursor.execute(
                """
                INSERT INTO meal_logs
                (user_id, meal_type, food_name, calories, carbs_g, protein_g, fat_g, fiber_g,
                 glycemic_index, net_carbs_g, glycemic_load, diabetes_suitable,
                 suitability_confidence_pct, reduce_advice, add_advice)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    user_id,
                    meal_type,
                    food_name,
                    calories_val,
                    carbs_val,
                    protein_val,
                    fat_val,
                    fiber_val,
                    gi_val,
                    net_carbs,
                    gl,
                    1 if gl < 20.0 and gi_val <= 55.0 else 0,
                    0.0,
                    "",
                    "",
                ),
            )
        conn.commit()
        return jsonify({"success": True, "db_saved": True, "count": len(meals)})
    except Error as err:
        print(f"[MySQL Sync Meals Error] {err}", flush=True)
        return jsonify({"success": False, "db_saved": False, "error": "Failed to sync meals."}), 500
    finally:
        cursor.close()
        conn.close()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=os.environ.get("FLASK_DEBUG") == "1")