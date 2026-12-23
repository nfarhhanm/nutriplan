import os
import joblib
import numpy as np
import pandas as pd

from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.linear_model import Ridge, LogisticRegression
from sklearn.ensemble import (
    RandomForestRegressor,
    GradientBoostingRegressor,
    VotingRegressor,
    RandomForestClassifier,
    GradientBoostingClassifier,
)
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
    accuracy_score,
    f1_score,
    classification_report,
)

# ==========================================================
# 1. CALCULATOR & NUTRITION FORMULAS MODULE
# ==========================================================
VALID_ACTIVITIES = {
    "sedentary",
    "lightly active",
    "moderately active",
    "very active",
}

CALORIE_FEATURES = [
    "age",
    "weight_kg",
    "height_cm",
    "BMI",
    "BMR",
    "gender",
    "activity_level",
]
CALORIE_TARGET = "target_daily_calories"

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
FOOD_TARGET = "Suitable for Diabetes"


def calculate_bmi(weight_kg: float, height_cm: float) -> float:
    height_m = float(height_cm) / 100.0
    if height_m <= 0:
        raise ValueError("Height must be greater than 0 cm.")
    return float(float(weight_kg) / (height_m ** 2))


def calculate_bmr_mifflin_st_jeor(
    weight_kg: float, height_cm: float, age: float, gender: str
) -> float:
    g = str(gender).strip().lower()
    base = 10.0 * float(weight_kg) + 6.25 * float(height_cm) - 5.0 * float(age)
    return float(base + 5.0) if g == "male" else float(base - 161.0)


def calculate_net_carbs(carbs_g: float, fiber_g: float) -> float:
    return float(max(0.0, float(carbs_g) - float(fiber_g)))


def calculate_glycemic_load(glycemic_index: float, net_carbs_g: float) -> float:
    return float((float(glycemic_index) * float(net_carbs_g)) / 100.0)


def classify_glycemic_load(gl: float) -> dict:
    val = float(gl)
    if val <= 10.0:
        level, color = "Low", "green"
    elif val < 20.0:
        level, color = "Medium", "amber"
    else:
        level, color = "High", "red"
    # Normalized 0..100 position for a 3-zone slider (Low <=10, Med 11-19, High >=20)
    slider_pct = max(0.0, min(100.0, (val / 45.0) * 100.0))
    return {"level": level, "color": color, "slider_pct": round(slider_pct, 1)}


def calculate_daily_macro_targets(pred_calories: float) -> dict:
    cal = float(pred_calories)
    return {
        "target_calories_kcal": round(cal, 1),
        "carbs_g": round((cal * 0.50) / 4.0, 1),
        "protein_g": round((cal * 0.18) / 4.0, 1),
        "fat_g": round((cal * 0.30) / 9.0, 1),
        "fiber_g": 28.0,
    }


def calculate_meal_adjustments(
    meal_input: dict, meal_type: str, benchmarks_df: pd.DataFrame
) -> tuple[list[str], list[str], list[str]]:
    notes = []
    if benchmarks_df is None or benchmarks_df.empty:
        return (
            ["Benchmark data unavailable"],
            ["Benchmark data unavailable"],
            ["Empty benchmarks_df passed to calculate_meal_adjustments."],
        )

    if meal_type in benchmarks_df.index:
        mtype = meal_type
    elif "Lunch" in benchmarks_df.index:
        mtype = "Lunch"
        notes.append(f"Unrecognized meal_type '{meal_type}'; defaulted to 'Lunch'.")
    else:
        mtype = benchmarks_df.index[0]
        notes.append(f"Unrecognized meal_type '{meal_type}'; defaulted to '{mtype}'.")

    bench = benchmarks_df.loc[mtype]

    carbs = float(meal_input.get("Carbs", meal_input.get("Carbohydrates", 45.0)))
    protein = float(meal_input.get("Protein", 15.0))
    fat = float(meal_input.get("Fat", 10.0))
    fiber = float(meal_input.get("Fiber", meal_input.get("Fiber Content", 4.0)))
    gi = float(meal_input.get("Glycemic_Index", meal_input.get("Glycemic Index", 55.0)))

    reduce_items = []
    add_items = []

    if carbs > bench["Carbs"]:
        reduce_items.append(
            f"Carbohydrates by ~{carbs - bench['Carbs']:.1f} g (benchmark: {bench['Carbs']:.1f} g)"
        )
    if gi > 55:
        reduce_items.append(
            f"High-GI foods (current GI: {gi:.0f}; aim for <= 55)"
        )
    if fat > bench["Fat"] * 1.2:
        reduce_items.append(
            f"Excess fat by ~{fat - bench['Fat']:.1f} g (benchmark: {bench['Fat']:.1f} g)"
        )

    if fiber < bench["Fiber"]:
        add_items.append(
            f"Dietary fibre by +{bench['Fiber'] - fiber:.1f} g (ulam or vegetables)"
        )
    if protein < bench["Protein"]:
        add_items.append(
            f"Lean protein by +{bench['Protein'] - protein:.1f} g (fish, eggs, tofu)"
        )

    return (
        reduce_items if reduce_items else ["None — within target limits"],
        add_items if add_items else ["None — meets target fibre and protein"],
        notes,
    )


