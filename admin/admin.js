/* =========================================================
   admin.js: login, enquiries, and the website content manager
   Needs ../js/supabase-config.js and ../js/media-utils.js
   ========================================================= */
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const MEDIA_BUCKET = "site-media";
const ALLOWED_IMAGES = ["image/jpeg", "image/png", "image/webp"];
const MAX_RAW_BYTES = 15 * 1024 * 1024; // refuse huge originals before resizing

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
const tabButtons = document.querySelectorAll(".admin-tabs button");
const panels = document.querySelectorAll(".admin-panel");

const SERVICE_LABELS = { screenwriting: "Screenwriting", ugc: "UGC & Content", speaking: "Speaking" };
const STATUS_LABELS = { new: "New", in_review: "In review", replied: "Replied", closed: "Closed" };
const CATEGORY_LABELS = { screenwriting: "Screenwriting", ugc: "UGC & content", speaking: "Speaking & impact" };

/* ---------- Helpers ---------- */
function showMessage(text, isError) {
  adminMessage.textContent = text;
  adminMessage.classList.toggle("is-error", Boolean(isError));
  adminMessage.hidden = false;
  adminMessage.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function formatDate(iso) { return new Date(iso).toLocaleString(); }
function prettyLabel(key) {
  const spaced = key.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
function publicUrl(path) {
  return db.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ---------- Views, tabs, login ---------- */
function showLogin(errorText) {
  dashboardView.hidden = true;
  loginView.hidden = false;
  loginError.hidden = !errorText;
  loginError.textContent = errorText || "";
}

function openTab(name) {
  tabButtons.forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", String(on));
  });
  panels.forEach((p) => { p.hidden = p.id !== "tab-" + name; });
  adminMessage.hidden = true;

  if (name === "overview") loadOverview();
  if (name === "enquiries") loadEnquiries();
  if (CONTENT[name]) loadContent(name);
}
tabButtons.forEach((b) => b.addEventListener("click", () => openTab(b.dataset.tab)));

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
  openTab("overview");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.hidden = true;
  loginButton.disabled = true;
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  loginButton.disabled = false;
  if (error) {
    loginError.textContent = "Login failed. Check your email and password.";
    loginError.hidden = false;
    return;
  }
  loginForm.reset();
  await openDashboard(data.user);
});

signOutBtn.addEventListener("click", async () => {
  await db.auth.signOut();
  enquiryList.replaceChildren();
  showLogin();
});

/* ---------- Overview ---------- */
async function countRows(table, filter) {
  let query = db.from(table).select("id", { count: "exact", head: true });
  if (filter) query = query.eq(filter[0], filter[1]);
  const { count: total, error } = await query;
  return error ? "?" : total;
}

async function loadOverview() {
  const box = document.getElementById("overviewStats");
  const stats = [
    ["New enquiries", await countRows("enquiries", ["status", "new"])],
    ["All enquiries", await countRows("enquiries")],
    ["Published portfolio items", await countRows("portfolio_items", ["is_published", true])],
    ["Published testimonials", await countRows("testimonials", ["is_published", true])],
    ["Published client logos", await countRows("client_logos", ["is_published", true])],
  ];
  box.replaceChildren(
    ...stats.map(([label, n]) => {
      const card = make("div", undefined, "stat");
      card.append(make("strong", String(n)), make("span", label));
      return card;
    })
  );
}

/* ---------- Enquiries ---------- */
let allEnquiries = [];

async function loadEnquiries() {
  const { data, error } = await db
    .from("enquiries").select("*").order("created_at", { ascending: false });
  if (error) { showMessage("Could not load enquiries: " + error.message, true); return; }
  allEnquiries = data;
  renderEnquiries();
}

function updateSummary(visibleCount) {
  const newCount = allEnquiries.filter((e) => e.status === "new").length;
  summary.textContent = `${visibleCount} shown · ${allEnquiries.length} total · ${newCount} new`;
}

