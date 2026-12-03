/* =========================================================
   main.js: gentle scroll-reveal animation
   ========================================================= */

// Respect visitors who have asked their device for less motion
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!reduceMotion && "IntersectionObserver" in window) {

  // Things that should fade in as they come into view
  const targets = document.querySelectorAll(`
    .section-heading, .service-card, .card,
    .service-block-head, .service-block-body,
    .timeline-step, .portfolio-item, .testimonial,
    .empty-state, .notice, .intro-closing, .cta-band .container
  `);

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add("is-visible");
      observer.unobserve(el);

      // Once the fade finishes, remove the helper classes so the
      // normal hover effects on cards work again
      el.addEventListener("transitionend", (e) => {
        if (e.propertyName === "opacity") el.classList.remove("reveal", "is-visible");
      });
    });
  }, { threshold: 0.12 });

  targets.forEach((el) => {
    el.classList.add("reveal");
    observer.observe(el);
  });
}
