(() => {
const API_BASE = "https://shreyash-portfolio-105q.onrender.com";

  const form = document.getElementById("portfolioContactForm");

  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const status = document.getElementById("contactStatus");
    const button = form.querySelector("button[type='submit']");

    const payload = {
      name: document.getElementById("visitorName").value.trim(),
      email: document.getElementById("visitorEmail").value.trim(),
      subject: document.getElementById("visitorSubject").value.trim(),
      message: document.getElementById("visitorMessage").value.trim()
    };

    button.disabled = true;
    status.textContent = "Sending message...";

    try {
      const response = await fetch(`${API_BASE}/api/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Message could not be sent.");
      }

      status.textContent = "Message sent successfully!";
      form.reset();

    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