function renderEnquiries() {
  const filter = statusFilter.value;
  const visible = allEnquiries.filter((e) => filter === "all" || e.status === filter);
  enquiryList.replaceChildren();
  updateSummary(visible.length);
  if (visible.length === 0) {
    enquiryList.append(make("p", "No enquiries to show.", "admin-empty"));
    return;
  }
  visible.forEach((enq) => enquiryList.append(buildEnquiryCard(enq)));
}
statusFilter.addEventListener("change", renderEnquiries);

function buildEnquiryCard(enq) {
  const card = make("article", undefined, "enquiry-card");

  const head = make("div", undefined, "enquiry-head");
  const who = make("div");
  who.append(
    make("h3", enq.full_name),
    make("p", `${SERVICE_LABELS[enq.service] || enq.service} · ${formatDate(enq.created_at)}`, "enquiry-meta")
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

  const contact = make("p", undefined, "enquiry-contact");
  const mail = make("a", enq.email);
  mail.href = "mailto:" + enq.email;
  contact.append(mail, document.createTextNode(` · ${enq.phone} · ${enq.country}`));
  if (enq.organisation) contact.append(document.createTextNode(` · ${enq.organisation}`));

  const more = make("details");
  more.append(make("summary", "View full details"));
  const list = make("dl", undefined, "enquiry-details");
  Object.entries(enq.details || {}).forEach(([key, value]) => {
    if (value === "" || value === null) return;
    list.append(make("dt", prettyLabel(key)), make("dd", String(value)));
  });
  more.append(list);

  card.append(head, contact, more);

  if (enq.attachment_path) {
    const button = make("button", "Open attached file", "btn btn--outline enquiry-file");
    button.type = "button";
    button.addEventListener("click", () => openEnquiryFile(enq.attachment_path, button));
    card.append(button);
  }
  return card;
}

async function changeStatus(enq, select) {
  const newStatus = select.value;
  const { error } = await db.from("enquiries").update({ status: newStatus }).eq("id", enq.id);
  if (error) {
    select.value = enq.status;
    showMessage("Could not update status: " + error.message, true);
    return;
  }
  enq.status = newStatus;
  showMessage("Status updated.", false);
  const filter = statusFilter.value;
  updateSummary(allEnquiries.filter((e) => filter === "all" || e.status === filter).length);
}

async function openEnquiryFile(path, button) {
  button.disabled = true;
  const { data, error } = await db.storage.from("enquiry-files").createSignedUrl(path, 60);
  button.disabled = false;
  if (error) { showMessage("Could not open the file: " + error.message, true); return; }
  window.open(data.signedUrl, "_blank", "noopener");
}

/* =========================================================
   WEBSITE CONTENT MANAGER (portfolio, testimonials, logos)
   One generic manager, driven by the settings below.
   ========================================================= */
const COMMON_FIELDS = [
  { name: "sort_order", label: "Display order (smaller numbers show first)", type: "number", default: 0 },
  { name: "is_published", label: "Show on the website", type: "checkbox" },
  { name: "permission_confirmed", label: "I have permission to publish this (including from any people or brands shown)", type: "checkbox" },
];

const CONTENT = {
  portfolio_items: {
    heading: "Portfolio items",
    help: "Screenwriting samples, UGC videos and speaking photos shown on the Portfolio page.",
    noun: "portfolio item",
    imageField: "image_path",
    image: { label: "Photo or thumbnail", folder: "portfolio", maxSize: 1600, required: false },
    fields: [
      { name: "category", label: "Category", type: "select", required: true,
        options: [["screenwriting", "Screenwriting"], ["ugc", "UGC & content"], ["speaking", "Speaking & impact"]] },
      { name: "title", label: "Project title", type: "text", required: true, max: 200 },
      { name: "item_type", label: "Project type", type: "text", max: 100, placeholder: "e.g. Short film logline" },
      { name: "description", label: "Short description", type: "textarea", max: 1500 },
      { name: "role", label: "Chisom's role", type: "text", max: 200, placeholder: "e.g. Writer" },
      { name: "video_url", label: "YouTube or Vimeo link (optional)", type: "url", max: 300, placeholder: "https://" },
      { name: "is_spec_work", label: "Self-initiated spec work (shows a “Portfolio sample (spec work)” label)", type: "checkbox" },
    ],
    title: (r) => r.title,
    subtitle: (r) => `${CATEGORY_LABELS[r.category] || r.category} · order ${r.sort_order}`,
  },
  testimonials: {
    heading: "Testimonials",
    help: "Real client reviews only. Add the client's permission before publishing.",
    noun: "testimonial",
    imageField: "photo_path",
    image: { label: "Client photo", folder: "testimonials", maxSize: 600, required: false },
    fields: [
      { name: "quote", label: "Testimonial (the client's own words)", type: "textarea", required: true, max: 1500 },
      { name: "client_name", label: "Client name", type: "text", required: true, max: 200 },
      { name: "client_title", label: "Job title or organisation (where approved)", type: "text", max: 200 },
      { name: "service_label", label: "Service reviewed", type: "text", max: 100, placeholder: "e.g. Screenplay writing" },
    ],
    title: (r) => r.client_name,
    subtitle: (r) => (r.quote.length > 90 ? r.quote.slice(0, 90) + "…" : r.quote),
  },
  client_logos: {
    heading: "Client logos",
    help: "Approved client logos. A PNG with a transparent background looks best.",
    noun: "client logo",
    imageField: "logo_path",
    image: { label: "Logo image", folder: "logos", maxSize: 600, required: true },
    fields: [
      { name: "client_name", label: "Client name", type: "text", required: true, max: 200 },
      { name: "website_url", label: "Client website (optional)", type: "url", max: 300, placeholder: "https://" },
    ],
    title: (r) => r.client_name,
    subtitle: (r) => r.website_url || "No website link",
  },
};

const contentRows = {};

/* ----- Panel skeleton (built once per tab) ----- */
function setupPanel(table) {
  const panel = document.getElementById("tab-" + table);
  if (panel.dataset.ready) return;
  panel.dataset.ready = "1";
  const cfg = CONTENT[table];

  const top = make("div", undefined, "admin-top");
  const intro = make("div");
  intro.append(make("h2", cfg.heading), make("p", cfg.help, "admin-meta"));
  const addBtn = make("button", "+ Add new", "btn btn--primary");
  addBtn.type = "button";
  addBtn.addEventListener("click", () => openForm(table, null));
  top.append(intro, addBtn);

  panel.append(top, make("div", undefined, "content-form-area"), make("div", undefined, "content-list"));
}

async function loadContent(table) {
  setupPanel(table);
  const { data, error } = await db
    .from(table).select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) { showMessage("Could not load: " + error.message, true); return; }
  contentRows[table] = data;
  renderList(table);
}

