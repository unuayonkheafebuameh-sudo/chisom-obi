/* =========================================================
   form.js: conditional enquiry form + real submission
   Needs: supabase-js, supabase-config.js (loaded in book.html)
   ========================================================= */
const form = document.getElementById("enquiryForm");
const panels = form.querySelectorAll(".service-fields");
const radios = form.querySelectorAll('input[name="service"]');
const confirmation = document.getElementById("confirmation");
const submitBtn = form.querySelector('button[type="submit"]');
const formError = document.getElementById("formError");

const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/submit-enquiry`;
const db = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

/* ---------- 1. Show only the questions for the chosen service ---------- */
function showService(value) {
  panels.forEach((panel) => {
    const isMatch = panel.dataset.service === value;
    panel.hidden = !isMatch;
    panel.disabled = !isMatch; // a disabled section is skipped by validation and sending
  });
}
radios.forEach((radio) => {
  radio.addEventListener("change", () => showService(radio.value));
});

/* ---------- 2. Pre-select from the link, e.g. book.html?service=ugc ---------- */
const params = new URLSearchParams(location.search);
const wantedService = params.get("service");
const wantedType = params.get("type");

if (wantedService) {
  const match = form.querySelector(`input[name="service"][value="${wantedService}"]`);
  if (match) {
    match.checked = true;
    showService(wantedService);
  }
}
if (wantedService === "screenwriting" && wantedType) {
  const typeSelect = document.getElementById("project_type");
  if ([...typeSelect.options].some((o) => o.value === wantedType)) {
    typeSelect.value = wantedType;
  }
}

/* ---------- 3. Check the chosen file in the browser ---------- */
const fileInput = document.getElementById("attachment");
const fileError = document.getElementById("attachmentError");
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED = [".pdf", ".doc", ".docx"];

fileInput.addEventListener("change", () => {
  fileError.hidden = true;
  fileInput.setCustomValidity("");
  const file = fileInput.files[0];
  if (!file) return;

  const name = file.name.toLowerCase();
  const okType = ALLOWED.some((ext) => name.endsWith(ext));
  if (!okType || file.size > MAX_BYTES) {
    const message = !okType
      ? "Please choose a PDF or Word file (.pdf, .doc, .docx)."
      : "That file is larger than 10 MB. Please choose a smaller one.";
    fileError.textContent = message;
    fileError.hidden = false;
    fileInput.setCustomValidity(message);
    fileInput.value = "";
  }
});

/* ---------- 4. Turnstile spam check ---------- */
let turnstileWidgetId = null;
let turnstileToken = "";

// Called by Cloudflare's script once it has loaded
function onTurnstileReady() {
  turnstileWidgetId = turnstile.render("#turnstileBox", {
    sitekey: TURNSTILE_SITE_KEY,
    callback: (token) => { turnstileToken = token; },
    "expired-callback": () => { turnstileToken = ""; },
    "error-callback": () => { turnstileToken = ""; },
  });
}

function resetSpamCheck() {
  turnstileToken = "";
  if (turnstileWidgetId !== null) turnstile.reset(turnstileWidgetId); // tokens work only once
}

/* ---------- 5. Sending ---------- */
function showFormError(text) {
  formError.textContent = text;
  formError.hidden = false;
  formError.scrollIntoView({ behavior: "smooth", block: "center" });
}

function setBusy(busy) {
  submitBtn.disabled = busy;
  submitBtn.textContent = busy ? "Sending…" : "Send enquiry";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.hidden = true;

  if (!turnstileToken) {
    showFormError("Please complete the spam check above, then press Send again.");
    return;
  }

  // Collect the answers. Disabled (hidden) sections are skipped automatically.
  const payload = {};
  new FormData(form).forEach((value, key) => {
    if (key !== "attachment" && typeof value === "string") payload[key] = value;
  });
  payload.turnstile_token = turnstileToken;

  // Only send file details when the Screenwriting form is the one in use
  const file = payload.service === "screenwriting" ? fileInput.files[0] : null;
  if (file) payload.file = { name: file.name, size: file.size };

  setBusy(true);
  let result;
  try {
    const res = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify(payload),
    });
    result = { ok: res.ok, data: await res.json() };
  } catch (err) {
    setBusy(false);
    resetSpamCheck();
    showFormError("We couldn't reach the server. Please check your connection and try again.");
    return;
  }

  if (!result.ok || !result.data.ok) {
    setBusy(false);
    resetSpamCheck();
    showFormError(result.data.error || "Something went wrong. Please try again.");
    return;
  }

  // The enquiry is saved. Now upload the file, if there is one.
  let fileProblem = false;
  if (file && result.data.upload) {
    const { error } = await db.storage
      .from("enquiry-files")
      .uploadToSignedUrl(result.data.upload.path, result.data.upload.token, file);
    if (error) fileProblem = true;
  }

  form.hidden = true;
  if (fileProblem) {
    const note = document.createElement("p");
    note.textContent =
      "Your enquiry was received, but your file could not be uploaded. " +
      "Please send it to me on WhatsApp or by email and mention your name.";
    confirmation.insertBefore(note, confirmation.querySelector("a"));
  }
  confirmation.hidden = false;
  confirmation.focus();
  confirmation.scrollIntoView({ behavior: "smooth", block: "center" });
});