# ==========================================================
# 2. DATA LOADING & PREPROCESSING
# ==========================================================
def load_and_preprocess_data(data_dir: str):
    df_cal = pd.read_csv(os.path.join(data_dir, "calorie_predictor_data.csv"))
    df_food_pred = pd.read_csv(os.path.join(data_dir, "pred_food.csv"))
    df_meals = pd.read_csv(
        os.path.join(data_dir, "diabetic_diet_meal_plans_with_macros_GI.csv")
    )
    df_food_extra = pd.read_csv(os.path.join(data_dir, "Food_Nutrition_Dataset.csv"))

    # A. Calorie dataset
    df_cal_clean = df_cal.drop_duplicates().dropna().copy()
    df_cal_clean = df_cal_clean[
        (df_cal_clean["age"].between(18, 90))
        & (df_cal_clean["weight_kg"].between(35, 250))
        & (df_cal_clean["height_cm"].between(120, 220))
        & (df_cal_clean["target_daily_calories"].between(1000, 5000))
    ].copy()
    df_cal_clean["gender"] = df_cal_clean["gender"].astype(str).str.strip().str.lower()
    df_cal_clean["activity_level"] = (
        df_cal_clean["activity_level"].astype(str).str.strip().str.lower()
    )
    df_cal_clean["BMI"] = [
        calculate_bmi(w, h)
        for w, h in zip(df_cal_clean["weight_kg"], df_cal_clean["height_cm"])
    ]
    df_cal_clean["BMR"] = [
        calculate_bmr_mifflin_st_jeor(w, h, a, g)
        for w, h, a, g in zip(
            df_cal_clean["weight_kg"],
            df_cal_clean["height_cm"],
            df_cal_clean["age"],
            df_cal_clean["gender"],
        )
    ]

    # B. Food suitability dataset
    df_food_clean = df_food_pred.drop_duplicates().copy()
    with pd.option_context("future.no_silent_downcasting", True):
        df_food_clean["Suitable for Diabetes"] = (
            df_food_clean["Suitable for Diabetes"]
            .astype(str)
            .str.strip()
            .replace({"Yes": "1", "No": "0", "1": "1", "0": "0"})
            .astype(int)
        )
    fiber_median = float(df_food_clean["Fiber Content"].median())
    df_food_clean["Fiber Content"] = df_food_clean["Fiber Content"].fillna(fiber_median)
    df_food_clean["Net_Carbs"] = [
        calculate_net_carbs(c, f)
        for c, f in zip(df_food_clean["Carbohydrates"], df_food_clean["Fiber Content"])
    ]
    df_food_clean["Glycemic_Load"] = [
        calculate_glycemic_load(gi, nc)
        for gi, nc in zip(df_food_clean["Glycemic Index"], df_food_clean["Net_Carbs"])
    ]

    # C. Diabetic meal benchmarks
    df_meals_clean = df_meals.drop_duplicates().dropna().copy()
    df_meals_clean["Net_Carbs"] = [
        calculate_net_carbs(c, f)
        for c, f in zip(df_meals_clean["Carbs"], df_meals_clean["Fiber"])
    ]
    df_meals_clean["Glycemic_Load"] = [
        calculate_glycemic_load(gi, nc)
        for gi, nc in zip(df_meals_clean["Glycemic Index"], df_meals_clean["Net_Carbs"])
    ]
    diabetic_meals = df_meals_clean[
        df_meals_clean["Group"].astype(str).str.startswith("Diabetic")
    ]
    meal_benchmarks = diabetic_meals.groupby("Meal")[
        ["Calories", "Protein", "Carbs", "Fat", "Fiber", "Glycemic Index"]
    ].mean()

    # D. Food catalog lookup
    df_extra_clean = df_food_extra.drop_duplicates().copy()
    df_extra_clean["iron"] = df_extra_clean["iron"].fillna(df_extra_clean["iron"].median())
    df_extra_clean["vitamin_c"] = df_extra_clean["vitamin_c"].fillna(
        df_extra_clean["vitamin_c"].median()
    )
    df_extra_clean["food_key"] = (
        df_extra_clean["food_name"].astype(str).str.lower().str.strip()
    )
    df_food_clean["food_key"] = (
        df_food_clean["Food Name"].astype(str).str.lower().str.strip()
    )

    food_catalog = pd.merge(
        df_food_clean,
        df_extra_clean[["food_key", "category", "iron", "vitamin_c"]],
        on="food_key",
        how="left",
    )
    food_catalog["category"] = food_catalog["category"].fillna("General / Diabetes Food")
    food_catalog["iron"] = food_catalog["iron"].fillna(food_catalog["iron"].median())
    food_catalog["vitamin_c"] = food_catalog["vitamin_c"].fillna(
        food_catalog["vitamin_c"].median()
    )

    # Save training imputers so app.py can safely handle missing Fiber Content
    imputation_meta = {
        "fiber_content_median": fiber_median,
        "calorie_features": CALORIE_FEATURES,
        "food_features": FOOD_FEATURES,
    }

    return df_cal_clean, df_food_clean, meal_benchmarks, food_catalog, imputation_meta