/* ----- The list of existing items ----- */
function renderList(table) {
  const list = document.querySelector(`#tab-${table} .content-list`);
  list.replaceChildren();
  const rows = contentRows[table] || [];
  if (rows.length === 0) {
    list.append(make("p", "Nothing here yet. Click “+ Add new” to create the first one.", "admin-empty"));
    return;
  }
  rows.forEach((row) => list.append(buildContentCard(table, row)));
}

function smallButton(text) {
  const b = make("button", text, "btn btn--outline btn--small");
  b.type = "button";
  return b;
}

function buildContentCard(table, row) {
  const cfg = CONTENT[table];
  const card = make("article", undefined, "content-card");

  const path = row[cfg.imageField];
  if (path) {
    const img = make("img", undefined, "content-thumb");
    img.src = publicUrl(path);
    img.alt = "";
    img.loading = "lazy";
    card.append(img);
  } else {
    card.append(make("div", "No image", "content-thumb content-thumb--empty"));
  }

  const body = make("div", undefined, "content-body");
  body.append(
    make("span", row.is_published ? "Published" : "Draft", "status-badge" + (row.is_published ? " is-live" : "")),
    make("h3", cfg.title(row)),
    make("p", cfg.subtitle(row), "enquiry-meta")
  );

  const actions = make("div", undefined, "content-actions");
  const editBtn = smallButton("Edit");
  editBtn.addEventListener("click", () => openForm(table, row));
  const toggleBtn = smallButton(row.is_published ? "Unpublish" : "Publish");
  toggleBtn.addEventListener("click", () => togglePublished(table, row));
  const deleteBtn = smallButton("Delete");
  deleteBtn.addEventListener("click", () => deleteItem(table, row));
  actions.append(editBtn, toggleBtn, deleteBtn);

  body.append(actions);
  card.append(body);
  return card;
}

