document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const errorAlert = document.getElementById("error-message");
  const successAlert = document.getElementById("success-message");

  // Redirect if already logged in
  if (api.getToken()) {
    window.location.href = "/index.html";
    return;
  }

  function showAlert(alertEl, message) {
    alertEl.textContent = message;
    alertEl.classList.remove("hidden");
  }

  function hideAlerts() {
    if (errorAlert) errorAlert.classList.add("hidden");
    if (successAlert) successAlert.classList.add("hidden");
  }

  // Handle Login Submission
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlerts();

      const usernameOrEmail = document.getElementById("usernameOrEmail").value;
      const password = document.getElementById("password").value;

      try {
        const data = await api.request("/api/auth/login", {
          method: "POST",
          body: { usernameOrEmail, password },
        });

        showAlert(successAlert, "Login successful! Redirecting...");
        api.setToken(data.token);
        api.setUser(data.user);

        setTimeout(() => {
          window.location.href = "/index.html";
        }, 1000);
      } catch (err) {
        showAlert(errorAlert, err.message || "Invalid credentials");
      }
    });
  }

  // Handle Registration Submission
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlerts();

      const username = document.getElementById("username").value;
      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;

      try {
        const data = await api.request("/api/auth/register", {
          method: "POST",
          body: { username, email, password },
        });

        showAlert(successAlert, "Registration successful! Redirecting to feed...");
        api.setToken(data.token);
        api.setUser(data.user);

        setTimeout(() => {
          window.location.href = "/index.html";
        }, 1200);
      } catch (err) {
        showAlert(errorAlert, err.message || "Failed to register account");
      }
    });
  }
});