# ==========================================================
# 3. TRAIN MODELS
# ==========================================================
def train_models(df_cal_clean: pd.DataFrame, df_food_clean: pd.DataFrame):
    X_c = df_cal_clean[CALORIE_FEATURES]
    y_c = df_cal_clean[CALORIE_TARGET]
    X_train_c, X_test_c, y_train_c, y_test_c = train_test_split(
        X_c, y_c, test_size=0.2, random_state=42
    )

    cal_preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), ["age", "weight_kg", "height_cm", "BMI", "BMR"]),
            (
                "cat",
                OneHotEncoder(drop="first", handle_unknown="ignore"),
                ["gender", "activity_level"],
            ),
        ]
    )

    ridge = Ridge(alpha=1.0)
    rfr_reg = RandomForestRegressor(
        n_estimators=200, max_depth=6, min_samples_leaf=5, random_state=42
    )
    gbr_reg = GradientBoostingRegressor(
        n_estimators=150, learning_rate=0.03, max_depth=2, subsample=0.8, random_state=42
    )

    reg_candidates = {
        "Ridge": Pipeline([("prep", cal_preprocessor), ("model", ridge)]),
        "Random Forest Regressor": Pipeline([("prep", cal_preprocessor), ("model", rfr_reg)]),
        "Gradient Boosting Regressor": Pipeline([("prep", cal_preprocessor), ("model", gbr_reg)]),
        "Ensemble (Weighted Voting)": Pipeline(
            [
                ("prep", cal_preprocessor),
                (
                    "model",
                    VotingRegressor(
                        estimators=[("ridge", ridge), ("rfr", rfr_reg), ("gbr", gbr_reg)],
                        weights=[0.6, 0.2, 0.2],
                    ),
                ),
            ]
        ),
    }

    print("\n=== Calorie Regression Comparison ===")
    reg_rows = []
    for name, pipe in reg_candidates.items():
        pipe.fit(X_train_c, y_train_c)
        tr_preds = pipe.predict(X_train_c)
        te_preds = pipe.predict(X_test_c)
        cv_mae = -cross_val_score(
            pipe, X_c, y_c, cv=5, scoring="neg_mean_absolute_error"
        )
        reg_rows.append(
            {
                "Model": name,
                "Train MAE": round(mean_absolute_error(y_train_c, tr_preds), 2),
                "Test MAE": round(mean_absolute_error(y_test_c, te_preds), 2),
                "Test RMSE": round(np.sqrt(mean_squared_error(y_test_c, te_preds)), 2),
                "5-Fold CV MAE": f"{cv_mae.mean():.2f} +/- {cv_mae.std():.2f}",
                "Test R2": round(r2_score(y_test_c, te_preds), 4),
            }
        )
    print(pd.DataFrame(reg_rows).to_string(index=False))
    best_cal_model = reg_candidates["Ensemble (Weighted Voting)"]

    X_f = df_food_clean[FOOD_FEATURES]
    y_f = df_food_clean[FOOD_TARGET]
    X_train_f, X_test_f, y_train_f, y_test_f = train_test_split(
        X_f, y_f, test_size=0.2, random_state=42, stratify=y_f
    )

    clf_candidates = {
        "Logistic Regression": Pipeline(
            [
                ("scaler", StandardScaler()),
                (
                    "clf",
                    LogisticRegression(
                        class_weight="balanced", max_iter=1000, random_state=42
                    ),
                ),
            ]
        ),
        "Random Forest Classifier": RandomForestClassifier(
            n_estimators=200,
            max_depth=8,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=42,
        ),
        "Gradient Boosting Classifier": GradientBoostingClassifier(
            n_estimators=150, learning_rate=0.05, max_depth=3, random_state=42
        ),
    }

    print("\n=== Food Suitability Classifier Comparison ===")
    best_food_clf = None
    best_f1 = -1.0
    for name, clf in clf_candidates.items():
        clf.fit(X_train_f, y_train_f)
        preds = clf.predict(X_test_f)
        acc = accuracy_score(y_test_f, preds)
        f1 = f1_score(y_test_f, preds, zero_division=0)
        cv_f1 = cross_val_score(clf, X_f, y_f, cv=5, scoring="f1").mean()
        print(
            f"{name:28s} | Test Acc: {acc:.4f} | Test F1: {f1:.4f} | 5-Fold F1: {cv_f1:.4f}"
        )
        if f1 > best_f1:
            best_f1 = f1
            best_food_clf = clf

    print("\nBest Food Suitability Test Report:")
    print(classification_report(y_test_f, best_food_clf.predict(X_test_f), zero_division=0))
    return best_cal_model, best_food_clf


