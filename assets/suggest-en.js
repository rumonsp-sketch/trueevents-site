(function () {
  const form = document.getElementById("suggest-en");
  if (!form) return;
  const started = document.getElementById("started_at");
  if (started) started.value = String(Date.now());
  const endpoint = form.getAttribute("action");
  if (form.dataset.enabled === "true" && endpoint) {
    fetch(endpoint, { method: "GET" })
      .then((response) => response.json())
      .then((payload) => {
        let field = form.querySelector("[name=form_token]");
        if (!field) {
          field = document.createElement("input");
          field.type = "hidden";
          field.name = "form_token";
          form.appendChild(field);
        }
        field.value = payload.form_token || "";
      })
      .catch(() => {});
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.dataset.enabled !== "true") return;
    const status = form.querySelector("[data-suggest-status]");
    const minFill = Number(form.dataset.minFillMs || 3000);
    const startedAt = Number((started && started.value) || 0);
    if (!startedAt || Date.now() - startedAt < minFill) {
      if (status) {
        status.hidden = false;
        status.textContent = "Please wait a moment and try again.";
      }
      return;
    }
    const data = Object.fromEntries(new FormData(form).entries());
    if (data.website) return;
    const endpoint = form.getAttribute("action");
    if (!endpoint) return;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      if (status) {
        status.hidden = false;
        status.textContent = response.ok ? "Thank you. The editors will review the official page." : "The form could not be sent. Use the email fallback.";
      }
    } catch (_err) {
      if (status) {
        status.hidden = false;
        status.textContent = "The form could not be sent. Use the email fallback.";
      }
    }
  });
})();
