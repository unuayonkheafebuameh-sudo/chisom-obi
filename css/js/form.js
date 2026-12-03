/* =========================================================
   form.js: conditional enquiry form
   ========================================================= */
const form = document.getElementById("enquiryForm");
const panels = form.querySelectorAll(".service-fields");
const radios = form.querySelectorAll('input[name="service"]');
const confirmation = document.getElementById("confirmation");

// 1. Show only the questions for the chosen service.
//    A "disabled" fieldset is skipped by validation, so hidden
//    required questions never block the form.
function showService(value) {
  panels.forEach((panel) => {
    const isMatch = panel.dataset.service === value;
    panel.hidden = !isMatch;
    panel.disabled = !isMatch;
  });
}

radios.forEach((radio) => {
  radio.addEventListener("change", () => showService(radio.value));
});

// 2. Pre-select from the link, e.g. book.html?service=ugc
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

// 3. Check the uploaded file (type and size) in the browser.
//    Stage 4 repeats this check on the server, because
//    browser checks alone can be bypassed.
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

// 4. On submit (only runs if the browser's validation passed)
form.addEventListener("submit", (event) => {
  event.preventDefault();

  // For testing now: see what would be sent (press F12, then Console)
  console.log("Enquiry data:", Object.fromEntries(new FormData(form)));

  form.hidden = true;
  confirmation.hidden = false;
  confirmation.focus();
  confirmation.scrollIntoView({ behavior: "smooth", block: "center" });
});
