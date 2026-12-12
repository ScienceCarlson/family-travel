(function () {
  "use strict";
  var LS_KEY = "carlson-travel-key";
  var THEME_KEY = "carlson-travel-theme";
  var secrets = null;
  var state = { fit: "all", tab: "heads", kind: "all", day: "all", tag: "all", preset: "bb", picked: withMust(PRESETS[1].picks) };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // Escape text, then turn [[key]] tokens into private slots.
  function t(s) {
    return esc(s).replace(/\[\[([a-z_]+)\]\]/g, function (_, k) {
      if (secrets && secrets[k] != null) return '<span class="priv open">' + esc(secrets[k]) + "</span>";
      return '<span class="priv" title="Unlock to see">🔒 locked</span>';
    });
  }
  function link(href, text) { return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + text + "</a>"; }
  var $ = function (id) { return document.getElementById(id); };

  // ---------- crypto ----------
  function b64u(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function ub64(u) { var s = ""; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  var encPromise = null;
  function getEnc() { if (!encPromise) encPromise = fetch("private.enc.json", { cache: "no-store" }).then(function (r) { return r.json(); }); return encPromise; }
  async function deriveKey(pw, enc) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: b64u(enc.salt), iterations: enc.iterations }, base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  }
  async function decryptWith(key, enc) {
    var pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64u(enc.iv) }, key, b64u(enc.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  async function unlock() {
    var pw = $("pw").value; if (!pw) { $("lockmsg").textContent = "Enter the password."; return; }
    $("lockmsg").textContent = "Unlocking…";
    try {
      var enc = await getEnc();
      var key = await deriveKey(pw, enc);
      secrets = await decryptWith(key, enc);
      if ($("remember").checked) {
        var raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
        try { localStorage.setItem(LS_KEY, JSON.stringify({ salt: enc.salt, k: ub64(raw) })); } catch (e) {}
      }
      $("pw").value = "";
      $("lockmsg").textContent = "";
      render();
    } catch (e) { $("lockmsg").textContent = "That password didn't work."; }
  }
  async function tryRemembered() {
    var saved; try { saved = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (e) { saved = null; }
    if (!saved) return;
    try {
      var enc = await getEnc();
      if (saved.salt !== enc.salt) { localStorage.removeItem(LS_KEY); return; }
      var key = await crypto.subtle.importKey("raw", b64u(saved.k), { name: "AES-GCM" }, false, ["decrypt"]);
      secrets = await decryptWith(key, enc);
      render();
    } catch (e) { try { localStorage.removeItem(LS_KEY); } catch (x) {} }
  }
  function lock() { secrets = null; try { localStorage.removeItem(LS_KEY); } catch (e) {} render(); }

  function renderLock() {
    var el = $("lockbar");
    if (secrets) {
      el.innerHTML = '<span class="lockstate">🔓 Private details unlocked</span><button id="lockbtn" class="btn quiet" type="button">Lock</button>';
      $("lockbtn").onclick = lock;
    } else {
      el.innerHTML = '<span class="lockstate">🔒 Rewards numbers, codes and confirmations are locked</span>' +
        '<span class="lockform"><input id="pw" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password">' +
        '<button id="unlockbtn" class="btn" type="button">Unlock private details</button>' +
        '<label class="chk"><input id="remember" type="checkbox"> Remember on this device</label></span><span id="lockmsg" class="muted" role="status"></span>';
      $("unlockbtn").onclick = unlock;
      $("pw").addEventListener("keydown", function (e) { if (e.key === "Enter") unlock(); });
    }
  }

  // ---------- road trip plan ----------
  function driveHours(a, b) {
    var R = 3959, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.pow(Math.sin(dLon / 2), 2);
    return (2 * R * Math.asin(Math.sqrt(h)) * 1.2) / 55;
  }
  function fmtH(h) { return h < 1 ? "~" + Math.max(15, Math.round((h * 60) / 15) * 15) + " min" : "~" + Math.round(h * 2) / 2 + " hr"; }
  function buildPlan(picks) {
    var days = [], cur = { drive: [], stops: [], sleep: "" }, used = 0, driveTotal = 0;
    function flush() { if (cur.drive.length || cur.stops.length) days.push(cur); cur = { drive: [], stops: [], sleep: cur.sleep }; used = 0; }
    picks.forEach(function (p, i) {
      if (i > 0) {
        var h = driveHours(picks[i - 1], p); driveTotal += h;
        var cost = h / 8, need = cost + (p.days <= 1 ? p.days : 0.3);
        if (used > 0 && used + need > 1.05) flush();
        cur.drive.push(picks[i - 1].name + " → " + p.name + " (" + fmtH(h) + ")"); used += cost;
      }
      if (p.days <= 1) {
        if (used + p.days > 1.15 && used > 0.3) flush();
        cur.stops.push(p.name + " · " + (p.days >= 1 ? "full day" : p.days >= 0.5 ? "half day" : "quick stop"));
        cur.sleep = p.name; used += p.days; if (used >= 0.95) flush();
      } else {
        var left = p.days; if (1 - used < 0.3) flush();
        while (left > 0.3) {
          var take = Math.min(left, 1 - used);
          cur.stops.push(p.name + " · " + (take >= 0.95 ? "full day" : "half day"));
          cur.sleep = p.name; used += take; left -= take; if (used >= 0.95) flush();
        }
      }
    });
    flush();
    return { days: days, driveTotal: driveTotal };
  }

  // ---------- maps ----------
  var map = null;
  function gmapsPlace(lat, lng) { return "https://www.google.com/maps/search/?api=1&query=" + lat + "," + lng; }
  function popupHtml(title, lines, lat, lng) {
    return '<div class="pop"><strong>' + esc(title) + "</strong>" + lines.filter(Boolean).map(function (l) { return "<div>" + l + "</div>"; }).join("") +
      '<div><a href="' + gmapsPlace(lat, lng) + '" target="_blank" rel="noopener">Open in Google Maps</a></div></div>';
  }
  function pinIcon(cls) { return L.divIcon({ className: "pin-wrap", html: '<span class="pin ' + cls + '"></span>', iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12] }); }
  function newMap() {
    if (map) { map.remove(); map = null; }
    var el = $("map"); if (!el) return null;
    if (typeof L === "undefined") { el.innerHTML = '<p class="muted" style="padding:16px">The map could not load. Check your connection.</p>'; return null; }
    map = L.map(el, { scrollWheelZoom: false, tap: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(map);
    return map;
  }
  function hawaiiPins() {
    var ids = state.day === "all" ? DAYS.map(function (d) { return d.id; }) : [state.day], out = [];
    ids.forEach(function (id) {
      var dl = DAYS.filter(function (d) { return d.id === id; })[0];
      (DAY_PINS[id] || []).forEach(function (pin) { var pl = PLACES[pin.p]; out.push({ pl: pl, pin: pin, day: dl ? dl.label : id }); });
    });
    // merge identical place+kind across days into one pin with several lines
    var merged = {};
    out.forEach(function (o) {
      var key = o.pin.p + "|" + o.pin.kind + "|" + (o.pin.name || "");
      if (!merged[key]) merged[key] = { pl: o.pl, kind: o.pin.kind, name: o.pin.name || o.pl.name, items: [] };
      merged[key].items.push({ day: o.day, when: o.pin.when, note: o.pin.note });
    });
    return Object.keys(merged).map(function (k) { return merged[k]; });
  }
  function drawHawaii() {
    var m = newMap(); if (!m) return;
    var pins = hawaiiPins(), pts = [];
    pins.forEach(function (p) {
      var lines = p.items.map(function (i) { return esc(i.day) + (i.when ? " · " + esc(i.when) : "") + (i.note ? '<br><span class="muted">' + esc(i.note) + "</span>" : ""); });
      lines.unshift('<span class="tag ' + p.kind + '">' + (p.kind === "booked" ? "Booked" : "Idea") + "</span>");
      var mk = L.marker([p.pl.lat, p.pl.lng], { icon: pinIcon(p.kind), title: p.name, zIndexOffset: p.kind === "booked" ? 500 : 0, keyboard: true }).addTo(m);
      mk.bindPopup(popupHtml(p.name, lines, p.pl.lat, p.pl.lng), { maxWidth: 260 });
      if (state.fit === "all" || state.fit === p.pl.isl) pts.push([p.pl.lat, p.pl.lng]);
    });
    if (!pts.length) pins.forEach(function (p) { pts.push([p.pl.lat, p.pl.lng]); });
    if (pts.length === 1) m.setView(pts[0], 14); else m.fitBounds(L.latLngBounds(pts), { padding: [34, 34], maxZoom: 15 });
    $("pincount").textContent = pins.filter(function (p) { return p.kind === "booked"; }).length + " booked and " + pins.filter(function (p) { return p.kind === "idea"; }).length + " idea pins shown";
  }
  function routeLinks(picks) {
    var chunks = [], i = 0, MAXPTS = 11; // origin + 9 waypoints + destination
    while (i < picks.length - 1) { var c = picks.slice(i, i + MAXPTS); chunks.push(c); i += MAXPTS - 1; }
    return chunks.map(function (c) {
      var ll = function (s) { return s.lat + "," + s.lon; };
      var u = "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + ll(c[0]) + "&destination=" + ll(c[c.length - 1]);
      if (c.length > 2) u += "&waypoints=" + c.slice(1, -1).map(ll).join("%7C");
      return { url: u, from: c[0], to: c[c.length - 1], n: c.length };
    });
  }
  function drawEast() {
    var m = newMap(); if (!m) return;
    var picked = state.picked, pts = [], line = [], visible = {};
    STOPS.forEach(function (s) {
      var on = picked.indexOf(s.id) >= 0, match = state.tag === "all" || s.tags.indexOf(state.tag) >= 0;
      if (!match && !on) return;
      visible[s.id] = 1;
      var lines = ['<span class="tag ' + (on ? "booked" : "idea") + '">' + (s.must ? "★ Must visit" : on ? "On your route" : "Not picked") + "</span>", esc(s.tags.join(" · ")), esc(s.what), '<span class="muted">Pin: ' + esc(s.site || s.name) + "</span>"];
      var mk = L.marker([s.lat, s.lon], { icon: pinIcon(s.must ? "must" : on ? "picked" : "dim"), title: s.name, zIndexOffset: on ? 500 : 0, keyboard: true, opacity: on ? 1 : 0.8 }).addTo(m);
      mk.bindPopup(popupHtml(s.name, lines, s.lat, s.lon), { maxWidth: 270 });
      pts.push([s.lat, s.lon]);
    });
    STOPS.forEach(function (s) { if (picked.indexOf(s.id) >= 0) line.push([s.lat, s.lon]); });
    if (line.length > 1) L.polyline(line, { color: "#0e7490", weight: 4, opacity: 0.85, dashArray: "8 8" }).addTo(m);
    var fit = pts;
    if (fit.length === 1) m.setView(fit[0], 9); else if (fit.length) m.fitBounds(L.latLngBounds(fit), { padding: [30, 30] });
  }
  function drawMap() {
    if (state.tab === "hawaii") { if ($("map")) drawHawaii(); }
    else if (state.tab === "east") { if ($("map")) drawEast(); }
    else if (map) { map.remove(); map = null; }
  }

  // ---------- views ----------
  function rows(list) {
    return '<ul class="rows">' + list.map(function (r) {
      var title = r.href ? link(r.href, t(r.title)) : t(r.title);
      var st = r.status ? '<span class="status ' + (r.status.tone || "neutral") + '">' + esc(r.status.label) + "</span>" : "";
      return '<li><div class="lead">' + (r.lead ? t(r.lead) : "") + '</div><div class="body"><div class="title">' + title + st + "</div>" + (r.detail ? '<div class="detail">' + t(r.detail) + "</div>" : "") + "</div></li>";
    }).join("") + "</ul>";
  }
  function seg(name, opts, val) {
    return '<div class="seg" role="tablist">' + opts.map(function (o) {
      return '<button type="button" role="tab" data-seg="' + name + '" data-val="' + esc(o[0]) + '" aria-selected="' + (o[0] === val) + '" class="' + (o[0] === val ? "on" : "") + '">' + esc(o[1]) + "</button>";
    }).join("") + "</div>";
  }
  function select(name, label, opts, val) {
    return '<label class="sel"><span>' + esc(label) + '</span><select data-sel="' + name + '">' + opts.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("") + "</select></label>";
  }
  function figure(src, alt, cap) { return '<figure><img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy"><figcaption>' + esc(cap) + "</figcaption></figure>"; }

  function hawaiiMapBlock() {
    if (state.day === "d21") return '<p class="muted mapnote">No map pins on Sunday: it is a flying day, Seattle to Minneapolis.</p>';
    return '<section class="mapsec"><h2>Map</h2>' + seg("fit", [["all", "Fit all"], ["oahu", "Oʻahu"], ["maui", "Maui"]], state.fit) +
      '<div id="map" class="map" role="region" aria-label="Map of this trip\'s pins"></div>' +
      '<div class="legend"><span><i class="pin booked inline"></i> Booked</span><span><i class="pin idea inline"></i> Idea</span><span id="pincount" class="muted"></span></div></section>';
  }
  function eastMapBlock() {
    var picks = STOPS.filter(function (s) { return state.picked.indexOf(s.id) >= 0; });
    var links = routeLinks(picks);
    var html = '<section class="mapsec"><h2>Map</h2><div id="map" class="map" role="region" aria-label="Map of road trip stops"></div>' +
      '<div class="legend"><span><i class="pin picked inline"></i> On your route</span><span><i class="pin dim inline"></i> Not picked</span><span><i class="pin must inline"></i> ★ Must visit (always included)</span><span class="muted">Dashed line: your picks, south to north</span></div>';
    if (links.length === 1) html += '<p>' + link(links[0].url, "Open whole route in Google Maps") + ' <span class="muted">(' + picks.length + " stops, driving)</span></p>";
    else if (links.length > 1) html += "<p>Google Maps takes about 9 stops between start and end, so this route is split into " + links.length + " links, each starting where the last ended:</p><ul class=\"routelinks\">" +
      links.map(function (l, i) { return "<li>" + link(l.url, "Part " + (i + 1) + ": " + esc(l.from.name) + " → " + esc(l.to.name)) + ' <span class="muted">(' + l.n + " stops)</span></li>"; }).join("") + "</ul>";
    else html += '<p class="muted">Pick at least two stops to get a route link.</p>';
    return html + "</section>";
  }
  function viewHeads() {
    return '<p class="intro">Everything flagged while building this, in the order to deal with it.</p>' + HEADSUP.map(function (g) {
      return '<section><h2>' + esc(g.group) + "</h2>" + rows(g.items.map(function (i) {
        return { lead: i.date || "", title: i.title, detail: i.detail, href: i.href, status: i.tone === "warn" ? { label: "Don't miss", tone: "warning" } : null };
      })) + "</section>";
    }).join("");
  }
  function viewPerks() {
    var progs = PROGRAMS.filter(function (p) { return state.kind === "all" || p.kind === state.kind; });
    return '<div class="callout"><strong>Before you book anything.</strong> Check, in this order: your Tesla perk for that brand (below), ' + link("https://www.perksatwork.com/", "Perks at Work") + ", " + link("https://www.costcotravel.com/Travel-Offers/Spotlight", "Costco Travel's weekly deals") + ", then the brand's own site. Add the right rewards number before you pay.</div>" +
      '<section><h2>Rewards numbers and perks</h2><p class="caption">Numbers from the Travel Rewards #s sheet, read Dec 12, 2026. Point balances aren\'t on here yet; we\'ll log in together and add them.</p>' +
      seg("kind", [["all", "All"], ["hotel", "Hotels"], ["air", "Airlines"], ["car", "Cars & rides"]], state.kind) +
      '<div class="tablewrap"><table><thead><tr><th>Program</th><th>Our number</th><th>Tesla perk</th><th>Worth knowing</th></tr></thead><tbody>' +
      progs.map(function (p) {
        return '<tr><th scope="row">' + esc(p.name) + '</th><td class="' + (p.name.indexOf("Alaska") === 0 ? "warn" : "") + '">' + t(p.number) + "</td><td>" + t(p.tesla) + "</td><td>" + t(p.tip || "—") + "</td></tr>";
      }).join("") + "</tbody></table></div></section>" +
      '<section><h2>Discount channels</h2><div class="grid2"><dl class="props">' +
      "<dt>Perks at Work</dt><dd>" + link("https://www.perksatwork.com/", "Tesla-linked login (in Adam's vault)") + "</dd><dt>Earn</dt><dd>WOWPoints, 100 = $1; about 5x on hotels and cars</dd><dt>Attractions</dt><dd>Tripster 30%, Tiqets 10%, Big Bus up to 25%, Carpe Diem Tours 20%</dd><dt>Checked Dec 9</dt><dd>Not cheaper than Hilton direct or the Tesla rate for Hawaii</dd></dl>" +
      '<dl class="props"><dt>Costco Travel</dt><dd>' + link("https://www.costcotravel.com/Travel-Offers/Spotlight", "Weekly deals page") + "</dd><dt>Best for</dt><dd>Hotel + car packages, often with a Costco shop card</dd><dt>Rental cars</dt><dd>Extra driver fee waived</dd><dt>Executive members</dt><dd>2% back on Costco Travel</dd></dl></div></section>" +
      "<section><h2>Tesla rate on Hilton</h2><p>On the " + link("https://www.hilton.com/en/preferred-rates/tesla/", "Tesla Hilton page") + ", enter " + t("[[tesla_email]]") + "; it applies the \"TESLA INC rate\" with no verification. It's leisure only, pay at the hotel, and usually free to cancel until about 3 days out. Honors early-book and sale rates sometimes beat it, so check both.</p></section>";
  }
  function viewHawaii() {
    var days = DAYS.filter(function (d) { return state.day === "all" || d.id === state.day; });
    return figure("img/waikiki.jpg", "Waikiki Beach curving toward Diamond Head", "Waikiki and Diamond Head") +
      '<div class="callout"><strong>Still to book.</strong> See the Heads up tab for every deadline, in order. Booked items come from the confirmation emails and the Hawaii trip doc; ideas are optional. All island times are HST.</div>' +
      select("day", "Show", [["all", "All 10 days"]].concat(DAYS.map(function (d) { return [d.id, d.label]; })), state.day) +
      hawaiiMapBlock() +
      days.map(function (d) {
        var kid = [];
        if (d.alex) kid.push({ lead: "For Alex", title: "Battle story", detail: d.alex });
        if (d.cece) kid.push({ lead: "For Cece", title: d.id === "d14" || d.id === "d18" ? "Good to know" : "Women & artists", detail: d.cece });
        return '<section class="day"><h2>' + esc(d.heading) + "</h2>" +
          rows(d.booked.concat(d.ideas.map(function (r) { return Object.assign({}, r, { status: r.status || { label: "Idea" } }); }))) +
          (kid.length ? '<div class="kids">' + rows(kid) + "</div>" : "") +
          (d.img ? figure(d.img.src, d.img.alt, d.img.caption) : "") + "</section>";
      }).join("") +
      '<section><h2>If something goes wrong</h2><dl class="props"><dt>Travel insurance</dt><dd>Travelex ' + t("[[travelex_policy]]") + ' · all 4 covered</dd><dt>Emergency (24/7)</dt><dd>Zurich Travel Assist <a href="tel:18005550870">800-555-0870</a></dd><dt>Claims</dt><dd><a href="tel:18005014781">800-501-4781</a> · within 90 days</dd></dl></section>';
  }
  function viewEast() {
    var picks = STOPS.filter(function (s) { return state.picked.indexOf(s.id) >= 0; });
    var plan = buildPlan(picks);
    var shown = STOPS.filter(function (s) { return state.tag === "all" || s.tags.indexOf(state.tag) >= 0; });
    return figure("img/gettysburg.jpg", "A cannon overlooking the fields at Gettysburg", "Gettysburg battlefield") +
      "<section><h2>Pick the stops you like</h2><p>Turn stops on or off and the rough plan below rebuilds itself, south to north. Pick what grabs you and the real itinerary, hotels and perks get built around it. One easy shape: fly into Charleston or DC, drive north, and fly home from New York or Boston.</p>" +
      '<div class="grid2">' + select("preset", "Start from a sample", PRESETS.map(function (p) { return [p.id, p.label]; }).concat([["custom", "My own picks"]]), state.preset) +
      select("tag", "Show stops for", [["all", "Everyone"], ["Hamilton", "Hamilton"], ["Battles", "Battles (Alex)"], ["Women's rights & art", "Women's rights & art (Cece)"], ["Fun for all", "Fun for all"], ["Authors", "Authors & literature"]], state.tag) + "</div></section>" +
      eastMapBlock() + "<section><h2>Stops <span class=\"muted\">· " + state.picked.length + " picked</span></h2><div class=\"stops\">" +
      shown.map(function (s) {
        var on = state.picked.indexOf(s.id) >= 0;
        var len = s.days >= 1 ? s.days + (s.days === 1 ? " day" : " days") : s.days === 0.5 ? "half day" : "quick stop";
        return '<div class="stop' + (on ? " on" : "") + '"><label class="switch"><input type="checkbox" data-stop="' + s.id + '"' + (on ? " checked" : "") + (s.must ? " disabled" : "") + '><span class="knob"></span><span class="sname">' + esc(s.name) + '</span>' + (s.must ? '<span class="mustbadge">★ Must visit</span>' : "") + '</label><p class="detail">' + esc(s.tags.join(" · ")) + " · " + len + ". " + esc(s.what) + ". " + link(s.href, "More") + "</p></div>";
      }).join("") + "</div></section>" +
      (plan.days.length ? "<section><h2>Your rough plan · about " + plan.days.length + ' days</h2><p class="caption">About ' + Math.round(plan.driveTotal) + " hours of driving in all. Drive times are straight-line estimates, before traffic and stops.</p>" +
        rows(plan.days.map(function (d, i) { return { lead: "Day " + (i + 1), title: d.stops.length ? d.stops.join("  +  ") : "Driving day", detail: (d.drive.length ? "Drive " + d.drive.join(", then ") + " · " : "") + "Sleep in " + d.sleep }; })) + "</section>" : "");
  }

  function render() {
    renderLock();
    document.querySelectorAll(".tabs button").forEach(function (b) { var on = b.getAttribute("data-tab") === state.tab; b.className = on ? "on" : ""; b.setAttribute("aria-selected", on); });
    var v = state.tab === "heads" ? viewHeads() : state.tab === "perks" ? viewPerks() : state.tab === "hawaii" ? viewHawaii() : viewEast();
    $("view").innerHTML = v;
    drawMap();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tab]");
    if (b) { state.tab = b.getAttribute("data-tab"); try { history.replaceState(null, "", "#" + state.tab); } catch (x) {} render(); window.scrollTo(0, 0); return; }
    var s = e.target.closest("[data-seg]");
    if (s) { state[s.getAttribute("data-seg")] = s.getAttribute("data-val"); render(); }
    if (e.target.closest("#themebtn")) { var cur = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); var nx = cur === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-theme", nx); try { localStorage.setItem(THEME_KEY, nx); } catch (x) {} }
  });
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (el.matches("[data-sel]")) {
      var n = el.getAttribute("data-sel"), v = el.value;
      if (n === "preset") { state.preset = v; var p = PRESETS.find(function (x) { return x.id === v; }); if (p) state.picked = withMust(p.picks); }
      else state[n] = v;
      render();
    } else if (el.matches("[data-stop]")) {
      var id = el.getAttribute("data-stop"); state.preset = "custom";
      if (el.checked) { var set = state.picked.concat([id]); state.picked = STOPS.filter(function (s) { return set.indexOf(s.id) >= 0; }).map(function (s) { return s.id; }); }
      else if (MUST.indexOf(id) < 0) state.picked = state.picked.filter(function (x) { return x !== id; });
      render();
    }
  });

  var h = (location.hash || "").slice(1); if (["heads", "perks", "hawaii", "east"].indexOf(h) >= 0) state.tab = h;
  $("credits").textContent = CREDITS;
  render();
  tryRemembered();
})();
