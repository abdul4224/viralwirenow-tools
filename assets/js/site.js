/* ViralWireNow UI wiring. Everything runs locally; no data leaves the device. */
(function () {
  "use strict";
  var T = window.VWNTools;
  function $(id) { return document.getElementById(id); }
  function val(id) { var el = $(id); return el ? el.value.trim() : ""; }
  function num(id) { var v = parseFloat(val(id)); return isFinite(v) ? v : NaN; }
  // Result/error pairs: result <-> err, result2 <-> err2. Showing one always
  // hides and clears the other, so a stale result never sits under an error
  // (and a stale error never sits above a fresh result) on any tool.
  function pairedId(id) {
    return id === "result2" ? "err2" : id === "err2" ? "result2" :
      id === "result" ? "err" : id === "err" ? "result" : null;
  }
  function hideResult(id) {
    var el = $(id); if (!el) return;
    el.classList.remove("show");
    var holder = el.querySelector ? el.querySelector("#qrHolder") : null;
    if (holder) { // QR result has fixed inner structure — clear contents, keep it
      holder.innerHTML = "";
      var payload = $("payloadOut"); if (payload) payload.textContent = "";
    } else el.innerHTML = "";
    // Number-to-words also mirrors its result into a readonly output field.
    if (document.body.getAttribute("data-tool") === "number-words") {
      var out = $("output"); if (out) out.value = "";
    }
  }
  function show(id, html) {
    var el = $(id); if (!el) return;
    var errId = pairedId(id);
    if (errId) err(errId, "");
    el.innerHTML = html; el.classList.add("show");
  }
  function err(id, msg) {
    var el = $(id); if (!el) return;
    el.textContent = msg || ""; el.classList.toggle("show", !!msg);
    if (msg) { var resId = pairedId(id); if (resId) hideResult(resId); }
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function copyBtn(textId) {
    var b = $(textId); if (!b) return;
    b.addEventListener("click", function () {
      var src = $(b.getAttribute("data-copy"));
      var text = src ? (src.value != null && src.tagName !== "DIV" ? src.value : src.textContent) : "";
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () {
        b.textContent = "Copied ✓"; setTimeout(function () { b.textContent = "Copy"; }, 1600);
      });
    });
  }
  ["copyBtn", "copyBtn2"].forEach(copyBtn);

  /* Homepage search + category filter */
  var search = $("toolSearch");
  if (search) {
    var cards = Array.prototype.slice.call(document.querySelectorAll("[data-tool-card]"));
    var activeCat = "All";
    function apply() {
      var q = search.value.toLowerCase().trim(), visible = 0;
      cards.forEach(function (c) {
        var ok = (activeCat === "All" || c.getAttribute("data-cat") === activeCat) &&
          (!q || c.getAttribute("data-search").indexOf(q) !== -1);
        c.style.display = ok ? "" : "none"; if (ok) visible++;
      });
      var none = $("noResults"); if (none) none.style.display = visible ? "none" : "block";
    }
    search.addEventListener("input", apply);
    document.querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeCat = btn.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
        apply();
      });
    });
  }

  var tool = document.body.getAttribute("data-tool");
  if (!tool || !T) return;

  if (tool === "cgpa") {
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var scale = val("scale"), mode = val("mode"), input = num("inputVal"), out;
      if (mode === "toPct") { out = T.cgpaToPercentage(input, scale);
        if (out == null) return err("err", "Enter a CGPA within the selected scale's range.");
        show("result", '<div class="big">' + out + '%</div><p>CGPA ' + input + " on the " +
          esc(T.CGPA_SCALES[scale].label) + " scale ≈ <strong>" + out + "%</strong>. " +
          "Institutions use different formulas — always confirm with your university/board.</p>");
      } else { out = T.percentageToCgpa(input, scale);
        if (out == null) return err("err", "Enter a percentage between 0 and 100.");
        show("result", '<div class="big">' + out + '</div><p>' + input + "% ≈ CGPA <strong>" + out +
          "</strong> on the " + esc(T.CGPA_SCALES[scale].label) + " scale (approximate).</p>");
      }
    });
    $("gpaBtn").addEventListener("click", function () {
      err("err2", "");
      var courses = [];
      document.querySelectorAll(".course-row").forEach(function (row) {
        var gp = parseFloat(row.querySelector(".gp").value), cr = parseFloat(row.querySelector(".cr").value);
        if (isFinite(gp) && isFinite(cr)) courses.push({ gradePoint: gp, credits: cr });
      });
      var r = T.gpaFromCourses(courses);
      if (!r) return err("err2", "Add at least one course with grade point and credit hours.");
      show("result2", '<div class="big">GPA ' + r.gpa + "</div><p>Across " + r.credits + " credit hours.</p>");
    });
  }

  if (tool === "marks") {
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var r = T.marksPercentage(num("obtained"), num("total"));
      if (!r) return err("err", "Obtained marks must be between 0 and the total marks.");
      show("result", '<div class="big">' + r.percentage + '%</div><p>Grade band: <strong>' + r.grade +
        "</strong> · Marks lost: " + r.lost + ". Grade bands vary by board — check yours.</p>");
    });
  }

  if (tool === "age") {
    var now = new Date(); // local date — toISOString() is UTC and can be a day behind
    var today = now.getFullYear() + "-" + ("0" + (now.getMonth() + 1)).slice(-2) +
      "-" + ("0" + now.getDate()).slice(-2);
    if ($("onDate") && !$("onDate").value) $("onDate").value = today;
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var r = T.ageCalc(val("dob"), val("onDate"));
      if (!r) return err("err", "Enter a valid date of birth that is not in the future.");
      show("result", '<div class="big">' + r.years + " years, " + r.months + " months, " + r.days + " days</div>" +
        '<div class="statgrid">' +
        '<div class="stat"><b>' + T.fmt(r.totalDays, 0) + "</b>Total days</div>" +
        '<div class="stat"><b>' + T.fmt(r.totalWeeks, 0) + "</b>Total weeks</div>" +
        '<div class="stat"><b>' + T.fmt(r.totalMonths, 0) + "</b>Total months</div>" +
        '<div class="stat"><b>' + r.daysToBirthday + "</b>Days to birthday</div></div>" +
        "<p>Born on a " + r.dayOfWeek + ". Next birthday: " + r.nextBirthday +
        " (turning " + r.turningAge + ").</p>");
    });
  }

  if (tool === "days") {
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var r = T.daysBetween(val("fromDate"), val("toDate"), $("includeEnd").checked);
      if (!r) return err("err", "Enter both dates.");
      show("result", '<div class="big">' + T.fmt(r.absDays, 0) + " days</div>" +
        '<div class="statgrid">' +
        '<div class="stat"><b>' + r.weeks + "</b>Weeks</div>" +
        '<div class="stat"><b>' + T.fmt(r.businessDays, 0) + "</b>Business days (Mon–Fri)</div>" +
        '<div class="stat"><b>' + T.fmt(r.weekendDays, 0) + "</b>Weekend days</div></div>" +
        "<p>Business days exclude Saturdays and Sundays; public holidays are not deducted.</p>");
    });
  }

  if (tool === "percentage") {
    var labels = { of: ["Percentage (%)", "Of number"], what: ["Number", "Of total number"],
      change: ["From (old value)", "To (new value)"], discount: ["Discount (%)", "Original price"] };
    function syncLabels() { var l = labels[val("mode")];
      $("labelA").textContent = l[0]; $("labelB").textContent = l[1]; }
    $("mode").addEventListener("change", syncLabels); syncLabels();
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var r = T.percentageCalc(val("mode"), num("a"), num("b"));
      if (!r) return err("err", "Enter valid numbers (the second value cannot be zero in this mode).");
      show("result", '<div class="big">' + esc(r.text) + "</div>");
    });
  }

  if (tool === "word-counter") {
    var ta = $("text");
    function update() {
      var s = T.wordStats(ta.value);
      $("stWords").textContent = T.fmt(s.words, 0);
      $("stChars").textContent = T.fmt(s.characters, 0);
      $("stCharsNo").textContent = T.fmt(s.charactersNoSpaces, 0);
      $("stSent").textContent = T.fmt(s.sentences, 0);
      $("stPara").textContent = T.fmt(s.paragraphs, 0);
      $("stRead").textContent = s.readingMinutes + " min";
      $("stSpeak").textContent = s.speakingMinutes + " min";
      $("stAvg").textContent = s.avgWordLength;
      $("topWords").innerHTML = s.topWords.length ?
        "<h3>Most used words</h3><div class=\"tablewrap\"><table><tr><th>Word</th><th>Count</th><th>Density</th></tr>" +
        s.topWords.map(function (w) { return "<tr><td>" + esc(w.word) + "</td><td>" + w.count +
          "</td><td>" + w.density + "%</td></tr>"; }).join("") + "</table></div>" : "";
    }
    ta.addEventListener("input", update); update();
  }

  if (tool === "case") {
    document.querySelectorAll("[data-case]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("output").value = T.caseConvert($("text").value, btn.getAttribute("data-case"));
      });
    });
  }

  if (tool === "password") {
    function gen() {
      var r = T.generatePassword({ length: parseInt(val("length"), 10) || 16,
        lower: $("optLower").checked, upper: $("optUpper").checked,
        digits: $("optDigits").checked, symbols: $("optSymbols").checked });
      $("output").value = r.password;
      $("strengthText").textContent = r.strength + " · about " + r.entropyBits + " bits of entropy";
      var pct = Math.min(100, r.entropyBits);
      var bar = $("strengthBar"); bar.style.width = pct + "%";
      bar.style.background = r.entropyBits < 40 ? "var(--err)" : r.entropyBits < 60 ? "var(--accent)" : "var(--ok)";
    }
    $("length").addEventListener("input", function () { $("lengthOut").textContent = val("length"); });
    $("genBtn").addEventListener("click", gen); gen();
    $("phraseBtn").addEventListener("click", function () {
      $("output").value = T.generatePassphrase(parseInt(val("words"), 10) || 4, "-");
      $("strengthText").textContent = "Passphrase — easier to remember, still hard to guess. Add it to a password manager.";
    });
  }

  if (tool === "emi") {
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var years = num("years"), months = Math.round(years * 12);
      var r = T.emiCalc(num("principal"), num("rate"), months);
      if (!r) return err("err", "Enter loan amount, interest rate and tenure.");
      var rows = r.schedule.map(function (s) { return "<tr><td>" + s.month + "</td><td>" +
        T.fmt(s.payment) + "</td><td>" + T.fmt(s.principal) + "</td><td>" + T.fmt(s.interest) +
        "</td><td>" + T.fmt(s.balance) + "</td></tr>"; }).join("");
      show("result", '<div class="big">Monthly EMI: ' + T.fmt(r.emi) + "</div>" +
        "<p>Total interest: <strong>" + T.fmt(r.totalInterest) + "</strong> · Total payment: <strong>" +
        T.fmt(r.totalPayment) + "</strong> over " + months + " months.</p>" +
        '<details><summary><strong>Full amortization schedule</strong></summary><div class="tablewrap"><table>' +
        "<tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr>" +
        rows + "</table></div></details>");
    });
  }

  if (tool === "number-words") {
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      var amount = num("amount"), system = val("system"), currency = val("currency");
      var words = T.amountInWords(amount, system, currency);
      if (!words) return err("err", "Enter a number (up to " + (system === "lakh" ? "9,999 crore" : "999 trillion") + ").");
      $("output").value = words;
      show("result", '<div class="big" style="font-size:1.3rem">' + esc(words) + "</div>");
    });
  }

  if (tool === "qr") {
    var typeSel = $("qrType");
    function syncType() {
      ["url", "wifi", "vcard", "text"].forEach(function (t) {
        var el = $("fields-" + t); if (el) el.style.display = t === typeSel.value ? "block" : "none";
      });
    }
    typeSel.addEventListener("change", syncType); syncType();
    var lastCanvas = null;
    $("genBtn").addEventListener("click", function () {
      err("err", "");
      var payload = "";
      if (typeSel.value === "url") { payload = val("qrUrl");
        if (payload && !/^https?:\/\//i.test(payload)) payload = "https://" + payload; }
      else if (typeSel.value === "wifi") payload = T.wifiPayload(val("ssid"), val("wifiPass"), val("wifiSec"), $("wifiHidden").checked);
      else if (typeSel.value === "vcard") payload = T.vcardPayload({ name: val("vcName"), phone: val("vcPhone"),
        email: val("vcEmail"), org: val("vcOrg"), url: val("vcUrl") });
      else payload = val("qrText");
      if (!payload || (typeSel.value === "wifi" && !val("ssid")) ||
          (typeSel.value === "vcard" && !val("vcName"))) {
        lastCanvas = null; // don't let Download serve the previous QR
        return err("err", "Fill in the required fields first.");
      }
      try {
        var qr = window.qrcode(0, "M"); qr.addData(payload); qr.make();
        var count = qr.getModuleCount(), size = parseInt(val("qrSize"), 10) || 512;
        var canvas = document.createElement("canvas");
        var scale = Math.max(1, Math.floor(size / (count + 8)));
        canvas.width = canvas.height = scale * (count + 8);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#000000";
        for (var r = 0; r < count; r++) for (var c = 0; c < count; c++)
          if (qr.isDark(r, c)) ctx.fillRect((c + 4) * scale, (r + 4) * scale, scale, scale);
        lastCanvas = canvas;
        err("err", "");
        var holder = $("qrHolder"); holder.innerHTML = ""; canvas.className = "qr";
        canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Generated QR code");
        holder.appendChild(canvas);
        $("result").classList.add("show");
        $("payloadOut").textContent = payload;
      } catch (e) { lastCanvas = null;
        err("err", "That content is too long for one QR code. Shorten it and try again."); }
    });
    $("dlBtn").addEventListener("click", function () {
      if (!lastCanvas) return;
      var a = document.createElement("a");
      a.download = "viralwirenow-qr.png"; a.href = lastCanvas.toDataURL("image/png"); a.click();
    });
  }

  if (tool === "image-compress") {
    var fileInput = $("file"), drop = $("drop"), img = null, fileName = "image";
    document.querySelectorAll("[data-target]").forEach(function (b) {
      b.addEventListener("click", function () { $("targetKb").value = b.getAttribute("data-target"); });
    });
    function loadFile(file) {
      if (!file || !/^image\//.test(file.type)) return err("err", "Choose an image file (JPG, PNG or WebP).");
      err("err", ""); hideResult("result"); // previous compression is stale for a new image
      fileName = file.name.replace(/\.[^.]+$/, "") || "image";
      var url = URL.createObjectURL(file), image = new Image();
      image.onload = function () { img = image;
        $("origInfo").textContent = "Original: " + image.naturalWidth + "×" + image.naturalHeight +
          " px · " + (file.size / 1024).toFixed(1) + " KB";
        var prev = $("preview"); prev.src = url; prev.style.display = "block";
      };
      image.src = url;
    }
    fileInput.addEventListener("change", function () { loadFile(fileInput.files[0]); });
    ["dragover", "dragleave", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault();
        drop.classList.toggle("over", ev === "dragover");
        if (ev === "drop" && e.dataTransfer.files.length) loadFile(e.dataTransfer.files[0]); });
    });
    function encode(canvas, type, quality) {
      return new Promise(function (res) { canvas.toBlob(res, type, quality); });
    }
    $("calcBtn").addEventListener("click", function () {
      err("err", "");
      if (!img) return err("err", "Choose an image first.");
      var targetBytes = (parseFloat(val("targetKb")) || 100) * 1024;
      var format = val("format"); // image/jpeg | image/webp
      var maxDim = parseInt(val("maxDim"), 10) || 0;
      var scale = maxDim && Math.max(img.naturalWidth, img.naturalHeight) > maxDim
        ? maxDim / Math.max(img.naturalWidth, img.naturalHeight) : 1;
      function attempt(s, done) {
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
        var ctx = canvas.getContext("2d");
        if (format === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var lo = 0.05, hi = 0.95, best = null, tries = 0;
        (function step() {
          var q = (lo + hi) / 2;
          encode(canvas, format, q).then(function (blob) {
            if (!blob) return done(null);
            if (blob.size <= targetBytes) { best = { blob: blob, quality: q, canvas: canvas }; lo = q; }
            else hi = q;
            if (++tries < 9) step();
            else if (best) done(best);
            else encode(canvas, format, 0.05).then(function (b2) {
              done(b2 && b2.size <= targetBytes ? { blob: b2, quality: 0.05, canvas: canvas } : null); });
          });
        })();
      }
      attempt(scale, function (res) {
        if (res) return finish(res);
        if (scale > 0.3) attempt(scale * 0.7, function (res2) {
          if (res2) return finish(res2);
          attempt(scale * 0.45, function (res3) {
            if (res3) return finish(res3);
            err("err", "Could not reach that target without destroying quality. Try a larger target size or WebP format.");
          });
        });
        else err("err", "Could not reach that target. Try a larger target size.");
      });
      function finish(res) {
        var ext = format === "image/webp" ? "webp" : "jpg";
        var url = URL.createObjectURL(res.blob);
        show("result", '<div class="big">' + (res.blob.size / 1024).toFixed(1) + " KB</div>" +
          "<p>" + res.canvas.width + "×" + res.canvas.height + " px · quality " +
          Math.round(res.quality * 100) + "% · target " + val("targetKb") + " KB met. " +
          "Your image never left this device.</p>" +
          '<p><a class="btn" download="' + esc(fileName) + "-compressed." + ext + '" href="' + url +
          '">Download compressed image</a></p>');
      }
    });
  }
})();
