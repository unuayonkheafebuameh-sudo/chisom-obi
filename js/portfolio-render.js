/* =========================================================
   portfolio-render.js: loads PUBLISHED portfolio items,
   testimonials and logos from Supabase and shows them.
   Needs supabase-config.js and media-utils.js loaded first.
   ========================================================= */
const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const MEDIA_BUCKET = "site-media";

function publicUrl(path) {
  return db.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ---------- Full-size image viewer ---------- */
let lightbox;

function openLightbox(src, alt) {
  if (!lightbox) {
    lightbox = document.createElement("dialog");
    lightbox.className = "lightbox";

    const viewerImg = document.createElement("img");
    const close = make("button", "Close", "lightbox-close");
    close.type = "button";
    close.setAttribute("aria-label", "Close image");
    close.addEventListener("click", () => lightbox.close());

    // Clicking the dark area outside the image also closes it
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) lightbox.close();
    });

    lightbox.append(viewerImg, close);
    document.body.append(lightbox);
  }
  const shown = lightbox.querySelector("img");
  shown.src = src;
  shown.alt = alt;
  lightbox.showModal();
}

function metaLine(label, value) {
  const p = make("p", undefined, "portfolio-meta");
  p.append(make("strong", label), document.createTextNode(" " + value));
  return p;
}

/* ---------- Portfolio ---------- */
function portfolioCard(item) {
  const card = make("article", undefined, "portfolio-item");

  const embed = videoEmbedUrl(item.video_url);
  if (embed) {
    const media = make("div", undefined, "portfolio-media portfolio-media--video");
    const frame = document.createElement("iframe");
    frame.src = embed;
    frame.title = item.title;
    frame.loading = "lazy";
    frame.allow = "encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    media.append(frame);
    card.append(media);
  } else if (item.image_path) {
    const media = make("button", undefined, "portfolio-media portfolio-media--zoom");
    media.type = "button";
    media.setAttribute("aria-label", "View larger image: " + item.title);
    const img = document.createElement("img");
    img.src = publicUrl(item.image_path);
    img.alt = item.title;
    img.loading = "lazy";
    media.append(img);
    media.addEventListener("click", () => openLightbox(publicUrl(item.image_path), item.title));
    card.append(media);
  }

  const body = make("div", undefined, "portfolio-body");
  if (item.is_spec_work) body.append(make("span", "Portfolio sample (spec work)", "badge"));
  body.append(make("h3", item.title));
  if (item.item_type) body.append(metaLine("Type:", item.item_type));
  if (item.description) body.append(make("p", item.description));
  if (item.role) body.append(metaLine("Chisom's role:", item.role));
  card.append(body);
  return card;
}

async function loadPortfolio() {
  const { data, error } = await db
    .from("portfolio_items").select("*").eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error || !data) return; // keep the "coming soon" cards

  ["screenwriting", "ugc", "speaking"].forEach((category) => {
    const items = data.filter((i) => i.category === category);
    if (items.length === 0) return;
    document.getElementById("grid-" + category).replaceChildren(...items.map(portfolioCard));
  });
}

/* ---------- Testimonials ---------- */
function testimonialCard(t) {
  const figure = make("figure", undefined, "testimonial");
  const quote = make("blockquote");
  quote.append(make("p", t.quote));

  const caption = make("figcaption");
  if (t.photo_path) {
    const img = document.createElement("img");
    img.src = publicUrl(t.photo_path);
    img.alt = t.client_name;
    img.width = 56;
    img.height = 56;
    img.loading = "lazy";
    caption.append(img);
  }
  const info = make("div");
  info.append(make("strong", t.client_name));
  if (t.client_title) info.append(make("span", t.client_title));
  if (t.service_label) info.append(make("span", "Service: " + t.service_label, "testimonial-service"));
  caption.append(info);

  figure.append(quote, caption);
  return figure;
}

async function loadTestimonials() {
  const { data, error } = await db
    .from("testimonials").select("*").eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error || !data || data.length === 0) return;
  document.getElementById("testimonialGrid").replaceChildren(...data.map(testimonialCard));
}

/* ---------- Client logos ---------- */
async function loadLogos() {
  const { data, error } = await db
    .from("client_logos").select("*").eq("is_published", true)
    .order("sort_order", { ascending: true });
  if (error || !data || data.length === 0) return;

  const row = document.getElementById("logoRow");
  row.replaceChildren(
    ...data.map((logo) => {
      const img = document.createElement("img");
      img.src = publicUrl(logo.logo_path);
      img.alt = logo.client_name + " logo";
      img.loading = "lazy";
      const link = logo.website_url ? safeHttpUrl(logo.website_url) : null;
      if (!link) return img;
      const a = document.createElement("a");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.append(img);
      return a;
    })
  );
  document.getElementById("logoStrip").hidden = false;
}

loadPortfolio();
loadTestimonials();
loadLogos();