async function togglePublished(table, row) {
  const next = !row.is_published;
  if (next && !row.permission_confirmed) {
    showMessage("Click Edit and tick the permission box before publishing.", true);
    return;
  }
  const { error } = await db.from(table).update({ is_published: next }).eq("id", row.id);
  if (error) { showMessage("Could not update: " + error.message, true); return; }
  showMessage(next ? "Now showing on the website." : "Hidden from the website.", false);
  await loadContent(table);
}

async function deleteItem(table, row) {
  const cfg = CONTENT[table];
  if (!confirm(`Delete “${cfg.title(row)}” permanently? This cannot be undone.`)) return;
  const { error } = await db.from(table).delete().eq("id", row.id);
  if (error) { showMessage("Could not delete: " + error.message, true); return; }
  if (row[cfg.imageField]) {
    await db.storage.from(MEDIA_BUCKET).remove([row[cfg.imageField]]);
  }
  showMessage("Deleted.", false);
  await loadContent(table);
}

/* ----- The add / edit form ----- */
function openForm(table, row) {
  const area = document.querySelector(`#tab-${table} .content-form-area`);
  area.replaceChildren(buildForm(table, row, area));
  area.scrollIntoView({ behavior: "smooth", block: "start" });
}

function buildField(f, row) {
  const wide = f.type === "textarea" || f.type === "checkbox";
  const wrap = make("div", undefined, "field" + (wide ? " field--full" : ""));
  const id = "f_" + f.name;

  let input;
  if (f.type === "select") {
    input = make("select");
    f.options.forEach(([value, label]) => {
      const option = make("option", label);
      option.value = value;
      input.append(option);
    });
  } else if (f.type === "textarea") {
    input = make("textarea");
    input.rows = 4;
  } else {
    input = make("input");
    input.type = f.type;
  }
  input.id = id;
  input.name = f.name;
  if (f.required) input.required = true;
  if (f.max) input.maxLength = f.max;
  if (f.placeholder) input.placeholder = f.placeholder;

  const value = row ? row[f.name] : f.default;
  if (f.type === "checkbox") {
    input.checked = Boolean(value);
    const label = make("label", undefined, "check-field");
    label.append(input, document.createTextNode(" " + f.label));
    wrap.append(label);
  } else {
    if (value !== null && value !== undefined) input.value = value;
    const label = make("label", f.label);
    label.htmlFor = id;
    wrap.append(label, input);
  }
  return wrap;
}

function buildImageField(cfg, row) {
  const wrap = make("div", undefined, "field field--full");
  const needed = cfg.image.required && !row;
  const label = make("label", cfg.image.label + (needed ? "" : " (optional)"));
  label.htmlFor = "f_image";
  const input = make("input");
  input.type = "file";
  input.id = "f_image";
  input.name = "image";
  input.accept = ALLOWED_IMAGES.join(",");
  if (needed) input.required = true;
  wrap.append(label, input);

  const existing = row && row[cfg.imageField];
  if (existing) {
    const img = make("img", undefined, "form-preview");
    img.src = publicUrl(existing);
    img.alt = "Current image";
    wrap.append(img, make("small", "Choose a new file only if you want to replace this image.", "hint"));
  } else {
    wrap.append(make("small", "JPG, PNG or WebP. Large photos are resized automatically.", "hint"));
  }
  return wrap;
}

