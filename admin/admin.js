/* =========================================================
   admin.js: login + enquiries dashboard
   ========================================================= */
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginError = document.getElementById("loginError");
const signedInAs = document.getElementById("signedInAs");
const signOutBtn = document.getElementById("signOutBtn");
const statusFilter = document.getElementById("statusFilter");
const enquiryList = document.getElementById("enquiryList");
const summary = document.getElementById("summary");
const adminMessage = document.getElementById("adminMessage");

const SERVICE_LABELS = {
  screenwriting: "Screenwriting",
  ugc: "UGC & Content",
  speaking: "Speaking",
};
const STATUS_LABELS = {
  new: "New",
  in_review: "In review",
  replied: "Replied",
  closed: "Closed",
};

let allEnquiries = [];

/* ---------- Helpers ---------- */

// Builds an element and sets its text safely. We never put visitor-supplied
// text into innerHTML, because that could run malicious code.
function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(text, isError) {
  adminMessage.textContent = text;
  adminMessage.classList.toggle("is-error", Boolean(isError));
  adminMessage.hidden = false;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString();
}

function prettyLabel(key) {
  const spaced = key.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/* ---------- Showing and hiding views ---------- */

function showLogin(errorText) {
  dashboardView.hidden = true;
  loginView.hidden = false;
  loginError.hidden = !errorText;
  loginError.textContent = errorText || "";
}

async function openDashboard(user) {
  // Being logged in is not enough: the account must be on the admin list.
  const { data: isAdmin, error } = await db.rpc("is_admin");
  if (error || isAdmin !== true) {
    await db.auth.signOut();
    showLogin("This account is not set up as an administrator.");
    return;
  }
  signedInAs.textContent = user.email;
  loginView.hidden = true;
  dashboardView.hidden = false;
  adminMessage.hidden = true;
  await loadEnquiries();
}

/* ---------- Login and logout ---------- */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  loginButton.disabled = true;

  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  const { data, error } = await db.auth.signInWithPassword({ email, password });
  loginButton.disabled = false;

  if (error) {
    // A deliberately vague message: it doesn't reveal whether the email exists.
    loginError.textContent = "Login failed. Check your email and password.";
    loginError.hidden = false;
    return;
  }
  loginForm.reset();
  await openDashboard(data.user);
});

signOutBtn.addEventListener("click", async () => {
  await db.auth.signOut();
  allEnquiries = [];
  enquiryList.replaceChildren();
  showLogin();
});

/* ---------- Loading and showing enquiries ---------- */

async function loadEnquiries() {
  const { data, error } = await db
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    showMessage("Could not load enquiries: " + error.message, true);
    return;
  }
  allEnquiries = data;
  render();
}

function updateSummary(visibleCount) {
  const newCount = allEnquiries.filter((e) => e.status === "new").length;
  summary.textContent =
    `${visibleCount} shown · ${allEnquiries.length} total · ${newCount} new`;
}

function render() {
  const filter = statusFilter.value;
  const visible = allEnquiries.filter(
    (e) => filter === "all" || e.status === filter
  );

  enquiryList.replaceChildren();
  updateSummary(visible.length);

  if (visible.length === 0) {
    enquiryList.append(make("p", "No enquiries to show.", "admin-empty"));
    return;
  }
  visible.forEach((enq) => enquiryList.append(buildCard(enq)));
}

statusFilter.addEventListener("change", render);

function buildCard(enq) {
  const card = make("article", undefined, "enquiry-card");

  // Top row: name, service, date, and the status dropdown
  const head = make("div", undefined, "enquiry-head");
  const who = make("div");
  who.append(
    make("h3", enq.full_name),
    make(
      "p",
      `${SERVICE_LABELS[enq.service] || enq.service} · ${formatDate(enq.created_at)}`,
      "enquiry-meta"
    )
  );

  const select = make("select");
  select.setAttribute("aria-label", "Status for " + enq.full_name);
  Object.entries(STATUS_LABELS).forEach(([value, label]) => {
    const option = make("option", label);
    option.value = value;
    select.append(option);
  });
  select.value = enq.status;
  select.addEventListener("change", () => changeStatus(enq, select));

  head.append(who, select);

  // Contact line
  const contact = make("p", undefined, "enquiry-contact");
  const mail = make("a", enq.email);
  mail.href = "mailto:" + enq.email;
  contact.append(
    mail,
    document.createTextNode(` · ${enq.phone} · ${enq.country}`)
  );
  if (enq.organisation) {
    contact.append(document.createTextNode(` · ${enq.organisation}`));
  }

  // Expandable full details
  const more = make("details");
  more.append(make("summary", "View full details"));
  const list = make("dl", undefined, "enquiry-details");
  Object.entries(enq.details || {}).forEach(([key, value]) => {
    if (value === "" || value === null) return;
    list.append(make("dt", prettyLabel(key)), make("dd", String(value)));
  });
  more.append(list);

  card.append(head, contact, more);

  // Private file download
  if (enq.attachment_path) {
    const button = make("button", "Open attached file", "btn btn--outline enquiry-file");
    button.type = "button";
    button.addEventListener("click", () => openFile(enq.attachment_path, button));
    card.append(button);
  }

  return card;
}

/* ---------- Actions ---------- */

async function changeStatus(enq, select) {
  const newStatus = select.value;
  const { error } = await db
    .from("enquiries")
    .update({ status: newStatus })
    .eq("id", enq.id);

  if (error) {
    select.value = enq.status; // put it back
    showMessage("Could not update status: " + error.message, true);
    return;
  }
  enq.status = newStatus;
  showMessage("Status updated.", false);
  const filter = statusFilter.value;
  updateSummary(
    allEnquiries.filter((e) => filter === "all" || e.status === filter).length
  );
}

async function openFile(path, button) {
  button.disabled = true;
  // A signed link works for 60 seconds, then expires.
  const { data, error } = await db.storage
    .from("enquiry-files")
    .createSignedUrl(path, 60);
  button.disabled = false;

  if (error) {
    showMessage("Could not open the file: " + error.message, true);
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener");
}

/* ---------- Start ---------- */

(async function start() {
  const { data } = await db.auth.getSession();
  if (data.session) {
    await openDashboard(data.session.user);
  } else {
    showLogin();
  }
})();