# ==========================================================
# 4. MERGED INFERENCE PIPELINE FOR FLASK (app.py)
# ==========================================================
def nutriplan_merged_pipeline(
    user_input: dict,
    meal_input: dict,
    meal_type: str,
    cal_model,
    food_model,
    benchmarks_df: pd.DataFrame,
    food_catalog: pd.DataFrame | None = None,
    fiber_median: float = 4.0,
) -> dict:
    age = float(user_input.get("age", 40))
    weight_kg = float(user_input.get("weight_kg", 70.0))
    height_cm = float(user_input.get("height_cm", 165.0))
    gender = str(user_input.get("gender", "female")).strip().lower()
    if gender not in {"male", "female"}:
        gender = "female"

    raw_act = str(user_input.get("activity_level", "lightly active")).strip().lower()
    notes = []
    if raw_act not in VALID_ACTIVITIES:
        notes.append(f"Unrecognized activity_level '{raw_act}'; defaulted to 'lightly active'.")
        activity_level = "lightly active"
    else:
        activity_level = raw_act

    bmi = calculate_bmi(weight_kg, height_cm)
    bmr = calculate_bmr_mifflin_st_jeor(weight_kg, height_cm, age, gender)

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

    pred_calories = float(cal_model.predict(user_df)[0])
    daily_targets = calculate_daily_macro_targets(pred_calories)

    calories = float(meal_input.get("Calories", 400.0))
    carbs = float(meal_input.get("Carbs", meal_input.get("Carbohydrates", 45.0)))
    protein = float(meal_input.get("Protein", 15.0))
    fat = float(meal_input.get("Fat", 10.0))
    raw_fiber = meal_input.get("Fiber", meal_input.get("Fiber Content", None))
    fiber = fiber_median if raw_fiber in (None, "") else float(raw_fiber)
    gi = float(meal_input.get("Glycemic_Index", meal_input.get("Glycemic Index", 55.0)))
    sodium = float(meal_input.get("Sodium", meal_input.get("Sodium Content", 300.0)))
    potassium = float(meal_input.get("Potassium", meal_input.get("Potassium Content", 200.0)))
    magnesium = float(meal_input.get("Magnesium", meal_input.get("Magnesium Content", 30.0)))
    calcium = float(meal_input.get("Calcium", meal_input.get("Calcium Content", 50.0)))

    net_carbs = calculate_net_carbs(carbs, fiber)
    glycemic_load = calculate_glycemic_load(gi, net_carbs)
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

    suitable_flag = int(food_model.predict(food_df)[0])
    suitable_prob = (
        float(food_model.predict_proba(food_df)[0][1])
        if hasattr(food_model, "predict_proba")
        else float(suitable_flag)
    )

    reduce_items, add_items, bench_notes = calculate_meal_adjustments(
        {
            "Carbs": carbs,
            "Protein": protein,
            "Fat": fat,
            "Fiber": fiber,
            "Glycemic_Index": gi,
        },
        meal_type,
        benchmarks_df,
    )
    notes.extend(bench_notes)

    catalog_match = None
    food_name = meal_input.get("food_name", "Custom Meal")
    if food_catalog is not None and "food_key" in food_catalog.columns and food_name:
        key = str(food_name).strip().lower()
        matches = food_catalog[food_catalog["food_key"] == key]
        if not matches.empty:
            row = matches.iloc[0]
            catalog_match = {
                "matched_food": row["Food Name"],
                "category": row["category"],
                "iron_mg": round(float(row["iron"]), 2),
                "vitamin_c_mg": round(float(row["vitamin_c"]), 2),
            }

    return {
        "user_metrics": {"bmi": round(bmi, 2), "bmr_kcal": round(bmr, 1), "activity_level": activity_level},
        "daily_targets": daily_targets,
        "meal_metrics": {
            "food_name": food_name,
            "net_carbs_g": round(net_carbs, 1),
            "glycemic_load": round(glycemic_load, 1),
            "gl_level": gl_band["level"],
            "gl_color": gl_band["color"],
            "gl_slider_pct": gl_band["slider_pct"],
        },
        "ml_suitability": {
            "diabetes_suitable": bool(suitable_flag == 1),
            "suitability_confidence_pct": round(suitable_prob * 100.0, 1),
        },
        "recommendations": {"reduce": reduce_items, "add": add_items},
        "catalog_match": catalog_match,
        "notes": notes,
    }


# ==========================================================
# 5. SAVE ARTIFACTS LOCALLY
# ==========================================================
if __name__ == "__main__":
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    DATA_DIR = os.path.join(BASE_DIR, "datasets")
    SAVE_DIR = os.path.join(BASE_DIR, "models")
    os.makedirs(SAVE_DIR, exist_ok=True)

    df_cal_clean, df_food_clean, meal_benchmarks, food_catalog, meta = load_and_preprocess_data(
        DATA_DIR
    )
    best_cal_model, best_food_clf = train_models(df_cal_clean, df_food_clean)

    joblib.dump(best_cal_model, os.path.join(SAVE_DIR, "nutriplan_calorie_model.pkl"))
    joblib.dump(best_food_clf, os.path.join(SAVE_DIR, "nutriplan_food_suitability_model.pkl"))
    joblib.dump(meta, os.path.join(SAVE_DIR, "imputation_meta.joblib"))
    meal_benchmarks.to_csv(os.path.join(SAVE_DIR, "diabetic_meal_benchmarks.csv"))
    food_catalog.to_csv(os.path.join(SAVE_DIR, "food_catalog.csv"), index=False)