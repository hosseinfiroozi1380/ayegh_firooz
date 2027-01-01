let messageTimer = null;
let removeTimer = null;

export function showMessage(text, type = "success", duration = 3000) {
  let element = document.getElementById("project-global-message");
  if (!element) {
    element = document.createElement("div");
    element.id = "project-global-message";
  }

  const messageType = ["success", "error", "warning", "info"].includes(String(type).toLowerCase())
    ? String(type).toLowerCase()
    : "info";
  const messageIcons = {
    success: "ti ti-check",
    error: "ti ti-alert-circle",
    warning: "ti ti-alert-triangle",
    info: "ti ti-info-circle"
  };

  window.clearTimeout(messageTimer);
  window.clearTimeout(removeTimer);
  element.className = `project-message is-toast ${messageType}`;
  element.setAttribute("role", messageType === "error" ? "alert" : "status");
  element.setAttribute("aria-live", messageType === "error" ? "assertive" : "polite");

  const iconWrap = document.createElement("span");
  iconWrap.className = "project-message-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  const icon = document.createElement("i");
  icon.className = messageIcons[messageType];
  iconWrap.appendChild(icon);

  const textWrap = document.createElement("span");
  textWrap.className = "project-message-text";
  textWrap.textContent = String(text ?? "");
  element.replaceChildren(iconWrap, textWrap);

  if (!element.isConnected) document.body.appendChild(element);
  window.requestAnimationFrame(() => element.classList.add("show"));

  messageTimer = window.setTimeout(() => {
    element.classList.remove("show");
    removeTimer = window.setTimeout(() => element.remove(), 240);
  }, duration);
}
