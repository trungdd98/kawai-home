const SELECTORS = {
  header: ".header",
  navToggle: ".nav__toggle",
  navMenu: "#navMenu",
  navLinks: ".nav__menu a",
  animated: "[data-animate]",
  toast: "#toast",

  gallery: "#projectGallery",
  lightbox: "#lightbox",
  lightboxImg: "#lightboxImg",
  lightboxCaption: "#lightboxCaption",
};

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function headerOffset() {
  const header = document.querySelector(SELECTORS.header);
  return header ? Math.ceil(header.getBoundingClientRect().height) : 0;
}

function smoothScrollTo(hash) {
  if (!hash || !hash.startsWith("#")) return;
  const el = document.querySelector(hash);
  if (!el) return;
  const top = window.scrollY + el.getBoundingClientRect().top - headerOffset() + 6;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function showToast(message) {
  const toast = document.querySelector(SELECTORS.toast);
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function setupYear() {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
}

function setupStickyHeader() {
  const header = document.querySelector(SELECTORS.header);
  if (!header) return;
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

function setupMobileNav() {
  const toggle = document.querySelector(SELECTORS.navToggle);
  const menu = document.querySelector(SELECTORS.navMenu);
  if (!toggle || !menu) return;

  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  document.addEventListener("keydown", (e) => e.key === "Escape" && setOpen(false));
  document.addEventListener("click", (e) => {
    if (!document.body.classList.contains("nav-open")) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (menu.contains(t) || toggle.contains(t)) return;
    setOpen(false);
  });
  document.querySelectorAll(SELECTORS.navLinks).forEach((a) => a.addEventListener("click", () => setOpen(false)));
}

function setupAnchorScroll() {
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const a = t.closest("a[href^='#']");
    if (!a) return;
    const href = a.getAttribute("href");
    if (!href || href === "#") return;
    e.preventDefault();
    history.pushState(null, "", href);
    smoothScrollTo(href);
  });

  window.addEventListener("popstate", () => location.hash && smoothScrollTo(location.hash));
  if (location.hash) setTimeout(() => smoothScrollTo(location.hash), 60);
}

function setupScrollAnimations() {
  const nodes = document.querySelectorAll(SELECTORS.animated);
  if (!nodes.length) return;
  if (prefersReducedMotion()) {
    nodes.forEach((n) => n.classList.add("inview"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("inview");
        io.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
  );

  nodes.forEach((n) => io.observe(n));
}

function setupForms() {
  const quick = document.getElementById("quickForm");
  const contact = document.getElementById("contactForm");

  const onSubmit = (form, message) => {
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const phone = String(data.get("phone") || "").trim();
      const name = String(data.get("name") || data.get("fullname") || "").trim();
      if (!phone || phone.length < 8) return showToast("Vui lòng nhập số điện thoại hợp lệ.");
      form.reset();
      showToast(name ? `${message} Cảm ơn ${name}!` : message);
    });
  };

  onSubmit(quick, "Kawaii Group đã nhận thông tin. Chúng tôi sẽ liên hệ tư vấn sớm.");
  onSubmit(contact, "Yêu cầu đã được gửi. Chúng tôi sẽ phản hồi trong thời gian sớm nhất.");
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toAssetUrl(relativePath) {
  return new URL(relativePath, document.baseURI).href;
}

function probeImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

function setupGalleryAndLightbox() {
  const gallery = document.querySelector(SELECTORS.gallery);
  if (!gallery) return;

  const types = [
    "Căn hộ • Modern Luxury",
    "Căn hộ • Japandi",
    "Biệt thự • Contemporary",
    "Văn phòng • Minimal",
    "Showroom • Modern",
    "Penthouse • Modern Luxury",
    "Căn hộ • Minimal",
    "Biệt thự • Modern",
    "Showroom • Contemporary",
  ];

  function getMeta(i) {
    const num = String(i + 1).padStart(2, "0");
    const type = types[i % types.length];
    return { title: `Dự án ${num}`, type };
  }

  const items = [];

  const lb = document.querySelector(SELECTORS.lightbox);
  const lbImg = document.querySelector(SELECTORS.lightboxImg);
  const lbCap = document.querySelector(SELECTORS.lightboxCaption);
  if (!lb || !lbImg || !lbCap) return;

  const closeEls = lb.querySelectorAll("[data-lb-close]");
  const prevBtn = lb.querySelector("[data-lb-prev]");
  const nextBtn = lb.querySelector("[data-lb-next]");
  const dialog = lb.querySelector(".lightbox__dialog");
  const closeBtn = lb.querySelector(".lightbox__close");

  let idx = 0;
  let lastFocus = null;

  const isOpen = () => lb.classList.contains("is-open");

  const render = () => {
    const it = items[idx];
    lbImg.src = it.src;
    lbImg.alt = it.alt;
    lbCap.textContent = `${it.title} — ${it.type}`;
  };

  const open = (i) => {
    idx = (i + items.length) % items.length;
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    render();
    lb.classList.add("is-open");
    lb.setAttribute("aria-hidden", "false");
    document.body.classList.add("lb-open");
    setTimeout(() => closeBtn?.focus?.(), 0);
  };

  const close = () => {
    lb.classList.remove("is-open");
    lb.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lb-open");
    const lf = lastFocus;
    lastFocus = null;
    lf?.focus?.();
  };

  const next = () => {
    idx = (idx + 1) % items.length;
    render();
  };

  const prev = () => {
    idx = (idx - 1 + items.length) % items.length;
    render();
  };

  closeEls.forEach((el) => el.addEventListener("click", close));
  prevBtn?.addEventListener("click", prev);
  nextBtn?.addEventListener("click", next);

  window.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") return close();
    if (e.key === "ArrowRight") return next();
    if (e.key === "ArrowLeft") return prev();
    if (e.key === "Tab" && dialog) {
      const focusable = dialog.querySelectorAll(
        "button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  (async () => {
    const max = 24;
    // Skip from gallery cards: project_2 (shown inside project_1 lightbox), project_7 & 8 (deleted)
    const skipCards = [1, 6, 7]; // 0-based indices to hide from gallery grid
    const relPaths = Array.from({ length: max }, (_, i) => `./images/project_${i + 1}.jpg`);
    const checks = relPaths.map((p) => probeImage(toAssetUrl(p)));
    const ok = await Promise.all(checks);

    // Pre-check: does project_2 exist? If so, add it as extra lightbox image for project 1
    const project2Exists = ok[1];

    let displayNum = 0;
    ok.forEach((yes, i) => {
      if (!yes) return;
      if (skipCards.includes(i)) return;
      displayNum++;
      const rel = relPaths[i];
      const src = toAssetUrl(rel);
      const m = getMeta(displayNum - 1);
      if (i === 0) {
        m.title = "Dự án 01";
        m.type = "Nhà ở • 2 phương án";
      }
      const alt = `${m.title} – ${m.type} (Kawaii Group)`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "project";
      btn.setAttribute("data-animate", "");
      btn.setAttribute("aria-label", `Xem ảnh: ${m.title}`);

      const img = document.createElement("img");
      img.loading = "lazy";
      img.src = src;
      img.alt = alt;

      const overlay = document.createElement("div");
      overlay.className = "project__overlay";
      overlay.setAttribute("aria-hidden", "true");

      const metaEl = document.createElement("div");
      metaEl.className = "project__meta";
      metaEl.innerHTML = `
        <h3 class="project__title">${escapeHtml(m.title)}</h3>
        <p class="project__type">${escapeHtml(m.type)}</p>
      `;

      btn.append(img, overlay, metaEl);
      gallery.appendChild(btn);

      // For project 1: insert both phương án A & B into lightbox
      if (i === 0) {
        const indexA = items.length;
        items.push({ src, rel, title: "Dự án 01", type: "Phương án A", alt: "Dự án 01 – Phương án A (Kawaii Group)" });
        if (project2Exists) {
          const src2 = toAssetUrl(relPaths[1]);
          items.push({ src: src2, rel: relPaths[1], title: "Dự án 01", type: "Phương án B", alt: "Dự án 01 – Phương án B (Kawaii Group)" });
        }
        btn.addEventListener("click", () => open(indexA));
      } else {
        const index = items.length;
        items.push({ src, rel, ...m, alt });
        btn.addEventListener("click", () => open(index));
      }
    });

    if (!items.length) {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent =
        "Không load được ảnh từ ./images/. Hãy kiểm tra đúng tên file (project_1.jpg → project_24.jpg) và mở index.html cùng cấp với thư mục images.";
      gallery.appendChild(p);
    }

    setupScrollAnimations();
  })();
}

setupYear();
setupStickyHeader();
setupMobileNav();
setupAnchorScroll();
setupScrollAnimations();
setupForms();
setupGalleryAndLightbox();
