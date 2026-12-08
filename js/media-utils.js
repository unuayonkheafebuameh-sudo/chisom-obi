/* Helpers shared by the public site and the admin area */

// Builds an element and sets its text safely (never as HTML)
function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Turns a YouTube or Vimeo link into a safe embed address, or null
function videoEmbedUrl(link) {
  if (!link) return null;
  try {
    const u = new URL(link);
    const host = u.hostname.replace(/^www\./, "");
    const parts = u.pathname.split("/").filter(Boolean);
    let id = null;
    if (host === "youtu.be") id = parts[0];
    else if (host === "youtube.com") {
      id = u.searchParams.get("v") ||
           (["embed", "shorts"].includes(parts[0]) ? parts[1] : null);
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return "https://www.youtube-nocookie.com/embed/" + id;
    }
    if (host === "vimeo.com" && /^\d+$/.test(parts[0] || "")) {
      return "https://player.vimeo.com/video/" + parts[0];
    }
  } catch (e) { /* not a valid link */ }
  return null;
}

// Only allows http(s) links, so nobody can sneak in "javascript:" addresses
function safeHttpUrl(link) {
  try {
    const u = new URL(link);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch (e) {
    return null;
  }
}