function buildForm(table, row, area) {
  const cfg = CONTENT[table];
  const form = make("form", undefined, "content-form");
  form.append(make("h3", row ? "Edit this " + cfg.noun : "Add a " + cfg.noun));

  const grid = make("div", undefined, "form-grid");
  cfg.fields.forEach((f) => grid.append(buildField(f, row)));
  grid.append(buildImageField(cfg, row));
  COMMON_FIELDS.forEach((f) => grid.append(buildField(f, row)));

  const actions = make("div", undefined, "content-form-actions");
  const saveBtn = make("button", "Save", "btn btn--primary");
  saveBtn.type = "submit";
  const cancelBtn = make("button", "Cancel", "btn btn--outline");
  cancelBtn.type = "button";
  cancelBtn.addEventListener("click", () => area.replaceChildren());
  actions.append(saveBtn, cancelBtn);

  form.append(grid, actions);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";
    try {
      await saveItem(table, form, row);
      area.replaceChildren();
      showMessage("Saved.", false);
      await loadContent(table);
    } catch (err) {
      showMessage(err.message || "Could not save.", true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save";
    }
  });
  return form;
}

/* ----- Saving ----- */
async function shrinkImage(file, maxSize) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = file.type === "image/png" ? "image/png" : "image/jpeg"; // PNG keeps transparency
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the image."))), type, 0.85)
  );
}

async function uploadImage(file, opts) {
  if (!ALLOWED_IMAGES.includes(file.type)) throw new Error("Please choose a JPG, PNG or WebP image.");
  if (file.size > MAX_RAW_BYTES) throw new Error("That image is over 15 MB. Please choose a smaller one.");
  const blob = await shrinkImage(file, opts.maxSize);
  const ext = blob.type === "image/png" ? "png" : "jpg";
  const path = `${opts.folder}/${crypto.randomUUID()}.${ext}`; // random name: cannot be guessed
  const { error } = await db.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) throw new Error("Image upload failed: " + error.message);
  return path;
}

async function saveItem(table, form, existing) {
  const cfg = CONTENT[table];
  const data = {};

  [...cfg.fields, ...COMMON_FIELDS].forEach((f) => {
    const el = form.elements[f.name];
    if (f.type === "checkbox") data[f.name] = el.checked;
    else if (f.type === "number") data[f.name] = Number.isFinite(Number(el.value)) ? Number(el.value) : 0;
    else {
      const v = el.value.trim();
      data[f.name] = v === "" ? null : v;
    }
  });

  if (data.video_url && !videoEmbedUrl(data.video_url)) {
    throw new Error("Please paste a normal YouTube or Vimeo link.");
  }
  if (data.website_url && !safeHttpUrl(data.website_url)) {
    throw new Error("The website link must start with https://");
  }
  if (data.is_published && !data.permission_confirmed) {
    throw new Error("To show this on the website, tick the permission box first.");
  }

  const file = form.elements.image.files[0];
  let newPath = null;
  if (file) {
    newPath = await uploadImage(file, cfg.image);
    data[cfg.imageField] = newPath;
  }

  const result = existing
    ? await db.from(table).update(data).eq("id", existing.id)
    : await db.from(table).insert(data);

  if (result.error) {
    if (newPath) await db.storage.from(MEDIA_BUCKET).remove([newPath]); // tidy up
    throw new Error("Could not save: " + result.error.message);
  }
  // Replaced an image? Remove the old file.
  if (existing && newPath && existing[cfg.imageField]) {
    await db.storage.from(MEDIA_BUCKET).remove([existing[cfg.imageField]]);
  }
}

/* ---------- Start ---------- */
(async function start() {
  const { data } = await db.auth.getSession();
  if (data.session) await openDashboard(data.session.user);
  else showLogin();
})();
