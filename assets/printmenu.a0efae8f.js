/* THE PRINT MENU WINDOW (Michael, 2026-12-21). Spec: specs/print-menu.md.
 *
 * > "i don't like the page of 'build stack' before printing ... i don't need to
 * > see that unless it renders a page preview in the site before print"
 *
 * The header printer icon now opens ONE small window over the page:
 *
 *   Print this page          window.print(); the page on screen IS the preview
 *   This page is in          every binder whose pages include this one
 *   All binders              filterable; programs with `export: [packet]` too
 *   Pick pages by hand       the old stack builder (printcompose.js), demoted
 *   Print settings           the original printctl panel, unchanged
 *
 * Choosing a binder goes STRAIGHT to the composer's in-site preview
 * (drPrintCompose.show): cover, contents, every page, and the bar with Print /
 * Edit pages / Exit / Copy text. The stack screen appears only from "Edit pages"
 * or "Pick pages by hand".
 *
 * HOW IT TAKES OVER THE ICON WITHOUT EDITING printctl.js (21 KB, at the read
 * ceiling): a CAPTURE-phase click listener on document swallows clicks on
 * `.dr-printctl__trigger` before printctl's own handler sees them. "Print
 * settings" re-clicks the trigger with `pass` set, so printctl opens its panel
 * exactly as before.
 *
 * Data: `binders.json` (docrender/binder.py). Missing file = the binder rows say
 * so, and this page / pick pages / settings still work.
 */
