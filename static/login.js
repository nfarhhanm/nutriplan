/**
 * NutriPlan Login & Sign Up Logic (static/js/login.js)
 * Connects templates/login.html to Flask API routes:
 *   - POST /api/login
 *   - POST /api/signup
 *   - POST /api/auth/google
 *   - POST /api/logout
 */

function showFeedback(message, isError = true) {
    const banner = document.getElementById("feedbackBanner");
    const icon = document.getElementById("feedbackIcon");
    const text = document.getElementById("feedbackMessage");
    if (!banner || !icon || !text) return;

    banner.classList.remove("hidden", "error", "success");
    banner.classList.add(isError ? "error" : "success");
    icon.className = isError
        ? "fa-solid fa-circle-exclamation"
        : "fa-solid fa-circle-check";
    text.textContent = message;
}

function hideFeedback() {
    const banner = document.getElementById("feedbackBanner");
    if (banner) banner.classList.add("hidden");
}

function saveUserSession(user) {
    if (!user) return;
    localStorage.setItem("nutriplan_active_user", JSON.stringify(user));
    localStorage.setItem("nutriplan_session_user", JSON.stringify(user));
}

function clearUserSession() {
    localStorage.removeItem("nutriplan_active_user");
    localStorage.removeItem("nutriplan_session_user");
}

function switchAuthView(view) {
    hideFeedback();
    const loginView = document.getElementById("loginView");
    const signupView = document.getElementById("signupView");
    if (!loginView || !signupView) return;

    if (view === "signup") {
        loginView.classList.add("hidden");
        signupView.classList.remove("hidden");
    } else {
        signupView.classList.add("hidden");
        loginView.classList.remove("hidden");
    }
}

/**
 * Standard Email Log In -> POST /api/login
 */
async function handleLogin(event) {
    event.preventDefault();
    hideFeedback();

    const email = document.getElementById("loginEmail")?.value.trim().toLowerCase() || "";
    const password = document.getElementById("loginPassword")?.value || "";

    if (!email || !password) {
        showFeedback("Please enter both your email address and password.", true);
        return;
    }

    try {
        const res = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            showFeedback(data.error || "Invalid email or password.", true);
            return;
        }

        clearUserSession();
        saveUserSession(data.user);
        window.location.href = "/dashboard";

    } catch (err) {
        showFeedback("Cannot reach Flask server. Please make sure app.py is running.", true);
    }
}

/**
 * Standard Email Sign Up -> POST /api/signup
 */
async function handleSignup(event) {
    event.preventDefault();
    hideFeedback();

    const name = document.getElementById("signupName")?.value.trim() || "";
    const email = document.getElementById("signupEmail")?.value.trim().toLowerCase() || "";
    const password = document.getElementById("signupPassword")?.value || "";
    const confirmPassword = document.getElementById("signupConfirmPassword")?.value || "";
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!name || !email || !password || !confirmPassword) {
        showFeedback("Please fill in all required fields.", true);
        return;
    }
    if (!emailPattern.test(email)) {
        showFeedback("Please enter a valid email address (e.g. name@example.com).", true);
        return;
    }
    const strongPasswordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongPasswordRegex.test(password)) {
        showFeedback(
            "Password must be at least 8 characters and include 1 uppercase letter, 1 number, and 1 symbol.",
            true
        );
        return;
    }
    if (password !== confirmPassword) {
        showFeedback("Passwords do not match.", true);
        return;
    }

    try {
        const res = await fetch("/api/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, password, provider: "email" }),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            showFeedback(data.error || "Could not create account.", true);
            return;
        }

        clearUserSession();
        if (data.requires_verification) {
            showFeedback(
                data.message || "We sent a verification link to your email. Please verify before logging in.",
                false
            );
            return;
        }
        saveUserSession(data.user);
        window.location.href = "/survey";
    } catch (err) {
        showFeedback("Cannot reach Flask server. Please make sure app.py is running.", true);
    }
}

