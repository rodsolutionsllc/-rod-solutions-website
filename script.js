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
    (link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      select("[name=Service]").value = link.dataset.service;
    }),
);

const photos = Array.from(document.querySelectorAll(".photo"));
const slides = photos.filter((photo) => photo.hasAttribute("data-slide"));
const hero = select(".hero");
const dialog = select("dialog");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const number = (n) => String(n).padStart(2, "0");
select("#total").textContent = number(slides.length);
select(".track").style.setProperty("--slides", slides.length);

// Keep the previous photo visible until the next one has decoded.
const backdrop = select(".project-backdrop");
const backgroundToggle = select("#background-toggle");
let pendingPhoto;
async function changeBackground(url) {
  const next = new Image();
  next.alt = "";
  next.src = url;
  pendingPhoto = next;
  try {
    await next.decode();
  } catch {
    return;
  }
  if (pendingPhoto !== next) return;
  const previous = backdrop.lastElementChild;
  backdrop.append(next);
  if (!reduced.matches && next.animate) {
    const fade = next.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1100,
      easing: "ease-in-out",
    });
    await fade.finished.catch(() => {});
  }
  previous.remove();
}

new IntersectionObserver(([entry]) => {
  backgroundToggle.hidden = entry.boundingClientRect.bottom > 0;
}).observe(hero);

function carousel(root, links, image, caption, toggle, label, initialPlay) {
  let index = 0,
    timer,
    visible = false,
    playing = initialPlay;
  function schedule() {
    clearTimeout(timer);
    const running =
      playing &&
      visible &&
      !document.hidden &&
      (root === dialog ? dialog.open : !dialog.open);
    if (running) timer = setTimeout(() => show(index + 1), 6500);
    caption.setAttribute("aria-live", running ? "off" : "polite");
    const action = playing ? "Pause" : "Play";
    if (root === hero) {
      backgroundToggle.textContent = playing ? "Ⅱ" : "▶";
      backgroundToggle.setAttribute(
        "aria-label",
        action + " background photos",
      );
      backgroundToggle.title = action + " background photos";
    }
    toggle.setAttribute("aria-label", action + " " + label);
    toggle.textContent = root === hero ? (playing ? "Ⅱ" : "▶") : action;
  }
  function show(next) {
    index = (next + links.length) % links.length;
    const link = links[index];
    image.alt = link.querySelector("img").alt;
    image.src = link.href;
    if (!reduced.matches && image.animate) {
      image.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 450 });
    }
    if (root === hero) {
      changeBackground(link.href);
      select("#count").textContent = number(index + 1);
      select(".track").style.setProperty("--offset", index * 100 + "%");
      caption.textContent = link.dataset.slide;
    } else {
      caption.textContent =
        index + 1 + " / " + links.length + " · " + link.textContent.trim();
    }
    schedule();
  }
  function pause() {
    playing = false;
    schedule();
  }
  function step(direction) {
    pause();
    show(index + direction);
  }
  toggle.onclick = () => {
    playing = !playing;
    schedule();
  };
  root.querySelector('[aria-label^="Previous"]').onclick = () => step(-1);
  root.querySelector('[aria-label^="Next"]').onclick = () => step(1);
  root.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  root.addEventListener("focusin", (event) => {
    if (event.target !== toggle && event.target.matches(":focus-visible"))
      pause();
  });
  let start;
  const swipeArea = root === hero ? hero : image;
  swipeArea.addEventListener(
    "touchstart",
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true },
  );
  swipeArea.addEventListener(
    "touchend",
    (e) => {
      if (!start) return;
      const end = e.changedTouches[0],
        dx = end.clientX - start.clientX;
      if (
        Math.abs(dx) > 50 &&
        Math.abs(dx) > 1.5 * Math.abs(end.clientY - start.clientY)
      )
        step(dx < 0 ? 1 : -1);
      start = null;
    },
    { passive: true },
  );
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(root === hero ? backdrop : root);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", () => {
    if (reduced.matches) pause();
  });
  schedule();
  return { show, pause, schedule };
}

const featured = carousel(
  hero,
  slides,
  select("#slide"),
  select("#caption"),
  select("#rotate"),
  "featured projects",
  !reduced.matches,
);
backgroundToggle.onclick = () => select("#rotate").click();
const gallery = carousel(
  dialog,
  photos,
  select("dialog img"),
  select("dialog span"),
  select("#play-gallery"),
  "gallery slideshow",
  false,
);
function openGallery(index) {
  dialog.showModal();
  featured.schedule();
  gallery.show(index);
}
photos.forEach(
  (link, index) =>
    (link.onclick = (event) => {
      if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      event.preventDefault();
      openGallery(index);
    }),
);
select("#close-gallery").onclick = () => dialog.close();
dialog.onclose = () => {
  gallery.pause();
  featured.schedule();
};
if (dialog.showModal) {
  const launch = select("#start-gallery");
  launch.hidden = false;
  launch.onclick = () => {
    openGallery(0);
    if (!reduced.matches) select("#play-gallery").click();
  };
}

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
    const data = new FormData(form);
    const response = await fetch(form.action, {
      method: form.method,
      headers: { Accept: "application/json" },
      body: data,
      signal: controller.signal,
    });
    if (!response.ok || (await response.json()).success !== true)
      throw new Error("Unconfirmed submission");
    const name = String(data.get("Name") || "").trim();
    const service = data.get("Service");
    select("#thanks-name").textContent = name ? ", " + name : "";
    select("#thanks-service").textContent =
      !service || service === "Other / Not Sure" ? "" :
      service === "Asbestos Testing" ? " for asbestos testing coordination" :
      " for " + service.toLowerCase();
    form.reset();
    form.hidden = true;
    select("#thanks").hidden = false;
    select("#thanks").focus({ preventScroll: true });
    select("#thanks").scrollIntoView({ block: "start", behavior: "instant" });
  } catch {
    select("#failed").hidden = false;
    select("#failed").focus();
  } finally {
    clearTimeout(timer);
    submitButton.disabled = false;
    submitButton.textContent = label;
  }
});

