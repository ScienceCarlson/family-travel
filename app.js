(function () {
  "use strict";
  var LS_KEY = "carlson-travel-key";
  var THEME_KEY = "carlson-travel-theme";
  var secrets = null;
  var state = { tab: "heads", kind: "all", day: "all", tag: "all", preset: "bb", picked: PRESETS[1].picks.slice() };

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
      select("tag", "Show stops for", [["all", "Everyone"], ["Hamilton", "Hamilton"], ["Battles", "Battles (Alex)"], ["Women's rights & art", "Women's rights & art (Cece)"], ["Fun for all", "Fun for all"]], state.tag) + "</div></section>" +
      "<section><h2>Stops <span class=\"muted\">· " + state.picked.length + " picked</span></h2><div class=\"stops\">" +
      shown.map(function (s) {
        var on = state.picked.indexOf(s.id) >= 0;
        var len = s.days >= 1 ? s.days + (s.days === 1 ? " day" : " days") : s.days === 0.5 ? "half day" : "quick stop";
        return '<div class="stop' + (on ? " on" : "") + '"><label class="switch"><input type="checkbox" data-stop="' + s.id + '"' + (on ? " checked" : "") + '><span class="knob"></span><span class="sname">' + esc(s.name) + '</span></label><p class="detail">' + esc(s.tags.join(" · ")) + " · " + len + ". " + esc(s.what) + ". " + link(s.href, "More") + "</p></div>";
      }).join("") + "</div></section>" +
      (plan.days.length ? "<section><h2>Your rough plan · about " + plan.days.length + ' days</h2><p class="caption">About ' + Math.round(plan.driveTotal) + " hours of driving in all. Drive times are straight-line estimates, before traffic and stops.</p>" +
        rows(plan.days.map(function (d, i) { return { lead: "Day " + (i + 1), title: d.stops.length ? d.stops.join("  +  ") : "Driving day", detail: (d.drive.length ? "Drive " + d.drive.join(", then ") + " · " : "") + "Sleep in " + d.sleep }; })) + "</section>" : "");
  }

  function render() {
    renderLock();
    document.querySelectorAll(".tabs button").forEach(function (b) { var on = b.getAttribute("data-tab") === state.tab; b.className = on ? "on" : ""; b.setAttribute("aria-selected", on); });
    var v = state.tab === "heads" ? viewHeads() : state.tab === "perks" ? viewPerks() : state.tab === "hawaii" ? viewHawaii() : viewEast();
    $("view").innerHTML = v;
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
      if (n === "preset") { state.preset = v; var p = PRESETS.find(function (x) { return x.id === v; }); if (p) state.picked = p.picks.slice(); }
      else state[n] = v;
      render();
    } else if (el.matches("[data-stop]")) {
      var id = el.getAttribute("data-stop"); state.preset = "custom";
      if (el.checked) { var set = state.picked.concat([id]); state.picked = STOPS.filter(function (s) { return set.indexOf(s.id) >= 0; }).map(function (s) { return s.id; }); }
      else state.picked = state.picked.filter(function (x) { return x !== id; });
      render();
    }
  });

  var h = (location.hash || "").slice(1); if (["heads", "perks", "hawaii", "east"].indexOf(h) >= 0) state.tab = h;
  $("credits").textContent = CREDITS;
  render();
  tryRemembered();
})();
