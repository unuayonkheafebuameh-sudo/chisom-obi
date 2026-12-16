/* =========================================================
   category-work.js: shows PUBLISHED portfolio items for one
   category on a service page (screenwriting, ugc or speaking).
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

/* ---------- Load this page's category ---------- */
(async function loadCategoryWork() {
  const section = document.getElementById("categoryWork");
  if (!section) return;

  const { data, error } = await db
    .from("portfolio_items")
    .select("*")
    .eq("is_published", true)
    .eq("category", section.dataset.category)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error || !data || data.length === 0) return; // section stays hidden

  document.getElementById("categoryGrid").replaceChildren(...data.map(portfolioCard));
  section.hidden = false;
})();
