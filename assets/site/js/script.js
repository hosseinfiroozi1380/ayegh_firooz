// منوی واکنش‌گرا و مشخص‌کردن بخش فعال صفحه
(() => {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");

  const closeMenu = () => {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  };

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMenu();
    });
  }

  const navLinks = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];
  const navTargets = navLinks
    .map(link => ({ link, target: document.getElementById(link.getAttribute("href").slice(1)) }))
    .filter(item => item.target);

  const setActiveLink = activeLink => {
    navLinks.forEach(link => {
      const active = link === activeLink;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  const getDocumentTop = element => element.getBoundingClientRect().top + window.scrollY;

  const updateActiveLink = () => {
    if (!navTargets.length) return;

    const activationLine = window.scrollY + Math.max(110, Math.min(170, window.innerHeight * 0.22));
    let activeItem = navTargets[0];

    navTargets.forEach(item => {
      if (getDocumentTop(item.target) <= activationLine) activeItem = item;
    });

    const pageBottom = window.scrollY + window.innerHeight;
    const documentHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const contactItem = navTargets.find(item => item.link.getAttribute("href") === "#contact");

    if (contactItem && pageBottom >= documentHeight - 3) activeItem = contactItem;

    setActiveLink(activeItem.link);
  };

  navTargets.forEach(({ link }) => {
    link.addEventListener("click", () => {
      setActiveLink(link);
      closeMenu();
    });
  });

  window.addEventListener("scroll", updateActiveLink, { passive: true });
  window.addEventListener("resize", updateActiveLink);
  window.addEventListener("hashchange", updateActiveLink);

  updateActiveLink();

  const backToTop = document.querySelector(".back-to-top");
  if (backToTop) {
    const updateVisibility = () => {
      backToTop.classList.toggle("is-visible", window.scrollY > 320);
    };

    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();

    backToTop.addEventListener("click", () => {
      const reduceMotion = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? "auto" : "smooth"
      });
    });
  }
})();