// Match a service page to an existing form option without accepting arbitrary values.
const requestedService = new URLSearchParams(location.search).get("service");
if (requestedService) {
  const options = select("[name=Service]");
  const match = Array.from(options.options).find(
    (option) => option.value.toLowerCase().replaceAll(" ", "-") === requestedService,
  );
  if (match && options.selectedIndex === 0) options.value = match.value;
}

function setupReviews() {
  const section = document.querySelector("#reviews");
  const grid = section.querySelector(".reviews-grid");
  const cards = [...grid.children];
  if (cards.length < 2) return;
  const play = section.querySelector("#review-play");
  const position = section.querySelector("#review-position");
  const desktop = matchMedia("(min-width: 960px)");
  let index = 0, timer, start;
  let playing = !reduced.matches, visible = false, hovered = false;

  function schedule() {
    clearTimeout(timer);
    play.textContent = playing ? "Pause" : "Play";
    position.setAttribute("aria-live", playing ? "off" : "polite");
    if (playing && visible && !start && !hovered && !document.hidden)
      timer = setTimeout(() => show(1), 11000);
  }
  function show(step, manual = false) {
    if (manual) playing = false;
    index = (index + step + cards.length) % cards.length;
    schedule();
    const columns = desktop.matches ? Math.min(3, cards.length) : 1;
    grid.style.setProperty("--columns", columns);
    cards.forEach((card, i) => {
      const slot = (i - index + cards.length) % cards.length;
      card.setAttribute("aria-hidden", String(slot >= columns));
      card.style.gridColumn = String(slot % columns + 1);
      if (!step || reduced.matches || slot >= columns) return;
      // Wrap without cloning the customer quote or its attribution.
      const entering = slot === (step > 0 ? columns - 1 : 0);
      const offset = entering ? "18%" : "calc(100% + 20px)";
      card.animate([
        { transform: "translateX(" + (step > 0 ? "" : "-") + offset + ")", opacity: entering ? 0 : 1 },
        { transform: "translateX(0)", opacity: 1 },
      ], { duration: 430, easing: "ease-out" });
    });
    position.textContent = (index + 1) + " / " + cards.length;
  }
  function pause() { playing = false; schedule(); }
  section.querySelector("#review-prev").onclick = () => show(-1, true);
  section.querySelector("#review-next").onclick = () => show(1, true);
  play.onclick = () => { playing = !playing; schedule(); };
  section.addEventListener("focusin", e => {
    if (e.target !== play || e.target.matches(":focus-visible")) pause();
  });
  grid.onmouseenter = () => { hovered = true; schedule(); };
  grid.onmouseleave = () => { hovered = false; schedule(); };
  grid.addEventListener("touchstart", e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
    schedule();
  }, { passive: true });
  grid.addEventListener("touchcancel", () => {
    start = null;
    schedule();
  });
  grid.addEventListener("touchend", e => {
    if (!start) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy))) {
      show(dx < 0 ? 1 : -1, true);
    } else {
      schedule();
    }
  });
  desktop.addEventListener("change", () => show(0));
  reduced.addEventListener("change", pause);
  document.addEventListener("visibilitychange", schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(grid);
  grid.classList.add("rotating");
  section.querySelector(".review-controls").hidden = false;
  show(0);
}
setupReviews();

// Keep the contact shortcuts clear of the estimate form.
const shortcuts = select(".quick-contact");
const visibleSections = new Set();
const shortcutObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) visibleSections.add(entry.target);
    else visibleSections.delete(entry.target);
  }
  shortcuts.hidden = visibleSections.size > 0;
});
document.querySelectorAll("#contact, footer").forEach((el) => shortcutObserver.observe(el));

// Only configure with the public ID from Rod Solutions' Trustindex loader.
// Keep third-party code isolated from the estimate form and its attachments.
function previewTrustindex(host) {
  const id = host.dataset.widget;
  if (!/^[a-zA-Z0-9_-]{10,100}$/.test(id)) return;
  const frame = document.createElement("iframe");
  frame.title = "Reviews from Google, Angi and Thumbtack via Trustindex";
  frame.sandbox = "allow-scripts allow-popups allow-popups-to-escape-sandbox";
  frame.referrerPolicy = "no-referrer";
  const timeout = setTimeout(cleanup, 12000);
  function cleanup() {
    clearTimeout(timeout);
    window.removeEventListener("message", ready);
    if (host.hidden) frame.remove();
  }
  function ready(event) {
    if (event.source !== frame.contentWindow || event.data !== "reviews-rendered") return;
    host.hidden = false;
    select(".reviews-grid").hidden = true;
    select(".review-controls").hidden = true;
    select(".review-intro").textContent = "Reviews from Google, Angi and Thumbtack via Trustindex";
    cleanup();
  }
  window.addEventListener("message", ready);
  frame.srcdoc = `<!doctype html><html lang="en"><meta name="referrer" content="no-referrer">
    <body><script>
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.ti-review-item .ti-review-content')?.textContent.trim()) return;
        observer.disconnect();
        parent.postMessage("reviews-rendered", "*");
      });
      observer.observe(document.body, {childList:true, subtree:true, characterData:true});
    </script><script defer async src="https://cdn.trustindex.io/loader.js?${id}"></script></body></html>`;
  host.append(frame);
}
previewTrustindex(select("#trustindex"));
