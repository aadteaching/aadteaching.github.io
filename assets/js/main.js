/* =========================================================
   AAD: Academy of Academic Distinction — site behaviour
   Settings live in config.js; you shouldn't need to edit this.
   ========================================================= */
(function () {
  "use strict";

  var C = window.SITE_CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function cfg(path) {
    return path.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, C);
  }

  function telHref(num) {
    var digits = String(num).replace(/[^\d+]/g, "");
    if (digits.charAt(0) !== "+" && digits.length === 10) digits = "+1" + digits;
    return "tel:" + digits;
  }

  /* ---------- Fill in contact details from config.js ---------- */
  $$("[data-config]").forEach(function (el) {
    var v = cfg(el.getAttribute("data-config"));
    if (v) el.textContent = v;
  });

  $$("[data-config-href]").forEach(function (el) {
    var key = el.getAttribute("data-config-href");
    var v = cfg(key);
    if (!v) return;
    if (key === "email") el.href = "mailto:" + v;
    else if (key === "phone" || key === "textLine") el.href = telHref(v);
    else el.href = v;
  });

  $$("[data-show-if]").forEach(function (el) {
    if (!cfg(el.getAttribute("data-show-if"))) el.hidden = true;
  });

  $$("[data-config-hours]").forEach(function (list) {
    if (!Array.isArray(C.hours) || !C.hours.length) return;
    list.innerHTML = "";
    C.hours.forEach(function (row) {
      var li = document.createElement("li");
      var a = document.createElement("span");
      var b = document.createElement("span");
      a.textContent = row[0];
      b.textContent = row[1];
      li.appendChild(a);
      li.appendChild(b);
      list.appendChild(li);
    });
  });

  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Header: shadow on scroll + mobile menu ---------- */
  var header = $(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    var toggle = $(".nav-toggle", header);
    var setOpen = function (open) {
      header.classList.toggle("nav-open", open);
      if (toggle) {
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      }
    };
    if (toggle) {
      toggle.addEventListener("click", function () { setOpen(!header.classList.contains("nav-open")); });
      $$(".nav a", header).forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });
      window.addEventListener("resize", function () { if (window.innerWidth > 1060) setOpen(false); });
    }
  }

  if ($(".mobile-cta")) document.body.classList.add("has-mobile-cta");

  /* ---------- Reveal on scroll ---------- */
  // Once an element has faded in, its reveal classes are removed so the reveal
  // transform no longer overrides hover effects or a card's own positioning.
  function reveal(el) {
    el.classList.add("is-visible");
    setTimeout(function () {
      el.classList.remove("reveal", "reveal-d1", "reveal-d2", "reveal-d3", "is-visible");
    }, 1200);
  }
  var reveals = $$(".reveal");
  if ("IntersectionObserver" in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          reveal(en.target);
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(reveal);
  }
  // Never print a page with sections still hidden.
  window.addEventListener("beforeprint", function () {
    $$(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  });

  /* ---------- Scroll-spy navs (subjects, FAQ) ---------- */
  $$("[data-spy]").forEach(function (nav) {
    if (!("IntersectionObserver" in window)) return;
    var links = $$('a[href^="#"]', nav);
    var pairs = [];
    links.forEach(function (link) {
      var target = document.getElementById(link.getAttribute("href").slice(1));
      if (target) pairs.push([target, link]);
    });
    var scroller = $(".subnav-list", nav);
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        pairs.forEach(function (p) {
          var active = p[0] === en.target;
          p[1].classList.toggle("is-active", active);
          if (active && scroller && scroller.scrollWidth > scroller.clientWidth) {
            scroller.scrollTo({ left: p[1].offsetLeft - scroller.clientWidth / 2 + p[1].offsetWidth / 2, behavior: "smooth" });
          }
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    pairs.forEach(function (p) { spy.observe(p[0]); });
  });

  /* ---------- Filter buttons (results page) ---------- */
  $$("[data-filter-group]").forEach(function (group) {
    var target = $(group.getAttribute("data-filter-group"));
    if (!target) return;
    var buttons = $$("[data-filter]", group);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var f = btn.getAttribute("data-filter");
        buttons.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        $$("[data-filter-item]", target).forEach(function (item) {
          var cats = item.getAttribute("data-filter-item").split(" ");
          item.hidden = f !== "all" && cats.indexOf(f) === -1;
        });
      });
    });
  });

  /* ---------- FAQ search ---------- */
  var faqSearch = $("[data-faq-search]");
  if (faqSearch) {
    var faqItems = $$(".faq-item");
    var faqGroups = $$(".faq-group");
    var faqEmpty = $(".faq-empty");
    faqSearch.addEventListener("input", function () {
      var q = faqSearch.value.trim().toLowerCase();
      var any = false;
      faqItems.forEach(function (item) {
        var match = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
        item.hidden = !match;
        if (match) any = true;
      });
      faqGroups.forEach(function (g) { g.hidden = !$(".faq-item:not([hidden])", g); });
      if (faqEmpty) faqEmpty.classList.toggle("is-visible", !any);
    });
  }

  /* ---------- Time zone auto-detect (booking form) ---------- */
  $$('[data-autofill="timezone"]').forEach(function (input) {
    if (input.value) return;
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      var abbr = "";
      if (Intl.DateTimeFormat.prototype.formatToParts) {
        var part = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date())
          .filter(function (p) { return p.type === "timeZoneName"; })[0];
        abbr = part ? part.value : "";
      }
      if (zone) input.value = zone.replace(/_/g, " ") + (abbr ? " (" + abbr + ")" : "");
    } catch (e) { /* leave it for the visitor to type */ }
  });

  /* ---------- Optional Calendly embed (booking page) ---------- */
  var cal = $("[data-calendly]");
  if (cal && C.calendlyUrl) {
    var calFrame = $("iframe", cal);
    var sep = C.calendlyUrl.indexOf("?") === -1 ? "?" : "&";
    calFrame.src = C.calendlyUrl + sep + "hide_gdpr_banner=1&embed_type=Inline&embed_domain=" + encodeURIComponent(location.hostname || "localhost");
    cal.classList.add("is-visible");
    $$("[data-calendly-link]").forEach(function (el) { el.hidden = false; });
  }

  /* ---------- Forms ---------- */
  function validateScope(scope) {
    var fields = $$("input, select, textarea", scope);
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (f.closest(".hp-field")) continue;
      if (!f.checkValidity()) { f.reportValidity(); f.focus(); return false; }
    }
    // "Email or cell" sits above the tap questions, so it is checked first.
    var reach = $$("[data-reach]", scope);
    for (var k = 0; k < reach.length; k++) {
      var rerr = reach[k].parentNode.querySelector(".field-error");
      if (!reachOk(reach[k].value)) {
        if (rerr) rerr.classList.add("is-visible");
        reach[k].focus();
        return false;
      }
      if (rerr) rerr.classList.remove("is-visible");
    }
    var groups = $$("[data-require-one]", scope);
    for (var j = 0; j < groups.length; j++) {
      var g = groups[j];
      var err = g.parentNode.querySelector(".field-error");
      if (!$("input:checked", g)) {
        if (err) err.classList.add("is-visible");
        var first = $("input", g);
        if (first) first.focus();
        return false;
      }
      if (err) err.classList.remove("is-visible");
    }
    return true;
  }

  // One "Email or cell" box: an email address, or a phone number with at least 7 digits.
  function reachOk(v) {
    v = v.trim();
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || (/^[\d\s().+-]+$/.test(v) && v.replace(/\D/g, "").length >= 7);
  }
  // ...sent as "email" (so Reply goes to them) or as "Phone".
  function splitReach(form) {
    $$("[data-reach]", form).forEach(function (inp) {
      var v = inp.value.trim(), mail = v.indexOf("@") !== -1;
      var em = $('[name="email"]', inp.parentNode), ph = $('[name="Phone"]', inp.parentNode);
      if (em) em.value = mail ? v : "";
      if (ph) ph.value = mail ? "" : v;
    });
  }
  // Hide its message as soon as what's typed works.
  $$("[data-reach]").forEach(function (inp) {
    inp.addEventListener("input", function () {
      var err = inp.parentNode.querySelector(".field-error");
      if (err && reachOk(inp.value)) err.classList.remove("is-visible");
    });
  });

  // Hide a group's "pick at least one" message as soon as something is picked.
  $$("[data-require-one]").forEach(function (g) {
    g.addEventListener("change", function () {
      var err = g.parentNode.querySelector(".field-error");
      if (err && $("input:checked", g)) err.classList.remove("is-visible");
    });
  });

  // A box that only appears for one choice (e.g. "Other" → "Where?"). While hidden it is
  // disabled, so it isn't sent.
  $$("[data-show-for]").forEach(function (box) {
    var form = box.closest("form"), name = box.getAttribute("data-show-for"), want = box.getAttribute("data-show-value");
    if (!form) return;
    form.addEventListener("change", function (e) {
      if (e.target.name !== name || e.target.type !== "radio") return;
      var on = e.target.value === want;
      if (on === !box.hidden) return;
      box.hidden = box.disabled = !on;
      if (on) box.focus();
    });
  });

  function initStepper(form) {
    var steps = $$(".form-step", form);
    if (steps.length < 2) return null;
    var progress = $$(".form-progress li, .wz-dots li", form);
    var countEl = $("[data-stepper-count]", form), backBtns = $$(".wz-top [data-step-prev]", form);
    var calm = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var current = 0;
    function show(i, focus) {
      current = Math.max(0, Math.min(i, steps.length - 1));
      steps.forEach(function (s, k) {
        s.hidden = k !== current;
        s.classList.toggle("is-entering", k === current && !!focus && !calm);
      });
      progress.forEach(function (p, k) {
        p.classList.toggle("is-active", k === current);
        p.classList.toggle("is-current", k === current);
        p.classList.toggle("is-done", k < current);
      });
      if (countEl) countEl.textContent = "Step " + (current + 1) + " of " + steps.length;
      backBtns.forEach(function (b) { b.hidden = current === 0; });
      if (focus) {
        var top = form.getBoundingClientRect().top + window.scrollY - 110;
        if (window.scrollY > top) window.scrollTo({ top: top, behavior: "smooth" });
        var target = $("h2[tabindex]", steps[current]) || $("input:not([type=hidden]), select, textarea", steps[current]);
        if (target) target.focus({ preventScroll: true });
      }
    }
    form.addEventListener("click", function (e) {
      if (e.target.closest("[data-step-next]")) {
        e.preventDefault();
        if (validateScope(steps[current])) show(current + 1, true);
      } else if (e.target.closest("[data-step-prev]")) {
        e.preventDefault();
        show(current - 1, true);
      }
    });
    // A one-choice step (tap a level) moves on by itself.
    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.type === "radio" && t.closest("[data-auto-next]") && steps[current].contains(t) && current < steps.length - 1) {
        setTimeout(function () { show(current + 1, true); }, calm ? 0 : 200);
      }
    });
    show(0, false);
    return { steps: steps, show: show, current: function () { return current; } };
  }

  // Tap-to-pick forms: "Continue" waits for a pick, and the summary panel fills in as they go.
  function syncPicks(form) {
    $$("[data-needs-pick]", form).forEach(function (b) {
      var n = $$("input:checked", b.closest(".form-step") || form).length, word = b.getAttribute("data-needs-pick");
      b.disabled = !n;
      b.firstChild.nodeValue = n > 1 && word ? "Continue with " + n + " " + word + " " : "Continue ";
    });
    $$("[data-fact-from]", form).forEach(function (li) {
      var span = $("span", li), vals = $$('[name="' + li.getAttribute("data-fact-from") + '"]', form)
        .filter(function (i) { return (i.type !== "checkbox" && i.type !== "radio") || i.checked; })
        .map(function (i) { return i.value.trim(); }).filter(Boolean);
      span.textContent = vals.length ? vals.join(", ") : span.getAttribute("data-empty") || "";
      li.classList.toggle("is-empty", !vals.length);
      if (li.hasAttribute("data-hide-empty")) li.hidden = !vals.length;
    });
  }

  function prefill(form) {
    var params = new URLSearchParams(location.search);
    params.forEach(function (value, key) {
      var v = value.toLowerCase();
      $$('[data-prefill="' + key + '"]', form).forEach(function (el) {
        if (el.type === "checkbox" || el.type === "radio") {
          if (el.value.toLowerCase() === v) el.checked = true;
        } else if (el.tagName === "SELECT") {
          Array.prototype.forEach.call(el.options, function (o) {
            if (o.value.toLowerCase() === v || o.text.toLowerCase() === v) el.value = o.value;
          });
        } else {
          el.value = value;
        }
      });
    });
  }

  function collect(form) {
    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (key.charAt(0) === "_") return;
      value = String(value).trim();
      if (!value) return;
      data[key] = data[key] ? data[key] + ", " + value : value;
    });
    return data;
  }

  function showSuccess(form, viaEmailApp) {
    var ok = $(".form-success", form);
    if (!ok) return;
    $$("[data-success-sent]", ok).forEach(function (el) { el.hidden = !!viaEmailApp; });
    $$("[data-success-mailto]", ok).forEach(function (el) { el.hidden = !viaEmailApp; });
    form.classList.add("is-sent");
    ok.classList.add("is-visible");
    var top = form.getBoundingClientRect().top + window.scrollY - 120;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  $$("form[data-form]").forEach(function (form) {
    form.setAttribute("novalidate", "");
    var stepper = initStepper(form);
    prefill(form);
    syncPicks(form);
    form.addEventListener("change", function () { syncPicks(form); });
    var errorBox = $(".form-error", form);

    // A message box can suggest different text for one topic (e.g. "Teach with us").
    $$("textarea[data-alt-placeholder]", form).forEach(function (ta) {
      var base = ta.placeholder;
      var sync = function () {
        var c = $('[name="' + ta.getAttribute("data-alt-field") + '"]:checked', form);
        ta.placeholder = c && c.value === ta.getAttribute("data-alt-when") ? ta.getAttribute("data-alt-placeholder") : base;
      };
      form.addEventListener("change", sync);
      sync();
    });

    // If sending fails, the error box offers the visitor's email app instead (needs a real click to open it).
    $$("[data-mailto-fallback]", form).forEach(function (a) {
      a.addEventListener("click", function () {
        if (errorBox) errorBox.classList.remove("is-visible");
        setTimeout(function () { showSuccess(form, true); }, 50);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (errorBox) errorBox.classList.remove("is-visible");

      if (stepper) {
        var cur = stepper.current();
        if (cur < stepper.steps.length - 1) {
          if (validateScope(stepper.steps[cur])) stepper.show(cur + 1, true);
          return;
        }
        for (var i = 0; i < stepper.steps.length; i++) {
          stepper.show(i, false);
          if (!validateScope(stepper.steps[i])) return;
        }
        stepper.show(stepper.steps.length - 1, false);
      } else if (!validateScope(form)) {
        return;
      }

      var trap = $('[name="_gotcha"]', form);
      if (trap && trap.value) return; // bot

      splitReach(form);
      var data = collect(form);
      var who = data["Parent / guardian name"] || data["Name"] || data["Your name"] || "";
      var subject = (form.getAttribute("data-subject") || "Website enquiry") + (who ? " — " + who : "");
      var lines = Object.keys(data).map(function (k) {
        return k.charAt(0).toUpperCase() + k.slice(1) + ": " + data[k];
      });
      var mailHref = "mailto:" + (C.email || "") +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(lines.join("\n"));

      // Services to try in order: your Google Apps Script (emails you from your own Gmail and
      // adds bookings to Google Calendar), then Web3Forms, then formEndpoint as the last backup.
      var targets = [];
      if (C.googleScriptUrl) {
        var gs = { form: form.getAttribute("data-form") || "contact", subject: subject, fields: data };
        var st = $('[name="_start"]', form), en = $('[name="_end"]', form);
        if (st && st.value && en && en.value) { gs.start = st.value; gs.end = en.value; }
        // Sent as plain text so the browser doesn't need a CORS pre-check (Apps Script can't answer one).
        targets.push({ url: C.googleScriptUrl, payload: gs, plain: true, timeout: 15000 });
      }
      if (C.web3formsKey) {
        var w3 = Object.assign({ access_key: C.web3formsKey, subject: subject, from_name: "AAD website" }, data);
        if (data.email) w3.replyto = data.email;
        targets.push({ url: "https://api.web3forms.com/submit", payload: w3 });
      }
      if (C.formEndpoint) {
        var fs = Object.assign({ _subject: subject }, data);
        if (data.email) fs._replyto = data.email;
        if (/formsubmit\.co/.test(C.formEndpoint)) fs._template = "table";
        targets.push({ url: C.formEndpoint, payload: fs });
      }

      if (targets.length) {
        var btn = $('[type="submit"]', form);
        var label = btn ? btn.innerHTML : "";
        if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
        var post = function (t) {
          var opts = { method: "POST", body: JSON.stringify(t.payload) };
          if (!t.plain) opts.headers = { "Content-Type": "application/json", "Accept": "application/json" };
          var timer;
          if (t.timeout && window.AbortController) {
            var ac = new AbortController();
            opts.signal = ac.signal;
            timer = setTimeout(function () { ac.abort(); }, t.timeout);
          }
          return fetch(t.url, opts).then(function (res) {
            clearTimeout(timer);
            // Web3Forms and FormSubmit answer {success: false} on errors (FormSubmit e.g. before activation); Formspree {ok: false}.
            var body = typeof res.json === "function" ? res.json().catch(function () { return {}; }) : Promise.resolve({});
            return body.then(function (j) {
              if (!res.ok || (j && (j.ok === false || String(j.success) === "false"))) throw new Error("Request failed");
              // Apps Script shows an HTML page when the script itself breaks: only a clear yes counts.
              if (t.plain && !(j && j.success === true)) throw new Error("Request failed");
            });
          });
        };
        var chain = post(targets[0]);
        targets.slice(1).forEach(function (t) { chain = chain.catch(function () { return post(t); }); });
        chain.then(function () {
          showSuccess(form, false);
        }).catch(function () {
          $$("[data-mailto-fallback]", form).forEach(function (a) { a.href = mailHref; });
          if (errorBox) errorBox.classList.add("is-visible");
        }).then(function () {
          if (btn) { btn.disabled = false; btn.innerHTML = label; }
        });
      } else {
        window.location.href = mailHref;
        showSuccess(form, true);
      }
    });
  });

  /* =========================================================
     Motion & interactive illustrations
     ========================================================= */
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var hasIO = "IntersectionObserver" in window;
  var fmt = function (v) { return Math.round(v).toLocaleString("en-US"); };
  var ease = function (p) { return 1 - Math.pow(1 - p, 3); };

  /* ---------- Scroll progress bar ---------- */
  var progress = $(".scroll-progress span");
  if (progress) {
    var progTick = false;
    var progUpdate = function () {
      progTick = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
    };
    window.addEventListener("scroll", function () { if (!progTick) { progTick = true; requestAnimationFrame(progUpdate); } }, { passive: true });
    window.addEventListener("resize", progUpdate);
    progUpdate();
  }

  /* ---------- In-view triggers + pause when off-screen ---------- */
  var animated = $$("[data-animate]");
  var pausable = animated.concat($$(".marquee, .hero-slider"));
  // With reduced motion there is nothing to animate in, so show everything in its finished state.
  if (reduceMotion) animated.forEach(function (el) { el.classList.add("in-view"); });
  if (hasIO) {
    var trigger = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in-view"); trigger.unobserve(en.target); }
      });
    }, { threshold: 0.2 });
    animated.forEach(function (el) { trigger.observe(el); });

    var pauser = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var off = !en.isIntersecting;
        en.target.classList.toggle("is-offscreen", off);
        $$("svg", en.target).forEach(function (s) {
          if (!s.pauseAnimations || reduceMotion) return;
          if (off) s.pauseAnimations(); else s.unpauseAnimations();
        });
      });
    }, { rootMargin: "120px 0px" });
    pausable.forEach(function (el) { pauser.observe(el); });
  } else {
    animated.forEach(function (el) { el.classList.add("in-view"); });
  }
  if (reduceMotion) $$("svg").forEach(function (s) { if (s.pauseAnimations) s.pauseAnimations(); });

  /* ---------- Count-up numbers ---------- */
  function countUp(el) {
    var to = parseFloat(el.getAttribute("data-count")), from = parseFloat(el.getAttribute("data-from") || "0"), t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / 1700);
      el.textContent = fmt(from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = $$("[data-count]");
  if (!reduceMotion && hasIO && counters.length) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { countIO.unobserve(en.target); countUp(en.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { el.textContent = fmt(parseFloat(el.getAttribute("data-from") || "0")); countIO.observe(el); });
  }

  /* ---------- Session timer in the classroom mock-up ---------- */
  $$("[data-session-timer]").forEach(function (el) {
    if (reduceMotion) return;
    var parts = el.textContent.split(":"), secs = (+parts[0]) * 60 + (+parts[1]);
    setInterval(function () { secs++; el.textContent = Math.floor(secs / 60) + ":" + ("0" + (secs % 60)).slice(-2); }, 1000);
  });

  /* ---------- Live world clocks ---------- */
  var clocks = $$("[data-tz]");
  if (clocks.length && window.Intl) {
    var tickClocks = function () {
      var now = new Date();
      clocks.forEach(function (c) {
        try {
          var tz = c.getAttribute("data-tz");
          var time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(now);
          var hour = parseInt(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now), 10);
          $(".clock-time", c).textContent = time;
          c.classList.toggle("is-night", hour < 7 || hour >= 19);
        } catch (e) { /* unknown zone: leave the placeholder */ }
      });
    };
    tickClocks();
    setInterval(tickClocks, 15000);
  }

  /* ---------- Knowledge graph: memorized vs understood ---------- */
  $$("[data-kg]").forEach(function (kg) {
    var buttons = $$("[data-kg-mode]", kg), touched = false;
    var setMode = function (mode) {
      kg.classList.toggle("is-understood", mode === "understood");
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-kg-mode") === mode ? "true" : "false"); });
    };
    buttons.forEach(function (b) {
      b.addEventListener("click", function () { touched = true; setMode(b.getAttribute("data-kg-mode")); });
    });
    if (reduceMotion || !hasIO) { setMode("understood"); return; }
    setMode("memorized");
    var kio = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      kio.disconnect();
      setTimeout(function () { if (!touched) setMode("understood"); }, 1500);
    }, { threshold: 0.45 });
    kio.observe(kg);
  });

  /* ---------- Testimonial carousel ---------- */
  $$("[data-carousel]").forEach(function (car) {
    var slides = $$(".tslide", car), dotsBox = $(".tcar-dots", car);
    if (slides.length < 2 || !dotsBox) return;
    var index = 0, timer = null, hover = false, onScreen = true, dots = [];
    slides.forEach(function (s, k) {
      s.setAttribute("aria-roledescription", "slide");
      s.setAttribute("aria-label", (k + 1) + " of " + slides.length);
      var b = document.createElement("button");
      b.type = "button"; b.className = "tcar-dot"; b.setAttribute("aria-label", "Show review " + (k + 1));
      b.addEventListener("click", function () { show(k, true); });
      dotsBox.appendChild(b); dots.push(b);
    });
    function show(k, byUser) {
      index = (k + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        var on = n === index;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        if ("inert" in s) s.inert = !on;
      });
      dots.forEach(function (d, n) { d.setAttribute("aria-current", n === index ? "true" : "false"); });
      if (byUser) restart();
    }
    function restart() {
      clearInterval(timer);
      if (!reduceMotion) timer = setInterval(function () { if (!hover && onScreen && !document.hidden) show(index + 1); }, 7000);
    }
    var prev = $("[data-car-prev]", car), next = $("[data-car-next]", car);
    if (prev) prev.addEventListener("click", function () { show(index - 1, true); });
    if (next) next.addEventListener("click", function () { show(index + 1, true); });
    car.addEventListener("mouseenter", function () { hover = true; });
    car.addEventListener("mouseleave", function () { hover = false; });
    car.addEventListener("focusin", function () { hover = true; });
    car.addEventListener("focusout", function () { hover = false; });
    car.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(index - 1, true);
      if (e.key === "ArrowRight") show(index + 1, true);
    });
    var startX = null;
    car.addEventListener("pointerdown", function (e) { startX = e.clientX; });
    car.addEventListener("pointerup", function (e) {
      if (startX !== null && Math.abs(e.clientX - startX) > 45) show(index + (e.clientX < startX ? 1 : -1), true);
      startX = null;
    });
    if (hasIO) new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; }).observe(car);
    show(0);
    restart();
  });

  /* ---------- Rotating photo stacks & collages ----------
     Photos after the first are only downloaded just before they're shown.
     A rotator waits while it's off-screen, while the tab is hidden, or while
     its hero slide isn't the active one. With "reduce motion" it stays still. */
  $$("[data-rotator]").forEach(function (r) {
    var imgs = Array.prototype.filter.call(r.children, function (n) { return n.tagName === "IMG"; });
    if (imgs.length < 2 || reduceMotion) return;
    var idx = 0, busy = false, visible = !hasIO, started = false;
    var every = +(r.getAttribute("data-interval") || 5200), delay = +(r.getAttribute("data-delay") || 0);
    var slide = r.closest(".hs-slide");
    var load = function (img) {
      var s = img.getAttribute("data-src");
      if (!s) return;
      var ss = img.getAttribute("data-srcset");
      if (ss) img.setAttribute("srcset", ss);
      img.setAttribute("src", s);
      img.removeAttribute("data-src");
      img.removeAttribute("data-srcset");
    };
    var advance = function () {
      if (busy || !visible || document.hidden || (slide && !slide.classList.contains("is-active"))) return;
      var k = (idx + 1) % imgs.length, next = imgs[k];
      busy = true;
      load(next);
      var swap = function () {
        imgs[idx].classList.remove("is-on");
        next.classList.add("is-on");
        idx = k;
        busy = false;
        load(imgs[(k + 1) % imgs.length]);
      };
      if (next.complete && next.naturalWidth) swap();
      else {
        next.addEventListener("load", swap, { once: true });
        next.addEventListener("error", function () { idx = k; busy = false; }, { once: true });
      }
    };
    var start = function () {
      if (started) return;
      started = true;
      load(imgs[1]);
      setTimeout(function () { advance(); setInterval(advance, every); }, every - 1200 + delay);
    };
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }, { rootMargin: "100px 0px" }).observe(r);
    } else {
      start();
    }
  });

  /* ---------- Home hero slider ----------
     Each progress pill's fill animation (CSS) times its slide; when it ends we
     advance. Hover, focus, the pause button, being off-screen and "reduce
     motion" all simply pause or remove that animation. */
  $$("[data-hero]").forEach(function (hero) {
    var slides = $$(".hs-slide", hero), dotsBox = $(".hs-dots", hero), pauseBtn = $("[data-hs-pause]", hero);
    if (slides.length < 2 || !dotsBox) return;
    var index = 0, dots = [], userPaused = false, hovering = false;
    slides.forEach(function (s, k) {
      s.setAttribute("aria-roledescription", "slide");
      s.setAttribute("aria-label", (k + 1) + " of " + slides.length);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hs-dot";
      b.setAttribute("aria-label", "Show slide " + (k + 1));
      b.innerHTML = '<span class="hs-fill"></span>';
      b.addEventListener("click", function () { show(k); });
      b.firstChild.addEventListener("animationend", function () {
        if (b.getAttribute("aria-current") === "true") show(index + 1);
      });
      dotsBox.appendChild(b);
      dots.push(b);
    });
    function show(k) {
      index = (k + slides.length) % slides.length;
      slides.forEach(function (s, n) {
        var on = n === index;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        if ("inert" in s) s.inert = !on;
      });
      dots.forEach(function (d) { d.setAttribute("aria-current", "false"); });
      void dotsBox.offsetWidth; // restart the progress animation
      dots[index].setAttribute("aria-current", "true");
    }
    function sync() {
      hero.classList.toggle("is-paused", userPaused || hovering);
      if (pauseBtn) {
        pauseBtn.setAttribute("aria-pressed", userPaused ? "true" : "false");
        pauseBtn.setAttribute("aria-label", userPaused ? "Play slideshow" : "Pause slideshow");
      }
    }
    hero.addEventListener("mouseenter", function () { hovering = true; sync(); });
    hero.addEventListener("mouseleave", function () { hovering = false; sync(); });
    hero.addEventListener("focusin", function () { hovering = true; sync(); });
    hero.addEventListener("focusout", function () { hovering = false; sync(); });
    if (pauseBtn) pauseBtn.addEventListener("click", function () { userPaused = !userPaused; sync(); });
    hero.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
    var startX = null;
    hero.addEventListener("pointerdown", function (e) { startX = e.clientX; });
    hero.addEventListener("pointerup", function (e) {
      if (startX !== null && Math.abs(e.clientX - startX) > 50) show(index + (e.clientX < startX ? 1 : -1));
      startX = null;
    });
    show(0);
    sync();
  });
  /* ---------- Urgent booking (book-now.html) ----------
     A 3-step flow: subjects -> day, time & length -> contact.
     Bigger screens get a week calendar (click a time, or drag to set the length, like
     Google Calendar). Phones get length chips, a month and a list of times.
     Days and times are always shown in the instructor's time zone (config
     urgent.timeZone, Eastern Time by default). If the visitor's device is in a
     different zone, their local time is shown underneath for clarity.
     Which times are open comes from config.urgent: usual hours minus a notice
     period, and optionally the instructor's Google Calendar (busy times hidden,
     or only "available" blocks offered). Every slot is an exact instant, so
     daylight-saving changes are handled. Nothing is booked automatically: the
     request is emailed and the instructor confirms. */
  $$("form[data-urgent]").forEach(function (form) {
    var U = C.urgent || {};
    var OWNER_TZ = U.timeZone || "America/Toronto";
    var HOURS = U.hours || {};
    var NOTICE = (U.minNoticeHours == null ? 2 : +U.minNoticeHours) * 3600000;
    var DAYS = +U.daysAhead || 14;
    var STEP = +U.slotMinutes || 30;
    var DURATIONS = U.durations && U.durations.length ? U.durations : [30, 60, 90, 120];
    var LENS = DURATIONS.slice().sort(function (a, b) { return a - b; });
    var BLOCKED = U.blockedDates || [];
    var GC = U.googleCalendar || {};
    var BUFFER = (+GC.bufferMinutes || 0) * 60000;
    var LOCALE = "en-US";

    var q = function (s) { return $(s, form); };
    var steps = $$(".wz-step", form), dots = $$(".wz-dots li", form);
    var backBtn = q("[data-back]"), countEl = q("[data-step-count]"), contBtn = q("[data-continue]");
    var tzSelect = q("[data-tz-select]"), grid = q("[data-cal-grid]"), monthEl = q("[data-cal-month]");
    var timesEl = q("[data-times]"), timesDay = q("[data-times-day]"), timesEmpty = q("[data-times-empty]"), legend = q("[data-times-legend]");
    var soonBox = q("[data-soonest]"), soonList = q("[data-soonest-list]");
    var loadingEl = q("[data-cal-loading]"), statusEl = q("[data-cal-status]"), statusText = q("[data-cal-text]");
    var weekEl = q("[data-week]"), rangeEl = q("[data-wk-range]"), nextBtn = q("[data-next]");
    var pickWhen = q("[data-pick-when]"), pickLocal = q("[data-pick-local]"), pickLen = q("[data-pick-len]"), pickLenWrap = q("[data-pick-len-wrap]");
    var weekMQ = window.matchMedia("(min-width: 700px)");
    function isWeek() { return weekMQ.matches; }

    var state = { step: 1, subjects: [], mins: DURATIONS.indexOf(60) !== -1 ? 60 : DURATIONS[0], day: null, slot: null, view: null, week: null };
    state.pref = state.mins; // the length they want; mins can be shorter when that doesn't fit before closing
    var wk = { from: 540, to: 1260, drag: null, ghost: null, skipClick: false, anyOpen: true };
    var cal = { mode: "hours", busy: [], open: [] }; // mode: hours | loading | live | fallback

    /* --- time-zone helpers (no libraries) --- */
    var fmtCache = {};
    function fmt(tz, opts) {
      var key = tz + JSON.stringify(opts);
      return fmtCache[key] || (fmtCache[key] = new Intl.DateTimeFormat(LOCALE, Object.assign({ timeZone: tz }, opts)));
    }
    function parts(date, tz) {
      var o = {};
      fmt(tz, { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" })
        .formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
      return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute,
               wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(o.weekday) };
    }
    function offsetMin(date, tz) {
      var p = parts(date, tz);
      return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(date.getTime() / 60000) * 60000) / 60000;
    }
    function zoned(y, m, d, h, min, tz) { // wall-clock time in a zone -> exact instant
      var guess = Date.UTC(y, m - 1, d, h, min);
      var t = guess - offsetMin(new Date(guess), tz) * 60000;
      return new Date(guess - offsetMin(new Date(t), tz) * 60000);
    }
    function ymd(p) { return p.y + "-" + ("0" + p.m).slice(-2) + "-" + ("0" + p.d).slice(-2); }
    function dayKey(d) { return d.y + "-" + d.m + "-" + d.d; }
    function toMin(s) { var a = String(s).split(":"); return (+a[0]) * 60 + (+a[1] || 0); }
    function durLabel(m) { return m < 60 ? m + " min" : m === 60 ? "1 hour" : (m / 60) + " hours"; }
    function timeStr(date, tz) { return fmt(tz, { hour: "numeric", minute: "2-digit" }).format(date); }
    function dayStr(date, tz) { return fmt(tz, { weekday: "short", month: "short", day: "numeric" }).format(date); }
    function longDay(date, tz) { return fmt(tz, { weekday: "long", month: "long", day: "numeric" }).format(date); }
    function zoneAbbr(date, tz) {
      var p = fmt(tz, { timeZoneName: "short" }).formatToParts(date).filter(function (x) { return x.type === "timeZoneName"; })[0];
      return p ? p.value : tz;
    }
    function offsetLabel(tz) {
      try {
        var p = new Intl.DateTimeFormat(LOCALE, { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(new Date())
          .filter(function (x) { return x.type === "timeZoneName"; })[0];
        return p ? p.value : "";
      } catch (e) { return zoneAbbr(new Date(), tz); }
    }
    function cityOf(tz) { return tz.split("/").pop().replace(/_/g, " "); }
    function genericName(tz) {
      try {
        var p = new Intl.DateTimeFormat(LOCALE, { timeZone: tz, timeZoneName: "longGeneric" }).formatToParts(new Date())
          .filter(function (x) { return x.type === "timeZoneName"; })[0];
        if (p && !/^GMT/.test(p.value)) return p.value;
      } catch (e) { /* older browsers */ }
      return cityOf(tz) + " time";
    }
    var OWNER_LABEL = U.timeZoneLabel || genericName(OWNER_TZ) + " (" + cityOf(OWNER_TZ) + ")";
    function viewer() { return tzSelect.value; }
    // Does the visitor's clock read differently from the instructor's at this moment?
    function differs(date) { return offsetMin(date, viewer()) !== offsetMin(date, OWNER_TZ); }
    function sameDay(date) { var a = parts(date, viewer()), b = parts(date, OWNER_TZ); return a.d === b.d && a.m === b.m; }
    function localStr(date) { return timeStr(date, viewer()) + (sameDay(date) ? "" : " " + fmt(viewer(), { weekday: "short" }).format(date)); }

    /* --- which instants are bookable (always judged in the instructor's zone) --- */
    function inHours(start, end) {
      var p = parts(start, OWNER_TZ), win = HOURS[p.wd];
      if (!win) return false;
      var from = p.h * 60 + p.min;
      return from >= toMin(win[0]) && from + (end - start) / 60000 <= toMin(win[1]);
    }
    function bookable(start, mins) {
      var s = start.getTime(), e = s + mins * 60000;
      if (s < Date.now() + NOTICE) return false;
      if (BLOCKED.indexOf(ymd(parts(start, OWNER_TZ))) !== -1) return false;
      if (cal.mode === "live" && GC.mode === "available") {
        return cal.open.some(function (iv) { return s >= iv[0] && e <= iv[1]; });
      }
      if (!inHours(start, new Date(e))) return false;
      if (cal.mode === "live") {
        return !cal.busy.some(function (iv) { return s < iv[1] + BUFFER && e > iv[0] - BUFFER; });
      }
      return true;
    }
    function dayList() {
      var t = parts(new Date(), OWNER_TZ), out = [];
      for (var i = 0; i <= DAYS; i++) {
        var d = new Date(Date.UTC(t.y, t.m - 1, t.d + i));
        out.push({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), offset: i });
      }
      return out;
    }
    function slotsFor(day, len) {
      var out = [], seen = {};
      len = len || state.mins;
      for (var t = 0; t < 1440; t += STEP) {
        var start = zoned(day.y, day.m, day.d, Math.floor(t / 60), t % 60, OWNER_TZ);
        if (parts(start, OWNER_TZ).d !== day.d || seen[start.getTime()]) continue; // skipped/duplicated by a DST change
        seen[start.getTime()] = 1;
        if (bookable(start, len)) out.push(start);
      }
      return out;
    }

    /* --- Google Calendar (optional) --- */
    function parseEventTime(t) {
      if (!t) return null;
      if (t.dateTime) return new Date(t.dateTime).getTime();
      if (t.date) { var a = t.date.split("-"); return zoned(+a[0], +a[1], +a[2], 0, 0, OWNER_TZ).getTime(); }
      return null;
    }
    function loadCalendar() {
      if (!GC.calendarId || !GC.apiKey || !window.fetch) return;
      cal.mode = "loading";
      setStatus();
      var timeMin = new Date().toISOString(), timeMax = new Date(Date.now() + (DAYS + 2) * 86400000).toISOString();
      var base = "https://www.googleapis.com/calendar/v3/";
      var listEvents = function () {
        return fetch(base + "calendars/" + encodeURIComponent(GC.calendarId) + "/events?singleEvents=true&orderBy=startTime&maxResults=2500" +
          "&timeMin=" + encodeURIComponent(timeMin) + "&timeMax=" + encodeURIComponent(timeMax) + "&key=" + encodeURIComponent(GC.apiKey))
          .then(function (r) { if (!r.ok) throw new Error("events " + r.status); return r.json(); })
          .then(function (j) {
            return (j.items || []).filter(function (ev) { return ev.status !== "cancelled"; }).map(function (ev) {
              return { s: parseEventTime(ev.start), e: parseEventTime(ev.end), free: ev.transparency === "transparent" };
            }).filter(function (iv) { return iv.s && iv.e; });
          });
      };
      var job;
      if (GC.mode === "available") {
        job = listEvents().then(function (list) { cal.open = list.map(function (iv) { return [iv.s, iv.e]; }); });
      } else {
        job = fetch(base + "freeBusy?key=" + encodeURIComponent(GC.apiKey), {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timeMin: timeMin, timeMax: timeMax, items: [{ id: GC.calendarId }] })
        }).then(function (r) { if (!r.ok) throw new Error("freeBusy " + r.status); return r.json(); })
          .then(function (j) {
            var c = j.calendars && j.calendars[GC.calendarId];
            if (!c || (c.errors && c.errors.length)) throw new Error("freeBusy calendar error");
            cal.busy = (c.busy || []).map(function (b) { return [new Date(b.start).getTime(), new Date(b.end).getTime()]; });
          })
          .catch(function () { // some calendars only allow reading events directly
            return listEvents().then(function (list) {
              cal.busy = list.filter(function (iv) { return !iv.free; }).map(function (iv) { return [iv.s, iv.e]; });
            });
          });
      }
      job.then(function () { cal.mode = "live"; })
        .catch(function () { cal.mode = "fallback"; })
        .then(function () { setStatus(); renderPicker(); });
    }
    function setStatus() {
      var m = cal.mode;
      statusEl.setAttribute("data-mode", m);
      statusText.textContent = m === "live" ? "Live availability from our calendar" :
        m === "loading" ? "Checking live availability…" :
        m === "fallback" ? "Showing our usual hours. We'll confirm availability" : "Times based on our usual hours";
      loadingEl.hidden = m !== "loading";
      q('[name="Availability check"]').value = m === "live" ? "Checked against the live calendar" :
        m === "fallback" ? "Calendar could not be reached: usual hours only" : "Usual hours only (calendar not connected)";
    }

    /* --- the visitor's own time zone (only used for the grey "your time" labels) --- */
    var COMMON = ["America/Toronto", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Halifax", "America/St_Johns",
      "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Mexico_City", "America/Sao_Paulo",
      "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Istanbul", "Africa/Lagos", "Africa/Cairo", "Africa/Johannesburg",
      "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata", "Asia/Dhaka", "Asia/Bangkok", "Asia/Singapore", "Asia/Hong_Kong", "Asia/Shanghai",
      "Asia/Seoul", "Asia/Tokyo", "Australia/Perth", "Australia/Sydney", "Pacific/Auckland"];
    var detected = "";
    try { detected = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* ignore */ }
    var zones = COMMON.slice();
    if (detected && zones.indexOf(detected) === -1) zones.unshift(detected);
    state.tzSel = detected && zones.indexOf(detected) !== -1 ? detected : OWNER_TZ;
    function tzOptions() {
      tzSelect.innerHTML = zones.map(function (z) {
        return '<option value="' + z + '"' + (z === state.tzSel ? " selected" : "") + ">" + cityOf(z) + " (" + offsetLabel(z) + ")</option>";
      }).join("");
    }
    tzOptions();
    $$("[data-owner-zone]", form).forEach(function (el) { el.textContent = OWNER_LABEL; });

    /* --- step 2, phones: length chips (1 hour to start), a month and a list of times (in the instructor's zone) --- */
    q("[data-durations]").innerHTML = DURATIONS.map(function (m) {
      return '<button type="button" class="wz-len" data-mins="' + m + '" aria-pressed="' + (m === state.mins) + '" aria-label="' + durLabel(m) + '">' + (m < 60 ? m + " min" : m / 60 + " hr") + "</button>";
    }).join("");

    function renderPicker() { if (isWeek()) renderWeek(); else renderList(); }
    function renderList() {
      var days = dayList(), byKey = {}, firstOpen = null;
      days.forEach(function (d) {
        d.slots = slotsFor(d);
        byKey[dayKey(d)] = d;
        if (d.slots.length && !firstOpen) firstOpen = d;
      });
      if (!state.day || !byKey[state.day] || !byKey[state.day].slots.length) state.day = firstOpen ? dayKey(firstOpen) : null;
      var sel = state.day ? byKey[state.day] : days[0];
      if (!state.view) state.view = { y: sel.y, m: sel.m };
      var first = days[0], last = days[days.length - 1];
      var abbr = zoneAbbr(sel.slots && sel.slots[0] || new Date(), OWNER_TZ);

      // soonest available (up to 3)
      var soon = [];
      for (var i = 0; i < days.length && soon.length < 3; i++) {
        for (var k = 0; k < days[i].slots.length && soon.length < 3; k++) soon.push({ day: days[i], s: days[i].slots[k] });
      }
      soonBox.hidden = !soon.length;
      soonList.innerHTML = soon.map(function (x) {
        var label = x.day.offset === 0 ? "Today" : x.day.offset === 1 ? "Tomorrow" : fmt(OWNER_TZ, { weekday: "short" }).format(x.s);
        return '<button type="button" class="wz-soon" data-pick="' + x.s.toISOString() + '" data-day="' + dayKey(x.day) + '"><span>' + label +
          "</span><strong>" + timeStr(x.s, OWNER_TZ) + " " + zoneAbbr(x.s, OWNER_TZ) + "</strong>" +
          (differs(x.s) ? '<em class="t-local">' + localStr(x.s) + " your time</em>" : "") + "</button>";
      }).join("");

      // month grid
      var v = state.view, firstWd = new Date(Date.UTC(v.y, v.m - 1, 1)).getUTCDay(), nDays = new Date(Date.UTC(v.y, v.m, 0)).getUTCDate();
      monthEl.textContent = fmt("UTC", { month: "long", year: "numeric" }).format(new Date(Date.UTC(v.y, v.m - 1, 15)));
      var html = ["S", "M", "T", "W", "T", "F", "S"].map(function (w) { return '<span class="cal-wd" aria-hidden="true">' + w + "</span>"; }).join("");
      for (var b = 0; b < firstWd; b++) html += '<span class="cal-blank"></span>';
      for (var dnum = 1; dnum <= nDays; dnum++) {
        var key = v.y + "-" + v.m + "-" + dnum, d = byKey[key];
        var open = d && d.slots.length > 0, isSel = key === state.day, today = d && d.offset === 0;
        var label = fmt("UTC", { weekday: "long", month: "long", day: "numeric" }).format(new Date(Date.UTC(v.y, v.m - 1, dnum)));
        html += '<button type="button" class="cal-day' + (open ? " is-open" : "") + (isSel ? " is-selected" : "") + (today ? " is-today" : "") +
          '" data-day="' + key + '"' + (open ? "" : " disabled") + ' aria-label="' + label + (open ? ", " + d.slots.length + " times available" : ", unavailable") + '"' +
          (isSel ? ' aria-pressed="true"' : "") + ">" + dnum + "</button>";
      }
      grid.innerHTML = html;
      var vIdx = v.y * 12 + v.m, fIdx = first.y * 12 + first.m, lIdx = last.y * 12 + last.m;
      q("[data-cal-prev]").disabled = vIdx <= fIdx;
      q("[data-cal-next]").disabled = vIdx >= lIdx;

      // times for the selected day
      var dsel = state.day && byKey[state.day];
      timesEmpty.hidden = !!(dsel && dsel.slots.length);
      timesDay.textContent = dsel ? longDay(zoned(dsel.y, dsel.m, dsel.d, 12, 0, OWNER_TZ), OWNER_TZ) : "No days open right now";
      var anyDiff = dsel && dsel.slots.some(differs);
      legend.hidden = !anyDiff;
      if (anyDiff) legend.innerHTML = "<strong>" + abbr + "</strong> · <span>grey = your time (" + cityOf(viewer()) + ")</span>";
      if (state.slot && !(dsel && dsel.slots.some(function (s) { return s.toISOString() === state.slot; }))) state.slot = null;
      timesEl.innerHTML = dsel ? dsel.slots.map(function (s) {
        var iso = s.toISOString(), on = iso === state.slot;
        return '<button type="button" class="time" data-slot="' + iso + '"' + (on ? ' aria-pressed="true"' : "") +
          (differs(s) ? ' aria-label="' + timeStr(s, OWNER_TZ) + " " + zoneAbbr(s, OWNER_TZ) + ", " + localStr(s) + ' your time"' : "") + ">" +
          '<span class="t-main">' + timeStr(s, OWNER_TZ) + "</span>" + (differs(s) ? '<span class="t-local">' + localStr(s) + "</span>" : "") + "</button>";
      }).join("") : "";
      update();
    }

    /* --- step 2, bigger screens: a week calendar --- */
    function addDays(o, n) { var d = new Date(Date.UTC(o.y, o.m - 1, o.d + n)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
    function utc(o) { return new Date(Date.UTC(o.y, o.m - 1, o.d)); }
    function sunday(o) { return addDays(o, -utc(o).getUTCDay()); }
    function slotAt(key, t) { var a = key.split("-"); return zoned(+a[0], +a[1], +a[2], Math.floor(t / 60), t % 60, OWNER_TZ); }
    function minutesOf(date) { var p = parts(date, OWNER_TZ); return p.h * 60 + p.min; }
    function rowsPos(t) { return "calc(var(--row) * " + (t - wk.from) / STEP + ")"; }
    function rowsLen(mins) { return "calc(var(--row) * " + mins / STEP + ")"; }
    function hourStr(date, tz) { return fmt(tz, parts(date, tz).min ? { hour: "numeric", minute: "2-digit" } : { hour: "numeric" }).format(date); }
    // The longest allowed length, up to what they want, that fits from this start.
    function fit(start, want) {
      for (var i = LENS.length - 1; i >= 0; i--) if (LENS[i] <= want && bookable(start, LENS[i])) return LENS[i];
      return 0;
    }
    function renderWeek() {
      var days = dayList(), byKey = {}, firstOpen = null, from = 1440, to = 0;
      days.forEach(function (d) {
        d.cells = slotsFor(d, LENS[0]).map(function (s) { return { t: minutesOf(s), s: s }; });
        byKey[dayKey(d)] = d;
        d.cells.forEach(function (c) { from = Math.min(from, c.t); to = Math.max(to, c.t + LENS[0]); });
        if (d.cells.length && !firstOpen) firstOpen = d;
      });
      wk.from = firstOpen ? Math.floor(from / 60) * 60 : 540;
      wk.to = firstOpen ? Math.ceil(to / 60) * 60 : 1260;
      if (state.slot && !bookable(new Date(state.slot), state.mins)) state.slot = null;
      var lo = sunday(days[0]), hi = sunday(days[days.length - 1]);
      if (!state.week) state.week = sunday(firstOpen || days[0]);

      var todayKey = dayKey(days[0]), heads = "", cols = "", openCount = 0, mid = addDays(state.week, 3);
      var weekday = fmt("UTC", { weekday: "short" }), abbr = zoneAbbr(zoned(mid.y, mid.m, mid.d, 12, 0, OWNER_TZ), OWNER_TZ);
      for (var i = 0; i < 7; i++) {
        var o = addDays(state.week, i), key = dayKey(o), cells = byKey[key] ? byKey[key].cells : [];
        openCount += cells.length;
        heads += '<div class="wk-dh' + (key === todayKey ? " is-today" : "") + (cells.length ? "" : " is-off") + '"><span>' + weekday.format(utc(o)) + "</span><b>" + o.d + "</b></div>";
        var bands = "", buttons = "", run = null;
        cells.forEach(function (c, k) {
          if (!run) run = c.t;
          var nextC = cells[k + 1];
          if (!nextC || nextC.t !== c.t + STEP) {
            bands += '<span class="wk-band" style="top:' + rowsPos(run) + ";height:" + rowsLen(c.t + STEP - run) + '"></span>';
            run = null;
          }
          buttons += '<button type="button" class="wk-cell" tabindex="-1" data-t="' + c.t + '" style="top:' + rowsPos(c.t) + '" aria-label="' + longDay(c.s, OWNER_TZ) + ", " +
            timeStr(c.s, OWNER_TZ) + " " + zoneAbbr(c.s, OWNER_TZ) + (differs(c.s) ? ", " + localStr(c.s) + " your time" : "") + '"></button>';
        });
        cols += '<div class="wk-col" data-day="' + key + '">' + bands + buttons + "</div>";
      }
      wk.anyOpen = openCount > 0;

      // time labels down the side: Eastern, plus the visitor's own clock when it reads differently
      var local = differs(zoned(mid.y, mid.m, mid.d, 12, 0, OWNER_TZ)), ax1 = "", ax2 = "";
      for (var h = wk.from; h < wk.to; h += 60) {
        var inst = zoned(mid.y, mid.m, mid.d, h / 60, 0, OWNER_TZ);
        ax1 += '<span style="top:' + rowsPos(h) + '">' + hourStr(inst, OWNER_TZ) + "</span>";
        ax2 += '<span style="top:' + rowsPos(h) + '">' + hourStr(inst, viewer()) + "</span>";
      }
      weekEl.style.setProperty("--axes", local ? 2 : 1);
      weekEl.style.setProperty("--rows", (wk.to - wk.from) / STEP);
      weekEl.style.setProperty("--per-hour", 60 / STEP);
      weekEl.innerHTML = '<div class="wk-days"><div class="wk-corner">' + abbr + "</div>" + (local ? '<div class="wk-corner">Your time</div>' : "") + heads + "</div>" +
        '<div class="wk-body"><div class="wk-axis">' + ax1 + "</div>" + (local ? '<div class="wk-axis wk-axis--you" data-axis-you>' + ax2 + "</div>" : "") + cols + "</div>";
      wk.ghost = null;

      var end = addDays(state.week, 6), md = fmt("UTC", { month: "short", day: "numeric" });
      rangeEl.textContent = md.format(utc(state.week)) + " – " + (end.m === state.week.m ? end.d : md.format(utc(end)));
      q("[data-wk-prev]").disabled = utc(state.week) <= utc(lo);
      q("[data-wk-next]").disabled = utc(state.week) >= utc(hi);
      placeSel();
      var chosen = state.slot && q('.wk-col[data-day="' + state.day + '"] .wk-cell[data-t="' + minutesOf(new Date(state.slot)) + '"]');
      rove(chosen || q(".wk-cell"));
      update();
    }
    function rove(cell) { // one Tab stop for the whole calendar; arrow keys move inside it
      $$('.wk-cell[tabindex="0"]', weekEl).forEach(function (c) { c.tabIndex = -1; });
      if (cell) cell.tabIndex = 0;
    }
    function placeSel() {
      var sel = q(".wk-sel"), col = state.slot && q('.wk-col[data-day="' + state.day + '"]');
      if (!col) { if (sel) sel.remove(); return; }
      if (!sel) {
        sel = document.createElement("div");
        sel.className = "wk-sel";
        sel.innerHTML = '<strong></strong><span class="wk-grip" title="Drag to change the length"></span>';
      }
      if (sel.parentNode !== col) col.appendChild(sel);
      var s = new Date(state.slot), e = new Date(s.getTime() + state.mins * 60000);
      sel.style.top = rowsPos(minutesOf(s));
      sel.style.height = rowsLen(state.mins);
      sel.classList.toggle("is-short", state.mins <= STEP);
      sel.firstChild.textContent = state.mins <= STEP ? timeStr(s, OWNER_TZ) : timeStr(s, OWNER_TZ) + " – " + timeStr(e, OWNER_TZ);
    }
    function pick(key, t, mins) {
      state.day = key;
      state.slot = slotAt(key, t).toISOString();
      state.mins = mins;
      var a = key.split("-");
      state.view = { y: +a[0], m: +a[1] };
      syncLens();
      placeSel();
      update();
    }
    function syncLens() {
      $$(".wz-len", form).forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-mins") === state.mins ? "true" : "false"); });
    }
    function hideGhost() { if (wk.ghost) wk.ghost.hidden = true; }

    // Mouse: press a time (1 hour), or press and drag up or down to choose the length.
    // Touch: tap a time (the page still scrolls), and drag the block's bottom edge to change the length.
    weekEl.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      var grip = e.target.closest(".wk-grip"), cell = e.target.closest(".wk-cell");
      if (grip && state.slot) {
        wk.drag = { grip: true, key: state.day, anchor: minutesOf(new Date(state.slot)), moved: false };
      } else if (cell && e.pointerType === "mouse") {
        var key = cell.parentNode.getAttribute("data-day"), t = +cell.getAttribute("data-t");
        wk.drag = { key: key, anchor: t, moved: false };
        pick(key, t, fit(slotAt(key, t), state.pref));
        rove(cell);
      } else {
        return;
      }
      wk.drag.last = wk.drag.grip ? null : wk.drag.anchor;
      hideGhost();
      weekEl.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    weekEl.addEventListener("pointermove", function (e) {
      var d = wk.drag;
      if (!d) {
        var c = e.pointerType === "mouse" && e.target.closest(".wk-cell");
        if (!c) { hideGhost(); return; }
        var ck = c.parentNode.getAttribute("data-day"), ct = +c.getAttribute("data-t"), start = slotAt(ck, ct);
        if (!wk.ghost) { wk.ghost = document.createElement("div"); wk.ghost.className = "wk-ghost"; }
        if (wk.ghost.parentNode !== c.parentNode) c.parentNode.appendChild(wk.ghost);
        wk.ghost.hidden = false;
        wk.ghost.style.top = rowsPos(ct);
        wk.ghost.style.height = rowsLen(fit(start, state.pref));
        wk.ghost.textContent = timeStr(start, OWNER_TZ);
        return;
      }
      var box = q('.wk-col[data-day="' + d.key + '"]').getBoundingClientRect(), rows = (wk.to - wk.from) / STEP;
      var row = Math.max(0, Math.min(rows - 1, Math.floor((e.clientY - box.top) / (box.height / rows)))), t = wk.from + row * STEP;
      if (t === d.last) return;
      d.last = t;
      d.moved = true;
      var down = d.grip || t >= d.anchor, want = Math.max(LENS[0], down ? t + STEP - d.anchor : d.anchor + STEP - t);
      for (var i = LENS.length - 1; i >= 0; i--) {
        var from = down ? d.anchor : d.anchor + STEP - LENS[i];
        if (LENS[i] <= want && bookable(slotAt(d.key, from), LENS[i])) { pick(d.key, from, LENS[i]); break; }
      }
    });
    function endDrag() {
      if (!wk.drag) return;
      if (wk.drag.moved) state.pref = state.mins;
      wk.drag = null;
      wk.skipClick = true; // the click that follows a press is already handled
      setTimeout(function () { wk.skipClick = false; }, 60);
    }
    weekEl.addEventListener("pointerup", endDrag);
    weekEl.addEventListener("pointercancel", endDrag);
    weekEl.addEventListener("pointerleave", hideGhost);
    weekEl.addEventListener("keydown", function (e) {
      var cell = e.target.closest(".wk-cell"), dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!cell || !dir) return;
      e.preventDefault();
      if (e.shiftKey && dir[1]) { // Shift + up / down: shorter / longer
        var len = LENS[LENS.indexOf(state.mins) + dir[1]];
        if (state.slot && len && bookable(new Date(state.slot), len)) { state.pref = len; pick(state.day, minutesOf(new Date(state.slot)), len); }
        return;
      }
      var t = +cell.getAttribute("data-t"), cols = $$(".wk-col", weekEl), c = cols.indexOf(cell.parentNode), next = null;
      if (dir[1]) next = $('.wk-cell[data-t="' + (t + dir[1] * STEP) + '"]', cols[c]);
      for (var k = c + dir[0]; dir[0] && !next && k >= 0 && k < cols.length; k += dir[0]) next = $('.wk-cell[data-t="' + t + '"]', cols[k]);
      if (next) { rove(next); next.focus(); }
    });

    /* --- left summary + hidden fields --- */
    function fact(name, text, empty, small) {
      var li = q('[data-fact="' + name + '"]'), span = li.querySelector("span");
      span.textContent = text;
      if (small) { var em = document.createElement("small"); em.className = "fact-local"; em.textContent = small; span.appendChild(em); }
      li.classList.toggle("is-empty", !!empty);
    }
    function joinList(a) { return a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
    function update() {
      var subj = state.subjects;
      fact("subject", subj.length ? subj.join(", ") : "Subjects", !subj.length);
      fact("duration", durLabel(state.mins));
      fact("tz", OWNER_LABEL);
      var student = "", owner = "";
      var hint = !wk.anyOpen ? "No open times this week" : window.matchMedia("(pointer: coarse)").matches ? "Tap a time" : "Click a time. Drag for longer.";
      pickWhen.textContent = hint;
      pickWhen.parentNode.classList.toggle("is-empty", !state.slot);
      pickLocal.textContent = "";
      pickLenWrap.hidden = !state.slot;
      nextBtn.disabled = !state.slot;
      if (state.slot) {
        var s = new Date(state.slot), e = new Date(s.getTime() + state.mins * 60000), diff = differs(s);
        owner = dayStr(s, OWNER_TZ) + ", " + timeStr(s, OWNER_TZ) + " – " + timeStr(e, OWNER_TZ) + " " + zoneAbbr(s, OWNER_TZ);
        student = dayStr(s, viewer()) + ", " + timeStr(s, viewer()) + " – " + timeStr(e, viewer()) + " " + zoneAbbr(s, viewer()) + " (" + viewer() + ")";
        var localRange = (sameDay(s) ? "" : dayStr(s, viewer()) + ", ") + timeStr(s, viewer()) + " – " + timeStr(e, viewer());
        fact("when", longDay(s, OWNER_TZ) + ", " + timeStr(s, OWNER_TZ) + " – " + timeStr(e, OWNER_TZ) + " " + zoneAbbr(s, OWNER_TZ), false,
          diff ? "= " + localRange + " your time (" + cityOf(viewer()) + ")" : "");
        pickWhen.textContent = owner;
        pickLocal.textContent = diff ? "= " + localRange + " your time (" + cityOf(viewer()) + ")" : "";
        pickLen.innerHTML = LENS.filter(function (m) { return bookable(s, m); }).map(function (m) {
          return '<option value="' + m + '"' + (m === state.mins ? " selected" : "") + ">" + durLabel(m) + "</option>";
        }).join("");
        var w = q("[data-success-when]");
        if (w) w.textContent = "You asked for " + longDay(s, OWNER_TZ) + ", " + timeStr(s, OWNER_TZ) + " – " + timeStr(e, OWNER_TZ) + " " + OWNER_LABEL +
          (diff ? " (" + localRange + " your time in " + cityOf(viewer()) + ")" : "") + (subj.length ? ", for " + joinList(subj) : "") + ".";
      } else {
        fact("when", "Day & time", true);
      }
      contBtn.disabled = !subj.length;
      contBtn.firstChild.nodeValue = subj.length > 1 ? "Continue with " + subj.length + " subjects " : "Continue ";
      q('[name="Subject area"]').value = subj.join(", ");
      q('[name="Duration"]').value = durLabel(state.mins);
      q('[name="Requested time (your time zone)"]').value = owner;
      q('[name="Requested time (student\'s time)"]').value = student;
      // Exact start/end for the Google Calendar event (not shown in the email).
      var t0 = state.slot ? new Date(state.slot) : null;
      q('[name="_start"]').value = t0 ? t0.toISOString() : "";
      q('[name="_end"]').value = t0 ? new Date(t0.getTime() + state.mins * 60000).toISOString() : "";
      q('[name="Student time zone"]').value = viewer();
      form.setAttribute("data-subject", "URGENT session request" + (subj.length ? " — " + subj.join(", ") : "") + (owner ? " — " + owner : ""));
    }

    /* --- step navigation --- */
    function go(n, focus) {
      state.step = n;
      steps.forEach(function (s) {
        var on = +s.getAttribute("data-step") === n;
        s.hidden = !on;
        s.classList.toggle("is-entering", on && !reduceMotion);
      });
      dots.forEach(function (d, i) { d.classList.toggle("is-done", i < n - 1); d.classList.toggle("is-current", i === n - 1); });
      form.setAttribute("data-step", n);
      backBtn.hidden = n === 1;
      countEl.textContent = "Step " + n + " of " + steps.length;
      if (n === 2) renderPicker();
      if (focus !== false) {
        var h = q('.wz-step[data-step="' + n + '"] h2');
        if (h) h.focus({ preventScroll: true });
        var top = form.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.6) window.scrollTo({ top: top + window.scrollY - 90, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }
    function syncTiles() {
      $$(".wz-tile", form).forEach(function (b) { b.setAttribute("aria-pressed", state.subjects.indexOf(b.getAttribute("data-subject")) !== -1 ? "true" : "false"); });
    }

    form.addEventListener("click", function (e) {
      var t = e.target.closest("button");
      if (!t || !form.contains(t)) return;
      if (t.matches(".wz-tile")) {
        var sname = t.getAttribute("data-subject"), at = state.subjects.indexOf(sname);
        if (at === -1) state.subjects.push(sname); else state.subjects.splice(at, 1);
        syncTiles();
        update();
      } else if (t.matches("[data-continue]")) {
        if (state.subjects.length) go(2);
      } else if (t.matches(".wz-len")) {
        state.pref = state.mins = +t.getAttribute("data-mins");
        syncLens();
        renderPicker();
      } else if (t.matches(".cal-day")) {
        state.day = t.getAttribute("data-day");
        state.slot = null;
        renderPicker();
        if (q("[data-times] .time") && window.innerWidth < 860) q(".times").scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      } else if (t.matches(".time")) {
        state.slot = t.getAttribute("data-slot");
        renderPicker();
        setTimeout(function () { go(3); }, reduceMotion ? 0 : 160);
      } else if (t.matches(".wk-cell")) {
        if (wk.skipClick) return;
        var ck = t.parentNode.getAttribute("data-day"), ct = +t.getAttribute("data-t");
        pick(ck, ct, fit(slotAt(ck, ct), state.pref));
        rove(t);
      } else if (t.matches("[data-wk-prev], [data-wk-next]")) {
        state.week = addDays(state.week, t.matches("[data-wk-next]") ? 7 : -7);
        renderPicker();
      } else if (t.matches(".wz-soon")) {
        state.day = t.getAttribute("data-day");
        state.slot = t.getAttribute("data-pick");
        var a = state.day.split("-");
        state.view = { y: +a[0], m: +a[1] };
        renderPicker();
        go(3);
      } else if (t.matches("[data-next]")) {
        go(3);
      } else if (t.matches("[data-back]")) {
        go(Math.max(1, state.step - 1));
      } else if (t.matches("[data-cal-prev], [data-cal-next]")) {
        var dir = t.matches("[data-cal-next]") ? 1 : -1, idx = state.view.y * 12 + (state.view.m - 1) + dir;
        state.view = { y: Math.floor(idx / 12), m: idx % 12 + 1 };
        renderPicker();
      }
    });
    tzSelect.addEventListener("change", function () { state.tzSel = viewer(); renderPicker(); });
    pickLen.addEventListener("change", function () {
      state.pref = +pickLen.value;
      pick(state.day, minutesOf(new Date(state.slot)), state.pref);
    });
    form.addEventListener("input", function () { update(); });

    // Never send without subjects and a time (e.g. Enter pressed early).
    form.parentNode.addEventListener("submit", function (e) {
      if (e.target !== form) return;
      var missing = !state.subjects.length ? 1 : !state.slot ? 2 : 0;
      if (missing) { e.preventDefault(); e.stopPropagation(); go(missing); }
    }, true);

    // ?subject=Physics (or Physics,Mathematics) preselects subjects
    var pre = (new URLSearchParams(location.search).get("subject") || "").toLowerCase().split(",").map(function (s) { return s.trim(); });
    $$(".wz-tile", form).forEach(function (b) {
      if (pre.indexOf(b.getAttribute("data-subject").toLowerCase()) !== -1) state.subjects.push(b.getAttribute("data-subject"));
    });
    function setView() {
      form.setAttribute("data-view", isWeek() ? "week" : "list");
      if (state.step === 2) renderPicker();
    }
    weekMQ.addEventListener("change", setView);
    setView();
    syncTiles();
    setStatus();
    update();
    go(1, false);
    loadCalendar();
    // Keep it honest as time passes (times inside the notice window disappear).
    setInterval(function () {
      if (state.step === 2 && !wk.drag && !weekEl.contains(document.activeElement)) renderPicker();
    }, 60000);
  });

  /* ---------- Lesson video: plays muted when in view, chapters, sound ---------- */
  $$("[data-lv]").forEach(function (lv) {
    var v = $(".lv-video", lv);
    if (!v) return;
    var bigPlay = $(".lv-play", lv), toggle = $(".lv-toggle", lv), sound = $(".lv-sound", lv);
    var track = $(".lv-track", lv), fill = $(".lv-fill", lv);
    var chaps = $$(".lv-chapters button", lv);
    var times = chaps.map(function (b) { return parseFloat(b.getAttribute("data-t")) || 0; });
    var conn = navigator.connection;
    var auto = !reduceMotion && !(conn && conn.saveData);
    var userPaused = false, resume = false, cur = -1, raf = 0;
    v.muted = true;

    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    var fmtT = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };
    var update = function () {
      var d = v.duration || 0, t = v.currentTime || 0;
      fill.style.transform = "scaleX(" + (d ? Math.min(1, t / d) : 0) + ")";
      track.setAttribute("aria-valuenow", String(Math.round(t)));
      track.setAttribute("aria-valuetext", fmtT(t) + " of " + fmtT(d));
      var k = 0;
      for (var i = 0; i < times.length; i++) if (t >= times[i] - 0.05) k = i;
      if (k !== cur) {
        cur = k;
        chaps.forEach(function (b, i) {
          b.classList.toggle("is-on", i === k);
          if (i === k) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
        });
      }
    };
    var loop = function () { update(); raf = v.paused ? 0 : requestAnimationFrame(loop); };
    var setPlaying = function (on) {
      lv.classList.toggle("is-playing", on);
      toggle.setAttribute("aria-label", on ? "Pause video" : "Play video");
      if (on && !raf) raf = requestAnimationFrame(loop);
    };
    v.addEventListener("play", function () { setPlaying(true); });
    v.addEventListener("pause", function () { setPlaying(false); });
    v.addEventListener("timeupdate", update);

    var userToggle = function () {
      if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); }
    };
    v.addEventListener("click", userToggle);
    bigPlay.addEventListener("click", userToggle);
    toggle.addEventListener("click", userToggle);
    var unmute = $(".lv-unmute", lv);
    var setMuted = function (m) {
      v.muted = m;
      lv.classList.toggle("is-muted", m);
      sound.setAttribute("aria-pressed", String(!m));
      sound.setAttribute("aria-label", m ? "Turn sound on" : "Turn sound off");
      if (!m && v.paused) { userPaused = false; play(); }
    };
    sound.addEventListener("click", function () { setMuted(!v.muted); });
    if (unmute) unmute.addEventListener("click", function () { setMuted(false); });
    lv.classList.add("is-muted");

    var addTicks = function () {
      if (!v.duration || $(".lv-tick", track)) return;
      times.forEach(function (t, i) {
        if (!i || t >= v.duration) return;
        var s = document.createElement("span");
        s.className = "lv-tick";
        s.style.left = (t / v.duration * 100) + "%";
        track.appendChild(s);
      });
      track.setAttribute("aria-valuemax", String(Math.round(v.duration)));
      update();
    };
    v.addEventListener("loadedmetadata", addTicks);
    if (v.readyState >= 1) addTicks();

    var seekTo = function (t) {
      var d = v.duration || 0;
      v.currentTime = Math.max(0, d ? Math.min(t, d - 0.1) : t);
      update();
    };
    var atPointer = function (e) {
      var r = track.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (v.duration || 0);
    };
    var dragging = false;
    track.addEventListener("pointerdown", function (e) {
      dragging = true;
      if (track.setPointerCapture) track.setPointerCapture(e.pointerId);
      seekTo(atPointer(e));
    });
    track.addEventListener("pointermove", function (e) { if (dragging) seekTo(atPointer(e)); });
    var stopDrag = function () { dragging = false; };
    track.addEventListener("pointerup", stopDrag);
    track.addEventListener("pointercancel", stopDrag);
    track.addEventListener("keydown", function (e) {
      var step = e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0;
      if (e.key === "Home") { e.preventDefault(); seekTo(0); }
      else if (e.key === "End") { e.preventDefault(); seekTo(v.duration || 0); }
      else if (step) { e.preventDefault(); seekTo((v.currentTime || 0) + step); }
    });
    chaps.forEach(function (b, i) {
      b.addEventListener("click", function () { seekTo(times[i]); userPaused = false; play(); });
    });

    if (hasIO) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var visible = en.isIntersecting && en.intersectionRatio >= 0.45;
          if (visible) {
            if (resume || (auto && !userPaused)) play();
            resume = false;
          } else if (!v.paused) {
            resume = true;
            v.pause();
          }
        });
      }, { threshold: [0, 0.45, 0.6] }).observe(v);
    }
    update();
  });
})();
