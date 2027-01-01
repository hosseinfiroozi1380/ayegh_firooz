(() => {
  const storageKey = "dashboard-theme";
  const root = document.documentElement;

  const readTheme = () => {
    try {
      return localStorage.getItem(storageKey) === "dark";
    } catch (error) {
      return root.classList.contains("dark-theme");
    }
  };

  const applyTheme = dark => {
    root.classList.toggle("dark-theme", dark);
    if (document.body) document.body.classList.toggle("dark-theme", dark);
    root.style.colorScheme = dark ? "dark" : "light";

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", dark ? "#111a29" : "#075fbd");

    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.classList.toggle("is-dark", dark);
      button.setAttribute("aria-pressed", String(dark));
      button.setAttribute("aria-label", dark ? "تغییر به حالت روشن" : "تغییر به حالت تاریک");
    });
  };

  applyTheme(readTheme());

  document.querySelectorAll("[data-theme-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      const dark = !root.classList.contains("dark-theme");
      try {
        localStorage.setItem(storageKey, dark ? "dark" : "light");
      } catch (error) {}
      applyTheme(dark);
    });
  });

  window.addEventListener("storage", event => {
    if (event.key === storageKey) applyTheme(event.newValue === "dark");
  });

  const releaseInitialTheme = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("theme-preload"));
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", releaseInitialTheme, { once: true });
  } else {
    releaseInitialTheme();
  }
})();
