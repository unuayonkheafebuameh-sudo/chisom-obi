/* =========================================================
   Favicon: added to every page from here
   ========================================================= */
if (!document.querySelector('link[rel="icon"]')) {
  const icon = document.createElement("link");
  icon.rel = "icon";
  icon.type = "image/svg+xml";
  icon.href = "/favicon.svg";
  document.head.append(icon);
}

/* =========================================================
   Cloudflare Web Analytics (cookie-free visit counts).
   Paste your token between the quotes below to switch it on.
   Leave it empty to keep analytics off.
   ========================================================= */
const ANALYTICS_TOKEN = "";

if (ANALYTICS_TOKEN && !document.querySelector("script[data-cf-beacon]")) {
  const beacon = document.createElement("script");
  beacon.defer = true;
  beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
  beacon.setAttribute("data-cf-beacon", JSON.stringify({ token: ANALYTICS_TOKEN }));
  document.head.append(beacon);
}

/* =========================================================
   layout.js: builds the navbar (desktop + mobile) and the
   footer once, and inserts them into every page.
   ========================================================= */

// 1. The list of pages. Edit here to change the menu everywhere.
const NAV_LINKS = [
  { label: "Home", href: "index.html" },
  { label: "About", href: "about.html" },
  { label: "Screenwriting", href: "screenwriting.html" },
  { label: "UGC", href: "ugc.html" },
  { label: "Speaking", href: "speaking.html" },
  { label: "Portfolio", href: "portfolio.html" },
  { label: "Contact", href: "contact.html" },
];

// 2. Work out which page we are on (Cloudflare may hide ".html")
let currentPage = location.pathname.split("/").pop() || "index.html";
if (!currentPage.endsWith(".html")) currentPage += ".html";

// 3. Build the HTML for the desktop links.
const desktopLinks = NAV_LINKS.map((link) => {
  const active = link.href === currentPage ? ' aria-current="page"' : "";
  return `<li><a href="${link.href}"${active}>${link.label}</a></li>`;
}).join("");

// 4. Build the HTML for the mobile sheet links.
const sheetLinks = NAV_LINKS.map((link) => {
  const active = link.href === currentPage ? ' aria-current="page"' : "";
  return `<li><a href="${link.href}"${active}>${link.label}</a></li>`;
}).join("");

// 5. The complete navigation markup.
const navHTML = `
  <header class="site-header">
    <nav class="nav-pill" aria-label="Main navigation">
      <a href="index.html" class="nav-logo">Chisom <span>Obi</span></a>
      <ul class="nav-links">${desktopLinks}</ul>
      <a href="book.html" class="btn btn--primary nav-cta">Book / Enquire</a>
    </nav>
  </header>

  <nav class="dock" aria-label="Mobile navigation">
    <a href="index.html" class="dock-item" ${currentPage === "index.html" ? 'aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
      <span>Home</span>
    </a>
    <a href="portfolio.html" class="dock-item" ${currentPage === "portfolio.html" ? 'aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      <span>Work</span>
    </a>
    <button class="dock-item" id="sheetToggle" aria-expanded="false" aria-controls="menuSheet">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6z"/></svg>
      <span>Services</span>
    </button>
    <a href="book.html" class="dock-item dock-item--book">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v12H7l-3 3z"/></svg>
      <span>Book</span>
    </a>
  </nav>

  <div class="sheet-backdrop" id="sheetBackdrop"></div>
  <div class="sheet" id="menuSheet" role="dialog" aria-label="Site menu" aria-hidden="true">
    <div class="sheet-handle"></div>
    <ul class="sheet-links">${sheetLinks}</ul>
    <a href="book.html" class="btn btn--light">Book / Enquire</a>
  </div>
`;

// 6. Insert it at the very top of the page.
document.body.insertAdjacentHTML("afterbegin", navHTML);

// 7. Mobile sheet: open and close behaviour.
const toggle = document.getElementById("sheetToggle");
const sheet = document.getElementById("menuSheet");
const backdrop = document.getElementById("sheetBackdrop");

function setSheet(open) {
  sheet.classList.toggle("is-open", open);
  backdrop.classList.toggle("is-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  sheet.setAttribute("aria-hidden", String(!open));
}

toggle.addEventListener("click", () => {
  setSheet(!sheet.classList.contains("is-open"));
});
backdrop.addEventListener("click", () => setSheet(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setSheet(false);
});

/* =========================================================
   FOOTER: built once, inserted on every page
   ========================================================= */
const year = new Date().getFullYear();

const footerHTML = `
  <footer class="site-footer">
    <div class="container footer-grid">

      <div class="footer-brand">
        <a href="index.html" class="footer-logo">Chisom <span>Obi</span></a>
        <p>Screenwriter · Storyteller · UGC Creator · Speaker</p>
        <p class="footer-note">
          Bringing ideas to life through storytelling, creative content and meaningful communication.
        </p>
      </div>

      <div>
        <h4>Explore</h4>
        <ul>
          <li><a href="about.html">About</a></li>
          <li><a href="screenwriting.html">Screenwriting</a></li>
          <li><a href="ugc.html">UGC &amp; Content</a></li>
          <li><a href="speaking.html">Speaking</a></li>
          <li><a href="portfolio.html">Portfolio</a></li>
          <li><a href="book.html">Book / Enquire</a></li>
        </ul>
      </div>

      <div>
        <h4>Connect</h4>
        <ul>
          <li><a href="mailto:obichisomprecious3@gmail.com">Email</a></li>
          <li><a href="https://wa.me/2348120425854" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
          <li><a href="https://instagram.com/chisom_obii" target="_blank" rel="noopener noreferrer">Instagram</a></li>
          <li><a href="contact.html">Contact page</a></li>
        </ul>
      </div>

    </div>

    <div class="container footer-bottom">
      <p>&copy; ${year} Chisom Obi. All rights reserved.</p>
      <p>
        <a href="privacy.html">Privacy Policy</a> ·
        <a href="terms.html">Terms of Service</a>
      </p>
    </div>
  </footer>
`;

document.body.insertAdjacentHTML("beforeend", footerHTML);
