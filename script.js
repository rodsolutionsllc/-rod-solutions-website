const select = (selector) => document.querySelector(selector);
select("#year").textContent = new Date().getFullYear();
const menu = select("#menu");
function showMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  select("nav").classList.toggle("open", open);
}
menu.onclick = () => showMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    showMenu(false);
    menu.focus();
  }
});
document.querySelectorAll("[data-service]").forEach(
  (link) =>
    (link.onclick = () => {
      select("[name=Service]").value = link.dataset.service;
    }),
);

const photos = Array.from(document.querySelectorAll(".photo"));
const slides = Array.from(document.querySelectorAll("[data-slide]"));
let current = 0;
function moveSlide(step) {
  current = (current + step + slides.length) % slides.length;
  const photo = slides[current];
  select("#slide").src = photo.href;
  select("#slide").alt = photo.querySelector("img").alt;
  select("#caption").textContent = photo.dataset.slide;
  select("#count").textContent = String(current + 1).padStart(2, "0");
  select(".track").style.setProperty("--offset", current * 100 + "%");
}
select(".controls button:first-child").onclick = () => moveSlide(-1);
select(".controls button:nth-child(2)").onclick = () => moveSlide(1);
const dialog = select("dialog");
let active = 0;
function showPhoto(index) {
  active = (index + photos.length) % photos.length;
  const link = photos[active];
  const img = select("dialog img");
  img.src = link.href;
  img.alt = link.querySelector("img").alt;
  select("dialog span").textContent = link.textContent.trim();
}
photos.forEach(
  (link, index) =>
    (link.onclick = (event) => {
      if (!dialog.showModal || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      showPhoto(index);
      dialog.showModal();
    }),
);
select("dialog>button").onclick = () => dialog.close();
select("dialog div button:first-child").onclick = () => showPhoto(active - 1);
select("dialog div button:last-child").onclick = () => showPhoto(active + 1);
dialog.onkeydown = (event) => {
  if (event.key === "ArrowLeft") showPhoto(active - 1);
  if (event.key === "ArrowRight") showPhoto(active + 1);
};

// Keep native multipart submission as the fallback when JavaScript is unavailable.
const form = select(".estimate-form");
const submitButton = form.querySelector("button");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const label = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = "Sending…";
  select("#failed").hidden = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(form.action, {
      method: form.method,
      headers: { Accept: "application/json" },
      body: new FormData(form),
      signal: controller.signal,
    });
    if (!response.ok || (await response.json()).success !== true)
      throw new Error("Unconfirmed submission");
    form.reset();
    form.hidden = true;
    select("#thanks").hidden = false;
    select("#thanks").focus();
  } catch {
    select("#failed").hidden = false;
    select("#failed").focus();
  } finally {
    clearTimeout(timer);
    submitButton.disabled = false;
    submitButton.textContent = label;
  }
});