function handleGoogleCredentialResponse(response, mode = "login") {
    hideFeedback();
    if (!response || !response.credential) {
        showFeedback("Google sign-in failed. No credential received.", true);
        return;
    }

    fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
    })
        .then((r) => r.json().then((data) => ({ ok: r.ok, data })))
        .then(({ ok, data }) => {
            if (ok && data.success) {
                if (mode === "signup" && !data.is_new_user) {
                    showFeedback("This email is already registered. Please log in instead.", true);
                    return;
                }

                saveUserSession(data.user);
                window.location.href = data.is_new_user ? "/survey" : "/dashboard";
            } else {
                showFeedback(data.error || "Google sign-in failed.", true);
            }
        })
        .catch(() => showFeedback("Cannot reach Flask server. Please make sure app.py is running.", true));
}

async function handleQuickGoogleSignIn(mode) {
    hideFeedback();
    const emailInputId = mode === "signup" ? "signupEmail" : "loginEmail";
    const nameInputId = mode === "signup" ? "signupName" : null;

    const emailInput = document.getElementById(emailInputId);
    const email = emailInput?.value.trim().toLowerCase() || "";
    const rawName = nameInputId ? document.getElementById(nameInputId)?.value.trim() : "";

    if (!email) {
        showFeedback("Please enter your Gmail address in the Email box first, then click Continue with Google.", true);
        if (emailInput) emailInput.focus();
        return;
    }

    const derivedName =
        rawName ||
        email
            .split("@")[0]
            .replace(/[._]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

    try {
        async function handleQuickGoogleSignIn() {
            showFeedback("Please use the Google Sign-In button so Google can verify your account.", true);
        }
        console.log("Quick Google Sign-In Response:", data);

        if (!res.ok || !data.success) {
            showFeedback(data.error || "Google sign-in failed.", true);
            return;
        }

        saveUserSession(data.user);
        // window.location.href = "/dashboard"; // Uncomment to redirect automatically
        showFeedback("Signed in! Check the browser console (F12) for the response.", false);
    } catch (err) {
        showFeedback("Cannot reach Flask server. Please make sure app.py is running.", true);
    }
}

/**
 * Log Out -> POST /api/logout
 */
async function handleLogout() {
    try {
        await fetch("/api/logout", { method: "POST" });
    } catch (e) {
        // Ignore network errors during logout
    }
    clearUserSession();
    window.location.href = "/login";
}

// Expose functions globally for inline HTML handlers
window.switchAuthView = switchAuthView;
window.handleSignup = handleSignup;
window.handleLogin = handleLogin;
window.handleGoogleCredentialResponse = handleGoogleCredentialResponse;
window.handleQuickGoogleSignIn = handleQuickGoogleSignIn;
window.handleLogout = handleLogout;

const GOOGLE_CLIENT_ID = "663354609898-vrkji9cn1ev6bn2urppdvriar3evqj1d.apps.googleusercontent.com";

function openGooglePopup(mode = "login") {
    hideFeedback();

    if (!window.google?.accounts?.oauth2) {
        showFeedback("Google sign-in script is still loading. Please try again.", true);
        return;
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: "openid email profile",
        callback: async (tokenResponse) => {
            if (tokenResponse.error || !tokenResponse.access_token) {
                showFeedback("Google sign-in was cancelled or failed.", true);
                return;
            }

            try {
                const res = await fetch("/api/auth/google", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        access_token: tokenResponse.access_token,
                        mode,
                    }),
                });
                const data = await res.json();

                if (!res.ok || !data.success) {
                    showFeedback(data.error || "Google authentication failed.", true);
                    return;
                }

                if (mode === "signup" && !data.is_new_user) {
                    showFeedback("This email is already registered. Please log in instead.", true);
                    return;
                }

                saveUserSession(data.user);
                window.location.href = data.is_new_user ? "/survey" : "/dashboard";

            } catch {
                showFeedback("Cannot reach Flask server. Please make sure app.py is running.", true);
            }
        },
    });

    tokenClient.requestAccessToken();
}

window.openGooglePopup = openGooglePopup;

document.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") {
        switchAuthView("signup");
    }
});