(function () {
  "use strict";
  if (window.drPrintMenu) return;

  var ASSET = (document.currentScript && document.currentScript.src) || "";
  var BASE = ASSET.indexOf("/assets/") > 0
    ? ASSET.slice(0, ASSET.lastIndexOf("/assets/") + 1)
    : new URL("./", location.href).href;
  var TRIGGER = ".dr-printctl__trigger";

  var pass = false, win = null, mineEl, listEl, filterEl, statusEl, BINDERS = null;

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") el.textContent = attrs[k]; else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function button(cls, text, fn) {
    var b = h("button", { type: "button", "class": cls, text: text });
    b.addEventListener("click", fn);
    return b;
  }
  function status(t) { if (statusEl) statusEl.textContent = t || ""; }

  function here() {
    var p = location.href.split("#")[0].split("?")[0];
    return p.indexOf(BASE) === 0 ? p.slice(BASE.length).replace(/index\.html$/, "") : "";
  }
  function locs(b) {
    return (b.pages || []).filter(function (p) { return p && typeof p.loc === "string"; })
      .map(function (p) { return p.loc; });
  }
  function load() {
    if (BINDERS) return Promise.resolve(BINDERS);
    return fetch(BASE + "binders.json", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { BINDERS = Array.isArray(j.binders) ? j.binders : []; return BINDERS; },
        function () { BINDERS = []; return BINDERS; });
  }

  function go(b) {
    var c = window.drPrintCompose;
    if (!c || !c.show) { status("The packet builder did not load on this page."); return; }
    var title = b.title || b.id || "Print packet";
    status("Building " + title + "\u2026");
    c.show(locs(b), title).then(close, function (e) { status("Could not build: " + (e.message || e)); });
  }
  function row(b) {
    var n = locs(b).length;
    var r = h("button", { type: "button", "class": "dr-printmenu__row" }, [
      h("span", { "class": "dr-printmenu__rtitle", text: b.title || b.id }),
      h("small", { text: (b.kind === "program" ? "program \u00b7 " : "") + n + (n === 1 ? " page" : " pages") })
    ]);
    r.disabled = !n;
    r.addEventListener("click", function () { go(b); });
    return r;
  }
  function draw() {
    var me = here(), q = (filterEl.value || "").toLowerCase().trim();
    mineEl.textContent = "";
    listEl.textContent = "";
    if (!BINDERS.length) {
      listEl.appendChild(h("p", { "class": "dr-printmenu__empty", text: "This site lists no binders." }));
      return;
    }
    var mine = BINDERS.filter(function (b) { return me && locs(b).indexOf(me) >= 0; });
    mine.forEach(function (b) { mineEl.appendChild(row(b)); });
    if (!mine.length) mineEl.appendChild(h("p", { "class": "dr-printmenu__empty", text: "This page is in no binder." }));
    BINDERS.filter(function (b) {
      return !q || String(b.title || b.id).toLowerCase().indexOf(q) >= 0;
    }).forEach(function (b) { listEl.appendChild(row(b)); });
    if (!listEl.children.length) listEl.appendChild(h("p", { "class": "dr-printmenu__empty", text: "No binders match." }));
  }

  function settings() {
    var t = document.querySelector(TRIGGER);
    close();
    if (!t) return;
    pass = true;
    try { t.click(); } finally { pass = false; }
  }

  function build() {
    filterEl = h("input", { type: "search", "class": "dr-printmenu__filter", placeholder: "Find a binder", "aria-label": "Find a binder" });
    filterEl.addEventListener("input", draw);
    mineEl = h("div", { "class": "dr-printmenu__group" });
    listEl = h("div", { "class": "dr-printmenu__group dr-printmenu__group--all" });
    statusEl = h("p", { "class": "dr-printmenu__status", "aria-live": "polite" });
    var x = button("dr-printmenu__close", "\u00d7", close);
    x.setAttribute("aria-label", "Close");
    win = h("div", { "class": "dr-printmenu", role: "dialog", "aria-modal": "true", "aria-label": "Print", hidden: "" }, [
      h("div", { "class": "dr-printmenu__win" }, [
        h("header", { "class": "dr-printmenu__head" }, [h("span", { text: "Print" }), x]),
        h("div", { "class": "dr-printmenu__top" }, [
          button("dr-printmenu__btn", "Print this page", function () { close(); window.print(); }),
          button("dr-printmenu__btn dr-printmenu__btn--quiet", "Print settings", settings)
        ]),
        h("span", { "class": "dr-printmenu__label", text: "This page is in" }), mineEl,
        h("span", { "class": "dr-printmenu__label", text: "All binders" }), filterEl, listEl,
        h("footer", { "class": "dr-printmenu__foot" }, [
          statusEl,
          button("dr-printmenu__link", "Pick pages by hand\u2026", function () {
            close();
            if (window.drPrintCompose) window.drPrintCompose.open();
          })
        ])
      ])
    ]);
    win.addEventListener("click", function (e) { if (e.target === win) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && win && !win.hidden) close(); });
    document.body.appendChild(win);
  }

  function open() {
    if (!win) build();
    win.hidden = false;
    status("");
    document.documentElement.classList.add("dr-printmenu-lock");
    load().then(draw);
  }
  function close() {
    if (!win) return;
    win.hidden = true;
    document.documentElement.classList.remove("dr-printmenu-lock");
  }

  // Take over the printer icon. Capture phase: runs before printctl's handler.
  document.addEventListener("click", function (e) {
    if (pass) return;
    var t = e.target && e.target.closest ? e.target.closest(TRIGGER) : null;
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open();
  }, true);

  // The preview bar gets "Settings" too: margins and the footer note live where
  // the document already exists (Michael: nothing stands before the preview).
  function addSettings() {
    var act = document.querySelector(".dr-compose-bar__act");
    if (!act || act.querySelector(".dr-printmenu__set")) return;
    var s = h("button", { type: "button", "class": "dr-compose__btn dr-compose__btn--quiet dr-printmenu__set", text: "Settings" });
    s.addEventListener("click", settings);
    act.insertBefore(s, act.firstChild);
  }
  new MutationObserver(addSettings).observe(document.documentElement, { childList: true, subtree: true });

  window.drPrintMenu = { open: open, close: close };
})();
