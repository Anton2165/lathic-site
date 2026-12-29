(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const menu = $(".menu");
  const nav = $("#navigation");

  const mobile = matchMedia("(max-width: 800px)");
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Закрити меню" : "Відкрити меню");
    nav.classList.toggle("open", open);
    nav.toggleAttribute("inert", mobile.matches && !open);
  }
  setMenu(false);
  mobile.addEventListener("change", () => setMenu(false));
  menu.addEventListener("click", e => {
    const opening = !nav.classList.contains("open");
    setMenu(opening);
    if (opening && e.detail === 0) $("a", nav).focus({preventScroll:true});
  });
  document.addEventListener("click", e => {
    if (nav.classList.contains("open") && !menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setMenu(false);
      menu.focus({preventScroll:true});
    }
  });
  document.addEventListener("focusin", e => {
    if (!e.target.closest("header") && nav.classList.contains("open")) setMenu(false);
  });
  const header = $("header");
  const links = all("a",nav);
  const beams = all(".girder",header);
  const headerMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let hover = null;
  let activeIndex = -1;
  let pending = false;
  const sections = $(".hero") ? links.map(a => $(a.hash)) : [];

  function placeMarker() {
    if (mobile.matches) return;
    const target = hover || $("a:focus-visible",nav) || links[activeIndex];
    nav.style.setProperty("--marker-visible", target ? "1" : "0");
    nav.style.setProperty("--active-left", (target?.offsetLeft || 0) + "px");
    nav.style.setProperty("--active-width", (target?.offsetWidth || 0) + "px");
  }
  links.forEach(link => {
    link.addEventListener("pointerenter", e => {
      if (e.pointerType === "touch" || mobile.matches) return;
      hover = link;
      placeMarker();
    });
  });
  function followPage() {
    hover = null;
    placeMarker();
  }
  nav.addEventListener("focusin", followPage);
  nav.addEventListener("focusout", () => requestAnimationFrame(placeMarker));
  nav.addEventListener("pointerleave", followPage);
  nav.addEventListener("click", followPage);

  // The light follows the pointer along the two mirror-image steel spans.
  header.addEventListener("pointermove", e => {
    if (e.pointerType === "touch" || mobile.matches || headerMotion.matches) return;
    header.classList.add("tracking");
    const x = e.clientX / innerWidth;
    beams.forEach((beam,i) => beam.style.setProperty("--spot", ((i ? 1 - x : x) * 145 - 22.5) + "%"));
  });
  header.addEventListener("pointerleave", () => header.classList.remove("tracking"));

  let lastShade = -1;
  function markSection() {
    const progress = Math.max(0, Math.min(1, scrollY / 160));
    const shade = Math.round(progress * progress * (3 - 2 * progress) * 100);
    if (shade !== lastShade) {
      header.style.setProperty("--shade", shade + "%");
      header.style.setProperty("--nav-compact", shade / 100);
      header.classList.toggle("in-transition", shade >= 24 && shade <= 79);
      header.classList.toggle("dark", shade >= 59);
      lastShade = shade;
    }
    if (!sections.length) return;
    const baseline = header.offsetHeight + Math.min(innerHeight * .2, 170);
    let next = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= baseline) next = i;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) next = sections.length - 1;
    if (next === activeIndex) return;
    activeIndex = next;
    links.forEach((link, i) => {
      if (i === activeIndex) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    followPage();
  }
  function scheduleMark() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; markSection(); });
  }
  addEventListener("scroll", scheduleMark, {passive:true});
  addEventListener("resize", () => { scheduleMark(); followPage(); });
  addEventListener("pageshow", scheduleMark);
  document.fonts.ready.then(placeMarker);
  markSection();
  if (!sections.length) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if ("IntersectionObserver" in window && !reduced.matches) {
    const appear = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.classList.remove("pending");
        appear.unobserve(target);
      }
    }, { rootMargin:"0px 0px -24px 0px" });
    all(".reveal").forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight - 24) return;
      el.classList.add("pending");
      appear.observe(el);
    });
  }

  const stage = $(".stage");
  const modeBar = $(".modes");
  const modes = all("button", modeBar);
  const sceneInfo = {
    model: $("#model-desc").textContent,
    frame: "Відкритий каркас із синіми прогонами, сталевими фермами та хрестовими зв’язками.",
    diagnostics: "Помаранчеві мітки вказують на вузли з ризиком відриву.",
    interface: "Інтерфейс Lathic з панеллю проблемних вузлів. Натисніть, щоб збільшити."
  };
  function positionMarker() {
    const current = $('[aria-pressed="true"]', modeBar);
    for (const [key, value] of Object.entries({
      x:current.offsetLeft, y:current.offsetTop, w:current.offsetWidth, h:current.offsetHeight
    })) modeBar.style.setProperty("--" + key, value + "px");
    modeBar.classList.add("sliding");
  }
  function changeView(button) {
    const view = button.dataset.view;
    if (view === stage.dataset.view) return;
    // CSS reverses in-flight transitions, including rapid changes of direction.
    stage.classList.add("used");
    stage.dataset.view = view;
    $(".app-preview").toggleAttribute("inert", view !== "interface");
    modes.forEach(mode => mode.setAttribute("aria-pressed", String(mode === button)));
    $("#model-desc").textContent = sceneInfo[view];
    positionMarker();
  }
  modes.forEach(button => button.addEventListener("click", () => changeView(button)));
  modeBar.addEventListener("keydown", e => {
    const index = modes.indexOf(e.target);
    if (index < 0 || !["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const next = modes[(index + (e.key === "ArrowRight" ? 1 : -1) + modes.length) % modes.length];
    next.focus();
    changeView(next);
  });
  positionMarker();
  document.fonts.ready.then(positionMarker);
  if ("ResizeObserver" in window) new ResizeObserver(positionMarker).observe(modeBar);
  else addEventListener("resize", positionMarker);

  function enterImage(image) {
    if (reduced.matches || !image.animate) return;
    const source = image.src;
    image.decode().then(() => {
      if (source !== image.src) return;
      image.getAnimations().forEach(animation => animation.cancel());
      image.animate([{opacity:.4, transform:"translateY(-9px)"}, {opacity:1,transform:"none"}],
        {duration:420, easing:"cubic-bezier(.2,.8,.2,1)"});
    }).catch(() => {});
  }

  const stills = [
    ["viewer.png", "CAD / IFC-переглядач", "Переглядач Lathic із деревом IFC та 3D-моделлю сталевого навісу"],
    ["diagnostics.png", "Діагностика за 1 запуск", "Каркас будівлі й перелік проблемних вузлів"],
    ["donor.png", "Безпечна заміна деталей", "Порівняння елементів для заміни з файлу-донора"],
    ["simulation.png", "Інженерна симуляція", "Симуляція вітру й снігу з позначками на покрівлі"],
  ];
  const examples = all(".shot:not([data-demo])").map(button => {
    const image = $("img", button);
    return [image.getAttribute("src").slice("assets/".length), $(".caption", button).textContent.trim(), image.alt];
  });
  const sequence = [
    ["viewer.png", "Вихідна IFC-модель", "Сталевий навіс до застосування навантажень"],
    ["wind.png", "Вітер і сніг", "Потоки вітру, снігове навантаження та позначки на покрівлі"],
    ["uplift.jpg", "Ризик відриву", "Карта локального вітрового навантаження на покрівлю"]
  ];
  const workspace = [
    ["joints.png", "Проблемні вузли", $(".app-preview img").alt],
    ...stills
  ];
  const screen = $(".screen");
  const toolButtons = all(".tool button");
  let toolIndex = 0;
  toolButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (index === toolIndex) return;
      toolIndex = index;
      toolButtons.forEach((other, i) => {
        other.setAttribute("aria-expanded", String(i === index));
        document.getElementById(other.getAttribute("aria-controls")).toggleAttribute("inert", i !== index);
      });
      const [file, title, alt] = stills[index];
      const image = $("img", screen);
      image.src = "assets/" + file;
      image.alt = alt;
      screen.setAttribute("aria-label", "Збільшити скріншот — " + title);
      enterImage(image);
    });
  });

  const dialog = $("#lightbox");
  const canvas = $(".canvas");
  const full = $(".full");
  const video = $("video");
  const controls = $(".controls");
  const zoom = $(".zoom");
  const toggle = $(".toggle");
  let list = [], current = 0, timer = null, videoFailed = false;

  function playback(play) {
    clearInterval(timer);
    timer = null;
    toggle.classList.toggle("playing", play);
    toggle.setAttribute("aria-label", play ? "Пауза" : "Відтворити демо");
    if (play) {
      timer = setInterval(() => {
        if (current === list.length - 1) playback(false);
        else showFrame(current + 1);
      }, 3800);
    }
  }
  function magnify(large) {
    canvas.classList.toggle("large", large);
    zoom.setAttribute("aria-pressed", String(large));
    zoom.setAttribute("aria-label", large ? "Зменшити зображення" : "Збільшити зображення");
    if (large) {
      playback(false);
      canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
      canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
    }
  }
  function showFrame(index) {
    current = (index + list.length) % list.length;
    const [file, title, alt] = list[current];
    magnify(false);
    full.src = "assets/" + file;
    full.alt = alt;
    enterImage(full);
    $("#media-title").textContent = list === sequence ? "Симуляція в Lathic · огляд у кадрах" : title;
    $(".frame-number").textContent = (current + 1) + " / " + list.length;
    $(".frame-caption").textContent = list === sequence ? title : "";
  }
  function openViewer(items, index) {
    list = items;
    const demo = list === sequence;
    const useVideo = demo && !!video.dataset.src && !videoFailed;
    zoom.hidden = controls.hidden = canvas.hidden = useVideo;
    video.hidden = !useVideo;
    toggle.hidden = !demo;
    if (!dialog.open) dialog.showModal();
    if (useVideo) {
      $("#media-title").textContent = "Симуляція в Lathic";
      if (!video.hasAttribute("src")) video.src = video.dataset.src;
      video.play().catch(() => { /* Native controls also allow manual playback. */ });
    } else {
      showFrame(index);
      playback(demo && !reduced.matches);
    }
  }
  video.addEventListener("error", () => {
    videoFailed = true;
    if (dialog.open && !video.hidden) openViewer(sequence, 0);
  });
  screen.addEventListener("click", () => openViewer(stills, toolIndex));
  $(".app-preview").addEventListener("click", () => openViewer(workspace, 0));
  all(".shot:not([data-demo])").forEach((button,index) =>
    button.addEventListener("click", () => openViewer(examples, index)));
  all("[data-demo]").forEach(button => button.addEventListener("click", e => {
    e.preventDefault();
    openViewer(sequence, 0);
  }));
  function step(delta) {
    playback(false);
    showFrame(current + delta);
  }
  $(".prev").addEventListener("click", () => step(-1));
  $(".next").addEventListener("click", () => step(1));
  toggle.addEventListener("click", () => {
    if (!timer && current === list.length - 1) showFrame(0);
    playback(!timer);
  });
  [zoom,full].forEach(el => el.addEventListener("click", () => magnify(!canvas.classList.contains("large"))));
  $(".close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", e => {
    if (!video.hidden || canvas.classList.contains("large")) return;
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  dialog.addEventListener("close", () => {
    playback(false);
    if (!video.hidden) video.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dialog.open) {
      playback(false);
      video.pause();
    }
  });
})();
