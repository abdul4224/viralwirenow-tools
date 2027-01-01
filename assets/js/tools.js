/* ViralWireNow micro-tools — all computation runs locally in the browser.
   No data is sent anywhere. Pure functions are exported for Node tests. */
(function (global) {
  "use strict";

  function round(n, d) { var p = Math.pow(10, d || 0); return Math.round(n * p) / p; }
  function fmt(n, d) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: d == null ? 2 : d, minimumFractionDigits: 0 });
  }

  /* ---------- CGPA / GPA ---------- */
  // Scales are labelled formulas, not universal rules; institutions differ.
  var CGPA_SCALES = {
    "10": { label: "10-point CGPA (common in India)", toPct: function (c) { return c * 9.5; }, fromPct: function (p) { return p / 9.5; }, max: 10 },
    "4": { label: "4.0 GPA (common in Pakistan / US)", toPct: function (c) { return (c / 4) * 100; }, fromPct: function (p) { return (p / 100) * 4; }, max: 4 },
    "4pk": { label: "4.0 CGPA, HEC-style bands (approx.)", toPct: function (c) { return c >= 3.5 ? 85 + (c - 3.5) * 30 : c >= 3 ? 75 + (c - 3) * 20 : c >= 2.5 ? 65 + (c - 2.5) * 20 : c >= 2 ? 55 + (c - 2) * 20 : c * 27.5; },
      fromPct: function (p) { return p >= 85 ? 3.5 + (p - 85) / 30 : p >= 75 ? 3 + (p - 75) / 20 : p >= 65 ? 2.5 + (p - 65) / 20 : p >= 55 ? 2 + (p - 55) / 20 : p / 27.5; }, max: 4 }
  };
  function cgpaToPercentage(cgpa, scaleKey) {
    var s = CGPA_SCALES[scaleKey]; if (!s || !(cgpa >= 0) || cgpa > s.max) return null;
    return round(s.toPct(cgpa), 2);
  }
  function percentageToCgpa(pct, scaleKey) {
    var s = CGPA_SCALES[scaleKey]; if (!s || !(pct >= 0) || pct > 100) return null;
    return round(Math.min(s.fromPct(pct), s.max), 2);
  }
  function gpaFromCourses(courses) { // [{gradePoint, credits}]
    var pts = 0, cr = 0;
    courses.forEach(function (c) { if (c.credits > 0 && c.gradePoint >= 0) { pts += c.gradePoint * c.credits; cr += c.credits; } });
    return cr ? { gpa: round(pts / cr, 3), credits: cr } : null;
  }

  /* ---------- Marks percentage ---------- */
  function marksPercentage(obtained, total) {
    if (!(total > 0) || !(obtained >= 0) || obtained > total) return null;
    var pct = (obtained / total) * 100;
    var grade = pct >= 90 ? "A+" : pct >= 80 ? "A" : pct >= 70 ? "B" : pct >= 60 ? "C" : pct >= 50 ? "D" : pct >= 40 ? "E" : "F";
    return { percentage: round(pct, 2), grade: grade, lost: round(total - obtained, 2) };
  }

  /* ---------- Age / dates ---------- */
  function parseDate(s) { var d = new Date(s + "T00:00:00"); return isNaN(d) ? null : d; }
  // Format from local components — toISOString() converts to UTC and shifts
  // the date back a day in timezones ahead of UTC (e.g. PKT).
  function formatLocalDate(d) {
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function ageCalc(dobStr, onStr) {
    var dob = parseDate(dobStr), on = onStr ? parseDate(onStr) : new Date();
    if (!dob || !on || dob > on) return null;
    var y = on.getFullYear() - dob.getFullYear(), m = on.getMonth() - dob.getMonth(), d = on.getDate() - dob.getDate();
    if (d < 0) { m--; d += new Date(on.getFullYear(), on.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    var totalDays = Math.floor((on - dob) / 86400000);
    var next = new Date(on.getFullYear(), dob.getMonth(), dob.getDate());
    if (next <= on) next = new Date(on.getFullYear() + 1, dob.getMonth(), dob.getDate());
    return { years: y, months: m, days: d, totalDays: totalDays, totalMonths: y * 12 + m,
      totalWeeks: Math.floor(totalDays / 7), nextBirthday: formatLocalDate(next),
      daysToBirthday: Math.ceil((next - on) / 86400000), turningAge: next.getFullYear() - dob.getFullYear(),
      dayOfWeek: dob.toLocaleDateString("en-US", { weekday: "long" }) };
  }
  function daysBetween(aStr, bStr, includeEnd) {
    var a = parseDate(aStr), b = parseDate(bStr); if (!a || !b) return null;
    var diff = Math.round((b - a) / 86400000);
    var sign = diff < 0 ? -1 : 1, abs = Math.abs(diff);
    var business = 0, weekend = 0, cur = new Date(Math.min(a, b)), end = new Date(Math.max(a, b));
    while (cur < end) { cur.setDate(cur.getDate() + 1); var dow = cur.getDay();
      if (dow === 0 || dow === 6) weekend++; else business++; }
    if (includeEnd) { abs += 1; var dowA = a.getDay(); if (dowA === 0 || dowA === 6) weekend++; else business++; }
    return { days: sign * abs, absDays: abs, weeks: round(abs / 7, 2), businessDays: business, weekendDays: weekend };
  }

  /* ---------- Percentage (multi-mode) ---------- */
  function percentageCalc(mode, a, b) {
    if (!isFinite(a) || !isFinite(b)) return null;
    switch (mode) {
      case "of": return { value: round((a / 100) * b, 4), text: a + "% of " + b + " = " + fmt((a / 100) * b, 4) };
      case "what": if (!b) return null; return { value: round((a / b) * 100, 4), text: a + " is " + fmt((a / b) * 100, 4) + "% of " + b };
      case "change": if (!a) return null; var ch = ((b - a) / Math.abs(a)) * 100;
        return { value: round(ch, 4), text: (ch >= 0 ? "Increase" : "Decrease") + " of " + fmt(Math.abs(ch), 4) + "% (difference " + fmt(b - a, 4) + ")" };
      case "discount": var save = (a / 100) * b; return { value: round(b - save, 4),
        text: "You pay " + fmt(b - save, 2) + " and save " + fmt(save, 2) + " (" + a + "% off " + b + ")" };
      default: return null;
    }
  }

  /* ---------- Word counter ---------- */
  function wordStats(text) {
    text = text || "";
    var words = (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []);
    var sentences = (text.match(/[^.!?…]+[.!?…]+/g) || []).length || (words.length ? 1 : 0);
    var paragraphs = text.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length;
    var freq = {};
    words.forEach(function (w) { var k = w.toLowerCase(); if (k.length > 2) freq[k] = (freq[k] || 0) + 1; });
    var top = Object.keys(freq).map(function (k) { return { word: k, count: freq[k],
      density: words.length ? round((freq[k] / words.length) * 100, 2) : 0 }; })
      .sort(function (x, y) { return y.count - x.count; }).slice(0, 10);
    return { words: words.length, characters: text.length,
      charactersNoSpaces: text.replace(/\s/g, "").length, sentences: sentences, paragraphs: paragraphs,
      readingMinutes: round(words.length / 200, 2), speakingMinutes: round(words.length / 130, 2),
      avgWordLength: words.length ? round(words.join("").length / words.length, 2) : 0, topWords: top };
  }

  /* ---------- Case converter ---------- */
  function splitWords(s) { return (s || "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[^A-Za-z0-9]+/).filter(Boolean); }
  function caseConvert(text, mode) {
    text = text || "";
    var cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); };
    switch (mode) {
      case "upper": return text.toUpperCase();
      case "lower": return text.toLowerCase();
      case "title": return text.toLowerCase().replace(/(^|[\s\-("'])([a-z])/g, function (m, p, c) { return p + c.toUpperCase(); });
      case "sentence": return text.toLowerCase().replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, function (m) { return m.toUpperCase(); });
      case "capitalized": return splitWords(text).map(cap).join(" ");
      case "camel": var w = splitWords(text); return w.map(function (x, i) { return i === 0 ? x.toLowerCase() : cap(x); }).join("");
      case "pascal": return splitWords(text).map(cap).join("");
      case "snake": return splitWords(text).map(function (x) { return x.toLowerCase(); }).join("_");
      case "kebab": return splitWords(text).map(function (x) { return x.toLowerCase(); }).join("-");
      case "constant": return splitWords(text).map(function (x) { return x.toUpperCase(); }).join("_");
      case "alternating": return text.split("").map(function (c, i) { return i % 2 ? c.toUpperCase() : c.toLowerCase(); }).join("");
      case "inverse": return text.split("").map(function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); }).join("");
      default: return text;
    }
  }

  /* ---------- Password generator ---------- */
  var PW_SETS = { lower: "abcdefghijkmnpqrstuvwxyz", upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
    digits: "23456789", symbols: "!@#$%^&*()-_=+[]{}<>?" };
  function randomInt(max) { // unbiased, crypto-backed where available
    if (global.crypto && global.crypto.getRandomValues) {
      var limit = Math.floor(4294967296 / max) * max, buf = new Uint32Array(1);
      do { global.crypto.getRandomValues(buf); } while (buf[0] >= limit);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }
  function generatePassword(opts) {
    opts = opts || {};
    var length = Math.max(4, Math.min(128, opts.length || 16));
    var sets = [];
    if (opts.lower !== false) sets.push(PW_SETS.lower);
    if (opts.upper) sets.push(PW_SETS.upper);
    if (opts.digits) sets.push(PW_SETS.digits);
    if (opts.symbols) sets.push(PW_SETS.symbols);
    if (!sets.length) sets.push(PW_SETS.lower);
    var all = sets.join(""), chars = sets.map(function (s) { return s[randomInt(s.length)]; });
    while (chars.length < length) chars.push(all[randomInt(all.length)]);
    for (var i = chars.length - 1; i > 0; i--) { var j = randomInt(i + 1), t = chars[i]; chars[i] = chars[j]; chars[j] = t; }
    var pw = chars.slice(0, length).join("");
    var entropy = Math.round(length * (Math.log(all.length) / Math.log(2)));
    return { password: pw, entropyBits: entropy,
      strength: entropy < 40 ? "Weak" : entropy < 60 ? "Fair" : entropy < 80 ? "Strong" : "Very strong" };
  }
  var PASSPHRASE_WORDS = ("apple river tiger moon bridge stone cloud forest ocean silver golden happy brave " +
    "quiet rapid solar lunar ember harbor willow cedar maple violet amber coral ivory jasper onyx pearl " +
    "quartz ruby sapphire topaz velvet winter summer autumn spring meadow valley summit canyon desert island").split(" ");
  function generatePassphrase(wordCount, separator) {
    var n = Math.max(3, Math.min(10, wordCount || 4)), out = [];
    for (var i = 0; i < n; i++) out.push(PASSPHRASE_WORDS[randomInt(PASSPHRASE_WORDS.length)]);
    return out.join(separator == null ? "-" : separator) + randomInt(100);
  }

  /* ---------- EMI / loan ---------- */
  function emiCalc(principal, annualRatePct, months) {
    if (!(principal > 0) || !(months > 0) || !(annualRatePct >= 0)) return null;
    var r = annualRatePct / 1200;
    var emi = r === 0 ? principal / months : principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    var balance = principal, schedule = [], totalInterest = 0;
    for (var m = 1; m <= months; m++) {
      var interest = balance * r, principalPart = emi - interest;
      if (m === months) { principalPart = balance; }
      balance = Math.max(0, balance - principalPart); totalInterest += interest;
      schedule.push({ month: m, payment: round(interest + principalPart, 2),
        principal: round(principalPart, 2), interest: round(interest, 2), balance: round(balance, 2) });
    }
    return { emi: round(emi, 2), totalPayment: round(principal + totalInterest, 2),
      totalInterest: round(totalInterest, 2), schedule: schedule };
  }

  /* ---------- Number to words ---------- */
  var ONES = ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve",
    "Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  var TENS = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
  function under1000(n) {
    var s = "";
    if (n >= 100) { s += ONES[Math.floor(n / 100)] + " Hundred"; n %= 100; if (n) s += " "; }
    if (n >= 20) { s += TENS[Math.floor(n / 10)]; if (n % 10) s += "-" + ONES[n % 10]; }
    else if (n > 0) s += ONES[n];
    return s;
  }
  function numberToWordsIntl(n) {
    if (!isFinite(n) || Math.abs(n) >= 1e15) return null;
    if (n === 0) return "Zero";
    var neg = n < 0; n = Math.floor(Math.abs(n));
    var scales = [[1e12, "Trillion"], [1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"]];
    var parts = [];
    scales.forEach(function (sc) { if (n >= sc[0]) { parts.push(under1000(Math.floor(n / sc[0])) + " " + sc[1]); n %= sc[0]; } });
    if (n) parts.push(under1000(n));
    return (neg ? "Minus " : "") + parts.join(" ");
  }
  function numberToWordsLakhCrore(n) {
    if (!isFinite(n) || Math.abs(n) >= 1e13) return null;
    if (n === 0) return "Zero";
    var neg = n < 0; n = Math.floor(Math.abs(n));
    var scales = [[1e11, "Kharab"], [1e9, "Arab"], [1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"]];
    var parts = [];
    scales.forEach(function (sc) { if (n >= sc[0]) { parts.push(under1000(Math.floor(n / sc[0])) + " " + sc[1]); n %= sc[0]; } });
    if (n) parts.push(under1000(n));
    return (neg ? "Minus " : "") + parts.join(" ");
  }
  function amountInWords(amount, system, currency) {
    if (!isFinite(amount)) return null;
    var whole = Math.floor(Math.abs(amount)), cents = Math.round((Math.abs(amount) - whole) * 100);
    var fn = system === "lakh" ? numberToWordsLakhCrore : numberToWordsIntl;
    var words = fn(whole); if (words == null) return null;
    var out = (amount < 0 ? "Minus " : "") + words.replace(/^Minus /, "");
    if (currency) out += " " + currency;
    if (cents) out += " and " + fn(cents) + (currency === "Rupees" ? " Paisa" : " Cents");
    return out + " Only";
  }

  /* ---------- QR payloads ---------- */
  function qrEscape(s) { return String(s || "").replace(/([\\;,:"])/g, "\\$1"); }
  function wifiPayload(ssid, password, security, hidden) {
    security = security || "WPA";
    if (security === "nopass") return "WIFI:T:nopass;S:" + qrEscape(ssid) + ";;";
    return "WIFI:T:" + security + ";S:" + qrEscape(ssid) + ";P:" + qrEscape(password) +
      (hidden ? ";H:true" : "") + ";;";
  }
  function vcardPayload(v) {
    var lines = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + (v.name || "")];
    if (v.phone) lines.push("TEL;TYPE=CELL:" + v.phone);
    if (v.email) lines.push("EMAIL:" + v.email);
    if (v.org) lines.push("ORG:" + v.org);
    if (v.url) lines.push("URL:" + v.url);
    lines.push("END:VCARD");
    return lines.join("\n");
  }

  var api = { round: round, fmt: fmt, CGPA_SCALES: CGPA_SCALES, cgpaToPercentage: cgpaToPercentage,
    percentageToCgpa: percentageToCgpa, gpaFromCourses: gpaFromCourses, marksPercentage: marksPercentage,
    ageCalc: ageCalc, daysBetween: daysBetween, percentageCalc: percentageCalc, wordStats: wordStats,
    caseConvert: caseConvert, generatePassword: generatePassword, generatePassphrase: generatePassphrase,
    emiCalc: emiCalc, numberToWordsIntl: numberToWordsIntl, numberToWordsLakhCrore: numberToWordsLakhCrore,
    amountInWords: amountInWords, wifiPayload: wifiPayload, vcardPayload: vcardPayload };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.VWNTools = api;
})(typeof window !== "undefined" ? window : globalThis);
