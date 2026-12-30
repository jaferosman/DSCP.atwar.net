(function () {
  const R = window.REPORT;
  const PAGE = document.body.dataset.page;
  const LINKS = [
    ["index.html", "home", "الرئيسية"],
    ["asnaf.html", "asnaf", "الأصناف والإنجاز"],
    ["tirador.html", "tirador", "فروع تيرادور"],
    ["atwar.html", "atwar", "مندوبو أطوار"],
    ["ribh.html", "ribh", "صافي الربح"],
    ["haraka.html", "haraka", "حركة الأشهر"],
    ["tirador-qita.html", "tsec", "فروع وقطاعات"],
    ["atwar-manatiq.html", "areg", "مناطق أطوار"],
    ["asnaf-ada.html", "ada", "تحليل الأصناف"],
    ["asnaf-salb.html", "salb", "كمية سالبة"],
    ["asnaf-sifr.html", "sifr", "حركة صفرية"],
    ["tatawor.html", "pace", "تطور الأداء"],
    ["tahlil.html", "tahlil", "تحليل الأداء"],
    ["qaemat.html", "qaemat", "قائمة الرواكد"],
    ["qima.html", "qima", "قيمة وتكلفة المباع"],
  ];

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function finite(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function fmtQty(value) {
    if (!finite(value)) return "—";
    const digits = Math.abs(value - Math.round(value)) < 0.05 ? 0 : 1;
    return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function fmtMoney(value) {
    if (!finite(value)) return "—";
    return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtPct(value) {
    if (!finite(value)) return "—";
    return value.toLocaleString("en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function num(value, kind) {
    const text = kind === "qty" || kind === "deltaQty" ? fmtQty(value) : kind === "pct" || kind === "deltaPct" ? fmtPct(value) : fmtMoney(value);
    let tone = "";
    if ((kind === "profit" || kind === "deltaQty" || kind === "deltaPct") && finite(value)) {
      tone = value < 0 ? " neg" : value > 0 ? " pos" : "";
    }
    return `<span class="num${tone}">${text}</span>`;
  }

  function rate(value) {
    if (!finite(value)) return num(null, "pct");
    const band = value < 0.05 ? "rate-low" : value < 0.15 ? "rate-mid" : "rate-high";
    return `<span class="num ${band}">${fmtPct(value)}</span>`;
  }

  function cmp(a, b, key, type, dir) {
    const va = a[key];
    const vb = b[key];
    const emptyA = va == null || va === "";
    const emptyB = vb == null || vb === "";
    if (emptyA && emptyB) return 0;
    if (emptyA) return 1;
    if (emptyB) return -1;
    if (type === "text") return String(va).localeCompare(String(vb), "ar") * dir;
    return (va - vb) * dir;
  }

  function sortRows(rows, columns, sort, dir) {
    const col = columns.find((item) => item.key === sort);
    const type = col ? col.type : "num";
    return rows.slice().sort((a, b) => cmp(a, b, sort, type, dir));
  }

  function tableHtml(columns, rows, sort, dir) {
    const cellClass = (col) => [col.type === "num" ? "numcol" : "", col.stick ? "stick" : "", col.clip ? "clip" : ""].filter(Boolean).join(" ");
    const head = columns.map((col) => {
      if (col.nosort) return `<th class="${cellClass(col)}">${esc(col.label)}</th>`;
      const mark = sort === col.key ? (dir < 0 ? " ↓" : " ↑") : "";
      return `<th class="${cellClass(col)}" data-k="${esc(col.key)}" data-t="${col.type || "num"}" role="button" tabindex="0">${esc(col.label)}${mark}</th>`;
    }).join("");
    const body = rows.map((row) => {
      const cells = columns.map((col) => `<td class="${cellClass(col)}">${col.html(row)}</td>`).join("");
      return `<tr>${cells}</tr>`;
    }).join("");
    return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function mountTable(host, columns, rows, state, onChange) {
    const sorted = sortRows(rows, columns, state.sort, state.dir);
    host.innerHTML = tableHtml(columns, sorted, state.sort, state.dir);
    host.querySelectorAll("th[data-k]").forEach((th) => {
      const activate = () => {
        const key = th.dataset.k;
        const type = th.dataset.t || "num";
        if (state.sort === key) state.dir *= -1;
        else {
          state.sort = key;
          state.dir = type === "text" ? 1 : -1;
        }
        onChange();
      };
      th.addEventListener("click", activate);
      th.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activate();
        }
      });
    });
  }

  function hbars(rows, labelFn, valueFn, formatFn, scale, fillClass) {
    if (!rows.length) return `<p class="lead">لا توجد بيانات لهذا الاختيار.</p>`;
    const max = scale || Math.max(...rows.map((row) => Math.abs(valueFn(row))), 0.0001);
    return `<div class="bars">${rows.map((row) => {
      const value = valueFn(row);
      const width = Math.min(100, (Math.abs(value) / max) * 100);
      let tone = "";
      if (fillClass === "rate") tone = value < 0.05 ? " neg" : value < 0.15 ? " gold" : " good";
      else if (value < 0) tone = " neg";
      else if (fillClass) tone = ` ${fillClass}`;
      return `<div class="bar-row">
        <div class="bar-name">${esc(labelFn(row))}</div>
        <div class="bar-track"><div class="bar-fill${tone}" style="width:${width.toFixed(2)}%"></div></div>
        <div class="bar-val">${formatFn(value)}</div>
      </div>`;
    }).join("")}</div>`;
  }

  function donutCard(portion, title, detail) {
    const value = finite(portion) ? Math.max(0, Math.min(portion, 1)) : 0;
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    const filled = circumference * value;
    const rest = Math.max(circumference - filled, 0);
    const arc = value <= 0 ? "" : `<circle cx="60" cy="60" r="${radius}" class="donut-fill" stroke-dasharray="${filled.toFixed(3)} ${rest.toFixed(3)}" transform="rotate(-90 60 60)"/>`;
    return `<article class="donut">
      <svg viewBox="0 0 120 120" role="img" aria-label="${esc(title)}">
        <circle cx="60" cy="60" r="${radius}" class="donut-track"/>
        ${arc}
        <text x="60" y="65" text-anchor="middle" class="donut-pct">${fmtPct(portion)}</text>
      </svg>
      <div>
        <p class="kpi-label">${esc(title)}</p>
        <p class="kpi-note">${detail}</p>
      </div>
    </article>`;
  }

  function pieChart(rows, labelFn, valueFn, formatFn) {
    const palette = ["#2C4C7C", "#C6A36A", "#6E8B74", "#8C6A4A", "#7E8AA0"];
    const usable = rows.filter((row) => (valueFn(row) || 0) > 0);
    if (!usable.length) return `<p class="lead">لا توجد بيانات لهذا الاختيار.</p>`;
    const total = usable.reduce((sum, row) => sum + valueFn(row), 0);
    const cx = 80;
    const cy = 80;
    const radius = 68;
    let angle = -Math.PI / 2;
    const slices = usable.map((row, index) => {
      const value = valueFn(row);
      const sweep = total ? (value / total) * Math.PI * 2 : 0;
      const start = angle;
      angle += sweep;
      return { row, value, start, end: angle, color: palette[index % palette.length] };
    });
    const paths = slices.map((slice) => {
      const span = slice.end - slice.start;
      if (span >= Math.PI * 2 - 0.001) {
        return `<path d="M ${cx - radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx + radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx - radius} ${cy}" fill="${slice.color}"></path>`;
      }
      const x0 = cx + radius * Math.cos(slice.start);
      const y0 = cy + radius * Math.sin(slice.start);
      const x1 = cx + radius * Math.cos(slice.end);
      const y1 = cy + radius * Math.sin(slice.end);
      const large = span > Math.PI ? 1 : 0;
      return `<path d="M ${cx} ${cy} L ${x0} ${y0} A ${radius} ${radius} 0 ${large} 1 ${x1} ${y1} Z" fill="${slice.color}"></path>`;
    }).join("");
    const legend = slices.map((slice) => `<div class="pie-key"><span class="swatch" style="background:${slice.color}"></span><span>${esc(labelFn(slice.row))}</span><strong>${formatFn(slice.value)}</strong></div>`).join("");
    return `<div class="pie-wrap"><svg class="pie" viewBox="0 0 160 160" role="img">${paths}</svg><div class="pie-legend">${legend}</div></div>`;
  }

  function kpis(items, extra, trailing) {
    return `<div class="kpis${extra ? ` ${extra}` : ""}">${items.map((item) => `
      <article class="kpi ${item.tone || ""}">
        <p class="kpi-label">${esc(item.label)}</p>
        <p class="kpi-value">${item.html}</p>
        ${item.note ? `<p class="kpi-note">${item.note}</p>` : ""}
      </article>`).join("")}${trailing || ""}</div>`;
  }

  function branchLabel(row) {
    if (!row.warehouse) return "بدون مستودع في الرصيد";
    return row.warehouse.replace(/^مستودع\s+/, "");
  }

  function bootChrome() {
    const nav = document.getElementById("nav");
    nav.innerHTML = LINKS.map(([href, id, label]) => {
      const current = id === PAGE ? ' aria-current="page"' : "";
      return `<a href="${href}"${current}>${label}</a>`;
    }).join("");
    const period = document.getElementById("period");
    if (period) period.textContent = `${R.meta.period} · ${R.meta.periodNote}`;
  }

  function renderHome() {
    const t = R.totals;
    const costRate = t.openValue ? t.cogs / t.openValue : null;
    const best = R.sectors.slice().sort((a, b) => (b.qtyRate || -1) - (a.qtyRate || -1))[0];
    const worst = R.sectors.slice().sort((a, b) => a.profit - b.profit)[0];
    const negativeItems = R.items.filter(negativeQty);
    const idleItems = R.items.filter(noMovement);
    const app = document.getElementById("app");
    const homeMetrics = [
      { label: "إنجاز الكمية", html: rate(t.qtyRate), tone: "gold", note: `${fmtQty(t.netQty)} من ${fmtQty(t.openQty)}`, big: true },
      { label: "إنجاز التكلفة", html: rate(costRate), tone: "gold", note: `${fmtMoney(t.cogs)} من ${fmtMoney(t.openValue)}`, big: true },
      { label: "كمية المخزون الافتتاحي", html: num(t.openQty, "qty"), note: "وحدة" },
      { label: "كمية المباع", html: num(t.netQty, "qty"), note: R.meta.period.replace("1 يوليو 2026 — ", "يوليو إلى ").replace("2026", "").trim() },
      { label: "تكلفة المخزون الافتتاحي", html: num(t.openValue, "money"), note: "بالتكلفة" },
      { label: "تكلفة المباع", html: num(t.cogs, "money"), note: "كمية مباعة × تكلفة الحبة" },
      { label: "قيمة المبيعات", html: num(t.salesValue, "money"), note: "غير شاملة الضريبة" },
      { label: "صافي الربح", html: num(t.profit, "profit"), tone: t.profit >= 0 ? "good" : "bad" },
      { label: "هامش الربح", html: rate(t.margin), tone: t.margin >= 0 ? "good" : "bad", note: "الربح من المبيعات" },
    ].map((item) => `
      <article class="kpi ${item.tone || ""}${item.big ? " kpi-rate" : ""}">
        <p class="kpi-label">${esc(item.label)}</p>
        <p class="kpi-value">${item.html}</p>
        ${item.note ? `<p class="kpi-note">${item.note}</p>` : ""}
      </article>`).join("");
    app.innerHTML = `
      <div class="home-board">
        ${homeMetrics}
        <a class="card" href="asnaf.html">
          <span class="card-n">01</span>
          <div><h2>الأصناف والقطاعات</h2><p>الأداء حسب القطاع وحسب الصنف، مع معدلي إنجاز الكمية والقيمة.</p></div>
          <div class="card-stat"><strong class="num">${fmtPct(t.qtyRate)}</strong><span>إنجاز الكمية</span></div>
        </a>
        <a class="card" href="tirador.html">
          <span class="card-n">02</span>
          <div><h2>فروع تيرادور</h2><p>مبيعات كل فرع ورصيد الرواكد الحالي في مستودعه.</p></div>
          <div class="card-stat"><strong class="num">${fmtMoney(R.tirador.totals.profit)}</strong><span>صافي ربح تيرادور</span></div>
        </a>
        <a class="card" href="atwar.html">
          <span class="card-n">03</span>
          <div><h2>مندوبو أطوار</h2><p>كمية البيع وقيمته وربحه لكل مندوب خلال الفترة.</p></div>
          <div class="card-stat"><strong class="num">${fmtMoney(R.atwar.totals.salesValue)}</strong><span>مبيعات أطوار</span></div>
        </a>
        <a class="card" href="ribh.html">
          <span class="card-n">04</span>
          <div><h2>صافي الربح</h2><p>مقارنة أطوار وتيرادور بالشهر وبالقطاع.</p></div>
          <div class="card-stat"><strong class="num">${fmtPct(R.tirador.totals.margin)}</strong><span>هامش تيرادور</span></div>
        </a>
        <a class="card" href="haraka.html">
          <span class="card-n">05</span>
          <div><h2>حركة الأشهر الثلاثة</h2><p>تصاعد كمية البيع أو تقلصها من أغسطس إلى أكتوبر، قطاعاً بقطاع.</p></div>
          <div class="card-stat"><strong class="num">${fmtPct((R.totals.oct - R.totals.aug) / R.totals.aug)}</strong><span>من أغسطس إلى أكتوبر</span></div>
        </a>
        <a class="card" href="tirador-qita.html">
          <span class="card-n">06</span>
          <div><h2>فروع تيرادور والقطاعات</h2><p>مبيعات كل فرع من كل قطاع، مع المخزون الحالي إجمالاً وتفصيلاً.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(R.tirador.branches.length)}</strong><span>فرع</span></div>
        </a>
        <a class="card" href="atwar-manatiq.html">
          <span class="card-n">07</span>
          <div><h2>مناطق أطوار</h2><p>توزيع المبيعات على المناطق، وعدد العملاء في كل منطقة دون تكرار.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(new Set(R.atwarLines.map((line) => line.region)).size)}</strong><span>منطقة</span></div>
        </a>
        <a class="card" href="asnaf-ada.html">
          <span class="card-n">08</span>
          <div><h2>تحليل أداء الأصناف</h2><p>مبيعات الصنف وربحيته وسعر بيعه حسب الشركة والمجموعة والفترة.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(R.groups.length)}</strong><span>مجموعة</span></div>
        </a>
        <a class="card" href="asnaf-salb.html">
          <span class="card-n">09</span>
          <div><h2>كمية مبيعات سالبة</h2><p>أصناف زاد مرتجعها على كمية البيع، فصافي الكمية دون الصفر.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(negativeItems.length)}</strong><span>صنف</span></div>
        </a>
        <a class="card" href="asnaf-sifr.html">
          <span class="card-n">10</span>
          <div><h2>حركة مبيعات صفرية</h2><p>أصناف بلا فاتورة بيع وبلا مرتجع خلال الفترة.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(idleItems.length)}</strong><span>صنف</span></div>
        </a>
        <a class="card" href="tatawor.html">
          <span class="card-n">11</span>
          <div><h2>تطور الأداء</h2><p>مقارنة أسبوع بالأسبوع الذي يسبقه، وشهر بالشهر الذي يسبقه.</p></div>
          <div class="card-stat"><strong class="num">${num(((R.pace.weeks.at(-1).all.sales - R.pace.weeks.at(-1).all.profit) - (R.pace.weeks.at(-2).all.sales - R.pace.weeks.at(-2).all.profit)) / Math.abs(R.pace.weeks.at(-2).all.sales - R.pace.weeks.at(-2).all.profit), "deltaPct")}</strong><span>تكلفة آخر أسبوع</span></div>
        </a>
        <a class="card" href="tahlil.html">
          <span class="card-n">12</span>
          <div><h2>تحليل الأداء</h2><p>مبيعات كل شركة شهرياً، ومخزون نهاية أكتوبر، وعمر المخزون المتبقي.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty(R.meta.itemCount)}</strong><span>صنف</span></div>
        </a>
        <a class="card" href="qaemat.html">
          <span class="card-n">13</span>
          <div><h2>قائمة الرواكد</h2><p>التصنيف والافتتاح ومخزون نهاية الأسبوع وأسعار البيع المعتمدة والنظام.</p></div>
          <div class="card-stat"><strong class="num">${fmtQty((R.slowList || []).length || R.meta.itemCount)}</strong><span>صنف</span></div>
        </a>
        <a class="card" href="qima.html">
          <span class="card-n">14</span>
          <div><h2>قيمة وتكلفة المباع</h2><p>قيمة شهرية للكميات المباعة عبر أطوار ولوازم، مُسعَّرة بالمعتمد أو بأدنى شريحة في نظام أطوار.</p></div>
          <div class="card-stat"><strong class="num">${fmtMoney(t.cogs)}</strong><span>تكلفة المباع</span></div>
        </a>
      </div>
      <section class="section" style="margin-top:1rem">
        <h2>قراءة سريعة</h2>
        <p>بيع من رصيد الافتتاح ما يعادل ${num(t.qtyRate, "pct")} من الكمية و${num(costRate, "pct")} من تكلفته. قيمة المبيعات ${num(t.salesValue, "money")} بهامش ${num(t.margin, "pct")}.</p>
        <p>صافي الربح ${num(t.profit, "profit")} ريال. منه ${num(R.tirador.totals.profit, "profit")} لتيرادور بهامش ${num(R.tirador.totals.margin, "pct")}، و${num(R.atwar.totals.profit, "profit")} لأطوار بهامش ${num(R.atwar.totals.margin, "pct")}.</p>
        <p>أعلى إنجاز كمي في قطاع ${esc(best.name)} بمعدل ${rate(best.qtyRate)}. أكبر ضغط على الربح في قطاع ${esc(worst.name)}: ${num(worst.profit, "profit")} ريال، مع إنجاز كمي ${rate(worst.qtyRate)}.</p>
        <p class="lead">${fmtQty(idleItems.length)} صنفاً من ${fmtQty(R.meta.itemCount)} بلا بيع ولا مرتجع، و${fmtQty(negativeItems.length)} صنفاً بصافي كمية سالبة.</p>
      </section>
      <div class="note">
        <strong>أساس الأرقام.</strong>
        القطاع والتكلفة والرصيد الافتتاحي مأخوذة من ورقة أداء الأصناف. المبيعات والربح أُعيد احتسابهما بربط كل فاتورة برقم الصنف نفسه. معادلات المبيعات في تلك الورقة تشير إلى صف آخر، فتُظهر الحركة على صنف غير الصنف الصحيح، بينما إجمالي الكمية وإجمالي القيمة في الملف يبقيان مطابقين لمجموع الحركة.
      </div>
      <div id="home-injaz"></div>`;
    renderInjaz(document.getElementById("home-injaz"));
  }

  const sectorColumns = [
    { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
    { key: "openQty", label: "كمية الافتتاح", type: "num", html: (row) => num(row.openQty, "qty") },
    { key: "openValue", label: "قيمة الافتتاح", type: "num", html: (row) => num(row.openValue, "money") },
    { key: "valueShare", label: "حصة القيمة", type: "num", html: (row) => num(row.valueShare, "pct") },
    { key: "jul", label: "يوليو", type: "num", html: (row) => num(row.jul, "qty") },
    { key: "aug", label: "أغسطس", type: "num", html: (row) => num(row.aug, "qty") },
    { key: "sep", label: "سبتمبر", type: "num", html: (row) => num(row.sep, "qty") },
    { key: "oct", label: "أكتوبر", type: "num", html: (row) => num(row.oct, "qty") },
    { key: "netQty", label: "صافي الكمية", type: "num", html: (row) => num(row.netQty, "qty") },
    { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
    { key: "cogs", label: "تكلفة المبيعات", type: "num", html: (row) => num(row.cogs, "money") },
    { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
    { key: "margin", label: "الهامش", type: "num", html: (row) => num(row.margin, "pct") },
    { key: "qtyRate", label: "إنجاز الكمية", type: "num", html: (row) => rate(row.qtyRate) },
    { key: "valueRate", label: "إنجاز القيمة", type: "num", html: (row) => rate(row.valueRate) },
  ];

  const itemColumns = [
    { key: "sector", label: "القطاع", type: "text", stick: true, html: (row) => esc(row.sector) },
    { key: "sku", label: "رقم الصنف", type: "text", html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
    { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
    { key: "openQty", label: "كمية الافتتاح", type: "num", html: (row) => num(row.openQty, "qty") },
    { key: "openValue", label: "قيمة الافتتاح", type: "num", html: (row) => num(row.openValue, "money") },
    { key: "jul", label: "يوليو", type: "num", html: (row) => num(row.jul, "qty") },
    { key: "aug", label: "أغسطس", type: "num", html: (row) => num(row.aug, "qty") },
    { key: "sep", label: "سبتمبر", type: "num", html: (row) => num(row.sep, "qty") },
    { key: "oct", label: "أكتوبر", type: "num", html: (row) => num(row.oct, "qty") },
    { key: "netQty", label: "صافي الكمية", type: "num", html: (row) => num(row.netQty, "qty") },
    { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
    { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
    { key: "qtyRate", label: "إنجاز الكمية", type: "num", html: (row) => rate(row.qtyRate) },
    { key: "valueRate", label: "إنجاز القيمة", type: "num", html: (row) => rate(row.valueRate) },
  ];

  function clearanceRows() {
    return R.sectors.map((row) => {
      const openQty = row.openQty || 0;
      const openValue = row.openValue || 0;
      const soldQty = row.netQty || 0;
      const soldCost = row.cogs || 0;
      return {
        name: row.name,
        openQty,
        openValue,
        soldQty,
        soldCost,
        remainQty: openQty - soldQty,
        remainCost: openValue - soldCost,
        qtyClear: openQty ? soldQty / openQty : null,
        costClear: openValue ? soldCost / openValue : null,
      };
    });
  }

  const clearanceColumns = [
    { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
    { key: "openQty", label: "الكمية الافتتاحية", type: "num", html: (row) => num(row.openQty, "qty") },
    { key: "openValue", label: "التكلفة الافتتاحية", type: "num", html: (row) => num(row.openValue, "money") },
    { key: "soldQty", label: "الكمية المباعة", type: "num", html: (row) => num(row.soldQty, "qty") },
    { key: "soldCost", label: "تكلفة المباع", type: "num", html: (row) => num(row.soldCost, "money") },
    { key: "remainQty", label: "الكمية المتبقية", type: "num", html: (row) => num(row.remainQty, "qty") },
    { key: "remainCost", label: "تكلفة المتبقي", type: "num", html: (row) => num(row.remainCost, "money") },
    { key: "qtyClear", label: "نسبة التصريف كمية", type: "num", html: (row) => rate(row.qtyClear) },
    { key: "costClear", label: "نسبة التصريف تكلفة", type: "num", html: (row) => rate(row.costClear) },
  ];

  function renderAsnaf() {
    const t = R.totals;
    const costClear = t.openValue ? t.cogs / t.openValue : null;
    const app = document.getElementById("app");
    const options = R.sectors.map((row) => `<option value="${esc(row.name)}">${esc(row.name)}</option>`).join("");
    app.innerHTML = `
      ${kpis([
        { label: "القطاعات", html: num(R.meta.sectorCount, "qty") },
        { label: "الأصناف", html: num(R.meta.itemCount, "qty") },
        { label: "إنجاز الكمية", html: rate(t.qtyRate), tone: "gold" },
        { label: "إنجاز التكلفة", html: rate(costClear), tone: "gold" },
        { label: "قيمة المبيعات", html: num(t.salesValue, "money") },
        { label: "صافي الربح", html: num(t.profit, "profit"), tone: t.profit >= 0 ? "good" : "bad" },
      ])}
      <section class="section">
        <h2>تصريف القطاعات</h2>
        <p class="lead">الافتتاح والمباع والمتبقي ونسب التصريف بالكمية وبالتكلفة. انقر عنوان العمود للترتيب.</p>
        <div id="clearance-table"></div>
      </section>
      <section class="section">
        <h2>معدل الإنجاز حسب القطاع</h2>
        <p class="lead">طول الشريط من صفر إلى 30٪. اللون الأحمر دون 5٪، والذهبي من 5٪ إلى 15٪، والأخضر فوق 15٪.</p>
        <div class="switch" id="rate-switch">
          <button type="button" data-mode="qty" aria-pressed="true">إنجاز الكمية</button>
          <button type="button" data-mode="value" aria-pressed="false">إنجاز القيمة</button>
        </div>
        <div id="rate-chart"></div>
      </section>
      <section class="section">
        <h2>أداء القطاعات</h2>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. مرّر الجدول أفقياً لبقية الأعمدة.</p>
        <div id="sector-table"></div>
      </section>
      <section class="section">
        <h2>أداء الأصناف</h2>
        <div class="toolbar">
          <label class="field">بحث
            <input id="item-q" type="search" placeholder="اسم الصنف أو رقمه أو القطاع">
          </label>
          <label class="field">القطاع
            <select id="item-sector"><option value="all">كل القطاعات</option>${options}</select>
          </label>
          <div class="chips" id="item-views">
            <button type="button" data-view="all" aria-pressed="true">الكل</button>
            <button type="button" data-view="moved" aria-pressed="false">لها حركة</button>
            <button type="button" data-view="idle" aria-pressed="false">بلا حركة</button>
            <button type="button" data-view="gain" aria-pressed="false">رابحة</button>
            <button type="button" data-view="loss" aria-pressed="false">خاسرة</button>
          </div>
        </div>
        <p class="meta-line" id="item-meta"></p>
        <div id="item-table"></div>
        <div class="pager" id="item-pager"></div>
      </section>`;

    const state = { mode: "qty", sort: "name", dir: 1, itemSort: "openValue", itemDir: -1, q: "", sector: "all", view: "all", page: 0 };
    const clearanceState = { sort: "openValue", dir: -1 };
    const pageSize = new URLSearchParams(location.search).has("print") ? 100000 : 40;

    function drawChart() {
      const key = state.mode === "qty" ? "qtyRate" : "valueRate";
      const rows = R.sectors.slice().sort((a, b) => (b[key] || -1) - (a[key] || -1));
      document.getElementById("rate-chart").innerHTML = hbars(rows, (row) => row.name, (row) => row[key] || 0, (value) => rate(value), 0.3, "rate");
    }

    function drawClearance() {
      mountTable(document.getElementById("clearance-table"), clearanceColumns, clearanceRows(), clearanceState, drawClearance);
    }

    function drawSectors() {
      mountTable(document.getElementById("sector-table"), sectorColumns, R.sectors, state, drawSectors);
    }

    function filteredItems() {
      const query = state.q.trim();
      return R.items.filter((item) => {
        if (state.sector !== "all" && item.sector !== state.sector) return false;
        if (state.view === "moved" && noMovement(item)) return false;
        if (state.view === "idle" && !noMovement(item)) return false;
        if (state.view === "gain" && !(item.profit > 0)) return false;
        if (state.view === "loss" && !(item.profit < 0)) return false;
        if (!query) return true;
        const hay = `${item.sector} ${item.sku} ${item.name}`;
        return hay.includes(query);
      });
    }

    function drawItems() {
      const rows = filteredItems();
      const sorted = sortRows(rows, itemColumns, state.itemSort, state.itemDir);
      const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
      if (state.page >= pages) state.page = pages - 1;
      const start = state.page * pageSize;
      const slice = sorted.slice(start, start + pageSize);
      const openValue = rows.reduce((sum, row) => sum + (row.openValue || 0), 0);
      const profit = rows.reduce((sum, row) => sum + (row.profit || 0), 0);
      document.getElementById("item-meta").innerHTML = `المعروض ${num(rows.length, "qty")} صنفاً. قيمة افتتاح ${num(openValue, "money")} ريال. صافي ربح ${num(profit, "profit")} ريال.`;
      const host = document.getElementById("item-table");
      host.innerHTML = tableHtml(itemColumns, slice, state.itemSort, state.itemDir);
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          const type = th.dataset.t || "num";
          if (state.itemSort === key) state.itemDir *= -1;
          else {
            state.itemSort = key;
            state.itemDir = type === "text" ? 1 : -1;
          }
          state.page = 0;
          drawItems();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
      const pager = document.getElementById("item-pager");
      pager.innerHTML = `
        <button type="button" id="prev" ${state.page === 0 ? "disabled" : ""}>السابق</button>
        <span>صفحة ${state.page + 1} من ${pages}</span>
        <button type="button" id="next" ${state.page >= pages - 1 ? "disabled" : ""}>التالي</button>`;
      document.getElementById("prev").addEventListener("click", () => { state.page -= 1; drawItems(); });
      document.getElementById("next").addEventListener("click", () => { state.page += 1; drawItems(); });
    }

    document.getElementById("rate-switch").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.mode = button.dataset.mode;
      document.querySelectorAll("#rate-switch button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      drawChart();
    });
    document.getElementById("item-q").addEventListener("input", (event) => {
      state.q = event.target.value;
      state.page = 0;
      drawItems();
    });
    document.getElementById("item-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      state.page = 0;
      drawItems();
    });
    document.getElementById("item-views").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.view = button.dataset.view;
      state.page = 0;
      document.querySelectorAll("#item-views button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      drawItems();
    });

    drawClearance();
    drawChart();
    drawSectors();
    drawItems();
  }

  const branchColumns = [
    { key: "warehouse", label: "الفرع", type: "text", stick: true, clip: true, html: (row) => esc(branchLabel(row)) },
    { key: "rep", label: "المشرف", type: "text", clip: true, html: (row) => esc(row.rep) },
    { key: "region", label: "المنطقة", type: "text", html: (row) => esc(row.region || "—") },
    { key: "qty", label: "كمية البيع", type: "num", html: (row) => num(row.qty, "qty") },
    { key: "salesValue", label: "قيمة البيع", type: "num", html: (row) => num(row.salesValue, "money") },
    { key: "cogs", label: "التكلفة", type: "num", html: (row) => num(row.cogs, "money") },
    { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
    { key: "margin", label: "الهامش", type: "num", html: (row) => num(row.margin, "pct") },
    { key: "salesShare", label: "حصة البيع", type: "num", html: (row) => num(row.salesShare, "pct") },
    { key: "customers", label: "العملاء", type: "num", html: (row) => num(row.customers, "qty") },
    { key: "stockQty", label: "المخزون الحالي", type: "num", html: (row) => num(row.stockQty, "qty") },
    { key: "stockValue", label: "قيمة المخزون", type: "num", html: (row) => num(row.stockValue, "money") },
    { key: "skuCount", label: "أصناف راكدة", type: "num", html: (row) => num(row.skuCount, "qty") },
    { key: "stockShare", label: "حصة المخزون", type: "num", html: (row) => num(row.stockShare, "pct") },
  ];

  function renderTirador() {
    const t = R.tirador.totals;
    const stockGap = R.tirador.stockQty - R.meta.openingTiradorQty;
    const app = document.getElementById("app");
    app.innerHTML = `
      ${kpis([
        { label: "قيمة المبيعات", html: num(t.salesValue, "money"), note: `${fmtQty(t.qty)} وحدة صافية` },
        { label: "صافي الربح", html: num(t.profit, "profit"), tone: "good", note: `هامش ${fmtPct(t.margin)}` },
        { label: "المخزون الحالي", html: num(R.tirador.stockQty, "qty"), note: `${fmtQty(R.tirador.stockSkus)} صنفاً` },
        { label: "قيمة المخزون الحالي", html: num(R.tirador.stockValue, "money"), tone: "gold" },
        { label: "الرصيد الافتتاحي", html: num(R.meta.openingTiradorQty, "qty"), note: "من قائمة الرواكد" },
        { label: "فرق الرصيد", html: num(stockGap, "qty"), note: "الحالي ناقص الافتتاحي" },
      ])}
      <div class="note">رصيد الرواكد الحالي في المستودعات قريب من الرصيد الافتتاحي لتيرادور، بينما كمية البيع المفوترة أكبر من هذا الفارق. الفاتورة على الفرع لا تعني بالضرورة أن الكمية خُصمت من مستودع الفرع نفسه. ارتفاع كمية فرع لا يعني ارتفاع قيمة مخزونه.</div>
      <section class="section">
        <div class="pair">
          <div>
            <h2>قيمة المبيعات حسب الفرع</h2>
            <div id="sales-bars"></div>
          </div>
          <div>
            <h2>قيمة المخزون الحالي حسب الفرع</h2>
            <div id="stock-bars"></div>
          </div>
        </div>
      </section>
      <section class="section">
        <h2>تفصيل الفروع</h2>
        <div class="toolbar">
          <label class="field">المنطقة
            <select id="region-filter"><option value="all">كل المناطق</option></select>
          </label>
        </div>
        <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
        <div id="branch-table"></div>
      </section>`;

    const regions = Array.from(new Set(R.tirador.branches.map((row) => row.region).filter(Boolean))).sort((a, b) => a.localeCompare(b, "ar"));
    const select = document.getElementById("region-filter");
    select.innerHTML += regions.map((region) => `<option value="${esc(region)}">${esc(region)}</option>`).join("");
    const state = { sort: "salesValue", dir: -1, region: "all" };

    function rows() {
      return R.tirador.branches.filter((row) => state.region === "all" || row.region === state.region);
    }
    function drawBars() {
      const bySales = rows().slice().sort((a, b) => b.salesValue - a.salesValue);
      const byStock = rows().slice().sort((a, b) => b.stockValue - a.stockValue);
      document.getElementById("sales-bars").innerHTML = hbars(bySales, branchLabel, (row) => row.salesValue, (value) => num(value, "money"));
      document.getElementById("stock-bars").innerHTML = hbars(byStock, branchLabel, (row) => row.stockValue, (value) => num(value, "money"), null, "gold");
    }
    function drawTable() {
      mountTable(document.getElementById("branch-table"), branchColumns, rows(), state, drawTable);
    }
    select.addEventListener("change", () => {
      state.region = select.value;
      drawBars();
      drawTable();
    });
    drawBars();
    drawTable();
  }

  const repColumns = [
    { key: "rep", label: "المندوب", type: "text", stick: true, clip: true, html: (row) => esc(row.rep) },
    { key: "region", label: "المنطقة", type: "text", html: (row) => esc(row.region || "—") },
    { key: "qty", label: "صافي الكمية", type: "num", html: (row) => num(row.qty, "qty") },
    { key: "jul", label: "يوليو", type: "num", html: (row) => num(row.jul, "qty") },
    { key: "aug", label: "أغسطس", type: "num", html: (row) => num(row.aug, "qty") },
    { key: "sep", label: "سبتمبر", type: "num", html: (row) => num(row.sep, "qty") },
    { key: "oct", label: "أكتوبر", type: "num", html: (row) => num(row.oct, "qty") },
    { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
    { key: "cogs", label: "التكلفة", type: "num", html: (row) => num(row.cogs, "money") },
    { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
    { key: "margin", label: "الهامش", type: "num", html: (row) => num(row.margin, "pct") },
    { key: "customers", label: "العملاء", type: "num", html: (row) => num(row.customers, "qty") },
    { key: "salesShare", label: "حصة المبيعات", type: "num", html: (row) => num(row.salesShare, "pct") },
  ];

  function renderAtwar() {
    const lines = R.atwar.repLines;
    const app = document.getElementById("app");
    const sectorNames = R.sectors.map((row) => row.name);
    lines.forEach((line) => {
      if (line.sector && !sectorNames.includes(line.sector)) sectorNames.push(line.sector);
    });
    const sectorOptions = sectorNames.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
    const groupButtons = R.groups.map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");
    app.innerHTML = `
      <div id="rep-kpis"></div>
      <p id="rep-banner" class="note"></p>
      <section class="section">
        <h2>قيمة المبيعات حسب المندوب</h2>
        <div class="toolbar">
          <label class="field">المنطقة
            <select id="region-filter"><option value="all">كل المناطق</option></select>
          </label>
          <label class="field">القطاع
            <select id="rep-sector"><option value="all">كل القطاعات</option>${sectorOptions}</select>
          </label>
        </div>
        <div class="chips" id="rep-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <p class="lead">المندوبون مجمّعون حسب المنطقة، والترتيب داخل كل منطقة حسب قيمة البيع. الربح قد يكون سالباً رغم ارتفاع المبيعات.</p>
        <div id="rep-bars"></div>
      </section>
      <section class="section">
        <h2>تفصيل المندوبين</h2>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. حصة المبيعات تُحسب من المندوبين الظاهرين.</p>
        <div id="rep-table"></div>
      </section>`;

    const regions = Array.from(new Set(lines.map((line) => line.region).filter(Boolean))).sort((a, b) => a.localeCompare(b, "ar"));
    const select = document.getElementById("region-filter");
    select.innerHTML += regions.map((region) => `<option value="${esc(region)}">${esc(region)}</option>`).join("");
    const state = { sort: "salesValue", dir: -1, region: "all", sector: "all", group: "all" };

    function selectedLines() {
      return lines.filter((line) => {
        if (state.region !== "all" && line.region !== state.region) return false;
        if (state.sector !== "all" && line.sector !== state.sector) return false;
        if (state.group !== "all" && String(line.group) !== String(state.group)) return false;
        return true;
      });
    }

    function aggregate(picked) {
      const map = new Map();
      let salesTotal = 0;
      picked.forEach((line) => {
        let row = map.get(line.rep);
        if (!row) {
          row = {
            rep: line.rep,
            region: line.region,
            qty: 0,
            salesValue: 0,
            profit: 0,
            returns: 0,
            jul: 0,
            aug: 0,
            sep: 0,
            oct: 0,
            customers: new Set(),
          };
          map.set(line.rep, row);
        }
        row.qty += line.qty;
        row.salesValue += line.salesValue;
        row.profit += line.profit;
        row.returns += line.returns;
        if (line.month === 7) row.jul += line.qty;
        else if (line.month === 8) row.aug += line.qty;
        else if (line.month === 9) row.sep += line.qty;
        else if (line.month === 10) row.oct += line.qty;
        if (line.customer) row.customers.add(line.customer);
        salesTotal += line.salesValue;
      });
      return [...map.values()].map((row) => ({
        rep: row.rep,
        region: row.region,
        qty: row.qty,
        salesValue: row.salesValue,
        cogs: row.salesValue - row.profit,
        profit: row.profit,
        margin: Math.abs(row.salesValue) > 0.005 ? row.profit / row.salesValue : null,
        jul: row.jul,
        aug: row.aug,
        sep: row.sep,
        oct: row.oct,
        customers: row.customers.size,
        returns: row.returns,
        salesShare: salesTotal ? row.salesValue / salesTotal : null,
      })).filter((row) => Math.abs(row.qty) > 1e-6 || Math.abs(row.salesValue) > 0.005 || Math.abs(row.profit) > 0.005);
    }

    function draw() {
      const picked = selectedLines();
      const view = aggregate(picked);
      const sales = picked.reduce((sum, line) => sum + line.salesValue, 0);
      const qty = picked.reduce((sum, line) => sum + line.qty, 0);
      const profit = picked.reduce((sum, line) => sum + line.profit, 0);
      const returns = picked.reduce((sum, line) => sum + line.returns, 0);
      const octProfit = picked.reduce((sum, line) => sum + (line.month === 10 ? line.profit : 0), 0);
      const people = new Set();
      picked.forEach((line) => {
        if (line.customer) people.add(line.customer);
      });
      const margin = Math.abs(sales) > 0.005 ? profit / sales : null;
      document.getElementById("rep-kpis").innerHTML = kpis([
        { label: "قيمة المبيعات", html: num(sales, "money") },
        { label: "صافي الكمية", html: num(qty, "qty"), note: `مرتجعات ${fmtQty(Math.abs(returns))}` },
        { label: "صافي الربح", html: num(profit, "profit"), tone: profit >= 0 ? "good" : "bad", note: `هامش ${fmtPct(margin)}` },
        { label: "المندوبون", html: num(view.length, "qty") },
        { label: "العملاء", html: num(people.size, "qty"), note: "بلا تكرار" },
        { label: "أكتوبر", html: num(octProfit, "profit"), note: "صافي ربح الشهر" },
      ]);
      const groupLabel = state.group === "all" ? "كل المجموعات" : R.groups.find((group) => String(group.id) === String(state.group)).name;
      const sectorLabel = state.sector === "all" ? "كل القطاعات" : state.sector;
      const regionLabel = state.region === "all" ? "كل المناطق" : state.region;
      document.getElementById("rep-banner").textContent = `التصفية المطبقة: ${regionLabel}، ${sectorLabel}، ${groupLabel}.`;
      document.getElementById("rep-bars").innerHTML = view.length
        ? (() => {
          const clusters = new Map();
          view.forEach((row) => {
            const region = row.region || "بدون منطقة";
            if (!clusters.has(region)) clusters.set(region, []);
            clusters.get(region).push(row);
          });
          const rankedClusters = [...clusters.entries()]
            .map(([region, rows]) => ({
              region,
              sales: rows.reduce((sum, row) => sum + row.salesValue, 0),
              rows: rows.slice().sort((a, b) => b.salesValue - a.salesValue),
            }))
            .sort((a, b) => b.sales - a.sales || a.region.localeCompare(b.region, "ar"));
          const scale = Math.max(...view.map((row) => Math.abs(row.salesValue)), 0.0001);
          return rankedClusters.map((cluster) => `
            <div class="bar-cluster">
              <h3 class="cluster-title">${esc(cluster.region)} <span class="cluster-meta">${num(cluster.sales, "money")} · ${fmtQty(cluster.rows.length)} مندوب</span></h3>
              ${hbars(cluster.rows, (row) => row.rep, (row) => row.salesValue, (value) => num(value, "money"), scale)}
            </div>`).join("");
        })()
        : `<p class="lead">لا توجد مبيعات لهذا الاختيار.</p>`;
      mountTable(document.getElementById("rep-table"), repColumns, view, state, draw);
    }

    select.addEventListener("change", () => {
      state.region = select.value;
      draw();
    });
    document.getElementById("rep-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("rep-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#rep-groups button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    draw();
  }

  const profitColumns = [
    { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
    { key: "atwarQty", label: "كمية أطوار", type: "num", html: (row) => num(row.atwarQty, "qty") },
    { key: "atwarSales", label: "مبيعات أطوار", type: "num", html: (row) => num(row.atwarSales, "money") },
    { key: "atwarProfit", label: "ربح أطوار", type: "num", html: (row) => num(row.atwarProfit, "profit") },
    { key: "atwarMargin", label: "هامش أطوار", type: "num", html: (row) => num(row.atwarMargin, "pct") },
    { key: "tiradorQty", label: "كمية تيرادور", type: "num", html: (row) => num(row.tiradorQty, "qty") },
    { key: "tiradorSales", label: "مبيعات تيرادور", type: "num", html: (row) => num(row.tiradorSales, "money") },
    { key: "tiradorProfit", label: "ربح تيرادور", type: "num", html: (row) => num(row.tiradorProfit, "profit") },
    { key: "tiradorMargin", label: "هامش تيرادور", type: "num", html: (row) => num(row.tiradorMargin, "pct") },
    { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
  ];

  function itemList(rows) {
    if (!rows.length) return "<p class='lead'>لا توجد أصناف في هذه القائمة.</p>";
    return `<table class="mini"><thead><tr><th>الصنف</th><th class="numcol">الكمية</th><th class="numcol">المبيعات</th><th class="numcol">الربح</th></tr></thead><tbody>${
      rows.map((row) => `<tr>
        <td class="clip"><span class="sku">${esc(row.sku)}</span> — ${esc(row.name)}</td>
        <td class="numcol">${num(row.qty, "qty")}</td>
        <td class="numcol">${num(row.salesValue, "money")}</td>
        <td class="numcol">${num(row.profit, "profit")}</td>
      </tr>`).join("")
    }</tbody></table>`;
  }

  const TIRADOR_OPEX_RATE = 0.3;

  function withTiradorOpex(profit, salesValue) {
    const provision = (salesValue || 0) * TIRADOR_OPEX_RATE;
    const net = profit - provision;
    return {
      profit: net,
      provision,
      margin: salesValue ? net / salesValue : null,
    };
  }

  function companyCard(title, legal, totals) {
    const after = totals.provision != null;
    const provision = after
      ? `<div><dt>مخصص المصاريف</dt><dd>${num(totals.provision, "money")}</dd></div>`
      : "";
    return `<article class="company">
      <h2>${esc(title)}</h2>
      <p class="sub">${esc(legal)}</p>
      <dl class="stat-list">
        <div><dt>قيمة المبيعات</dt><dd>${num(totals.salesValue, "money")}</dd></div>
        <div><dt>تكلفة المبيعات</dt><dd>${num(totals.cogs, "money")}</dd></div>
        ${provision}
        <div><dt>${after ? "صافي الربح بعد المخصص" : "صافي الربح"}</dt><dd>${num(totals.profit, "profit")}</dd></div>
        <div><dt>${after ? "الهامش بعد المخصص" : "الهامش"}</dt><dd>${num(totals.margin, "pct")}</dd></div>
        <div><dt>صافي الكمية</dt><dd>${num(totals.qty, "qty")}</dd></div>
        <div><dt>العملاء</dt><dd>${num(totals.customers, "qty")}</dd></div>
      </dl>
    </article>`;
  }

  function renderProfit() {
    const state = { opex: false, sort: "profit", dir: 1 };
    const app = document.getElementById("app");

    function tiradorTotals() {
      const base = R.tirador.totals;
      if (!state.opex) return base;
      const adjusted = withTiradorOpex(base.profit, base.salesValue);
      return { ...base, profit: adjusted.profit, margin: adjusted.margin, provision: adjusted.provision };
    }

    function months() {
      return R.profit.months.map((row) => {
        if (!state.opex) return row;
        return { ...row, tiradorProfit: withTiradorOpex(row.tiradorProfit, row.tiradorSales).profit };
      });
    }

    function sectors() {
      return R.profit.sectors.map((row) => {
        if (!state.opex) return row;
        const adjusted = withTiradorOpex(row.tiradorProfit, row.tiradorSales);
        return {
          ...row,
          tiradorProfit: adjusted.profit,
          tiradorMargin: adjusted.margin,
          profit: row.atwarProfit + adjusted.profit,
        };
      });
    }

    function tiradorItems(rows, loss) {
      if (!state.opex) return rows;
      return rows
        .map((row) => ({ ...row, profit: withTiradorOpex(row.profit, row.salesValue).profit }))
        .sort((a, b) => (loss ? a.profit - b.profit : b.profit - a.profit));
    }

    function columns() {
      if (!state.opex) return profitColumns;
      return profitColumns.map((col) => {
        if (col.key === "tiradorProfit") return { ...col, label: "ربح تيرادور بعد المخصص" };
        if (col.key === "tiradorMargin") return { ...col, label: "هامش تيرادور بعد المخصص" };
        return col;
      });
    }

    function draw() {
      const monthRows = months();
      const profitLabel = state.opex ? "ربح تيرادور بعد المخصص" : "ربح تيرادور";
      app.innerHTML = `
        <label class="check-option">
          <input type="checkbox" id="opex-toggle"${state.opex ? " checked" : ""}>
          <span>
            خصم مخصص المصاريف التشغيلية التقديرية من نتائج تيرادور
            <small>المخصص يساوي 30% من إيراد تيرادور، ويُطرح من الربح قبل حساب الهامش. نتائج أطوار تبقى كما هي، ومجموع الأشهر والقطاعات يبقى مطابقاً لإجمالي تيرادور.</small>
          </span>
        </label>
        <div class="split">
          ${companyCard("أطوار", "مؤسسة أطوار للتجارة", R.atwar.totals)}
          ${companyCard("تيرادور", "مؤسسة لوازم الأبواب للتجارة", tiradorTotals())}
        </div>
        <section class="section">
          <h2>الربح حسب الشهر</h2>
          <p class="lead">${esc(R.meta.periodNote)}</p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>الشهر</th>
                  <th class="numcol">كمية أطوار</th>
                  <th class="numcol">مبيعات أطوار</th>
                  <th class="numcol">ربح أطوار</th>
                  <th class="numcol">كمية تيرادور</th>
                  <th class="numcol">مبيعات تيرادور</th>
                  <th class="numcol">${profitLabel}</th>
                </tr>
              </thead>
              <tbody>
                ${monthRows.map((row) => `<tr>
                  <td>${esc(row.month)}${row.partial ? " (جزئي)" : ""}</td>
                  <td class="numcol">${num(row.atwarQty, "qty")}</td>
                  <td class="numcol">${num(row.atwarSales, "money")}</td>
                  <td class="numcol">${num(row.atwarProfit, "profit")}</td>
                  <td class="numcol">${num(row.tiradorQty, "qty")}</td>
                  <td class="numcol">${num(row.tiradorSales, "money")}</td>
                  <td class="numcol">${num(row.tiradorProfit, "profit")}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>
        <section class="section">
          <h2>الربح حسب القطاع</h2>
          <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
          <div id="profit-table"></div>
        </section>
        <section class="section">
          <div class="pair">
            <div>
              <h2>أعلى ربح في أطوار</h2>
              ${itemList(R.profit.atwarGainers)}
              <h2 style="margin-top:1rem">أكبر خسارة في أطوار</h2>
              ${itemList(R.profit.atwarLosers)}
            </div>
            <div>
              <h2>${state.opex ? "أعلى ربح في تيرادور بعد المخصص" : "أعلى ربح في تيرادور"}</h2>
              ${itemList(tiradorItems(R.profit.tiradorGainers))}
              <h2 style="margin-top:1rem">${state.opex ? "أكبر خسارة في تيرادور بعد المخصص" : "أكبر خسارة في تيرادور"}</h2>
              ${itemList(tiradorItems(R.profit.tiradorLosers, true))}
            </div>
          </div>
        </section>`;
      document.getElementById("opex-toggle").addEventListener("change", (event) => {
        state.opex = event.target.checked;
        draw();
      });
      mountTable(document.getElementById("profit-table"), columns(), sectors(), state, draw);
    }

    draw();
  }

  function sectorTrend(row) {
    const aug = row.aug || 0;
    const sep = row.sep || 0;
    const oct = row.oct || 0;
    const nov = row.nov || 0;
    const up1 = sep > aug + 0.05;
    const down1 = sep < aug - 0.05;
    const up2 = oct > sep + 0.05;
    const down2 = oct < sep - 0.05;
    const flat = Math.abs(oct - aug) < 0.5 && Math.abs(sep - aug) < 0.5;
    let kind = "flat";
    let label = "ثبات";
    if (!flat && up1 && down2) {
      kind = "turn";
      label = "تصاعد ثم تقلص";
    } else if (!flat && down1 && up2) {
      kind = "turn";
      label = "تقلص ثم تصاعد";
    } else if (!flat && oct > aug && !down1 && !down2) {
      kind = "up";
      label = "تصاعد متصل";
    } else if (!flat && oct < aug && !up1 && !up2) {
      kind = "down";
      label = "تقلص متصل";
    } else if (!flat && oct > aug) {
      kind = "up";
      label = "تصاعد في المحصلة";
    } else if (!flat && oct < aug) {
      kind = "down";
      label = "تقلص في المحصلة";
    }
    return {
      name: row.name,
      aug,
      sep,
      oct,
      nov,
      d1: sep - aug,
      d2: oct - sep,
      d3: nov - oct,
      dQ: oct - aug,
      p1: aug ? (sep - aug) / aug : null,
      p2: sep ? (oct - sep) / sep : null,
      p3: oct ? (nov - oct) / oct : null,
      pQ: aug ? (oct - aug) / aug : null,
      kind,
      label,
    };
  }

  function sparkline(...values) {
    if (!values.length) return "";
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = values.length > 1 ? 28 : 0;
    const width = 12 + step * Math.max(values.length - 1, 0);
    const points = values.map((value, index) => {
      const x = 6 + index * step;
      const y = 26 - ((value - min) / span) * 20;
      return `${x},${y.toFixed(1)}`;
    }).join(" ");
    const first = values[0];
    const last = values[values.length - 1];
    const color = last > first ? "#0c6844" : last < first ? "#9b2c2c" : "#2C4C7C";
    return `<svg class="spark" viewBox="0 0 ${width} 32" width="${width}" height="32" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="${points}"/></svg>`;
  }

  function trendBadge(row) {
    return `<span class="trend ${row.kind}">${esc(row.label)}</span>`;
  }

  const trendColumns = [
    { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
    { key: "path", label: "المسار", type: "text", nosort: true, html: (row) => sparkline(row.aug, row.sep, row.oct, row.nov) },
    { key: "label", label: "الاتجاه", type: "text", html: (row) => trendBadge(row) },
    { key: "aug", label: "أغسطس", type: "num", html: (row) => num(row.aug, "qty") },
    { key: "sep", label: "سبتمبر", type: "num", html: (row) => num(row.sep, "qty") },
    { key: "oct", label: "أكتوبر", type: "num", html: (row) => num(row.oct, "qty") },
    { key: "nov", label: "نوفمبر", type: "num", html: (row) => num(row.nov, "qty") },
    { key: "d1", label: "سبتمبر − أغسطس", type: "num", html: (row) => num(row.d1, "deltaQty") },
    { key: "p1", label: "نسبة سبتمبر", type: "num", html: (row) => num(row.p1, "deltaPct") },
    { key: "d2", label: "أكتوبر − سبتمبر", type: "num", html: (row) => num(row.d2, "deltaQty") },
    { key: "p2", label: "نسبة أكتوبر", type: "num", html: (row) => num(row.p2, "deltaPct") },
    { key: "d3", label: "نوفمبر − أكتوبر", type: "num", html: (row) => num(row.d3, "deltaQty") },
    { key: "p3", label: "نسبة نوفمبر", type: "num", html: (row) => num(row.p3, "deltaPct") },
    { key: "dQ", label: "أكتوبر − أغسطس", type: "num", html: (row) => num(row.dQ, "deltaQty") },
    { key: "pQ", label: "محصلة الأشهر الثلاثة", type: "num", html: (row) => num(row.pQ, "deltaPct") },
  ];

  const COST_MONTH_DEFS = [
    { id: 7, key: "jul", label: "يوليو" },
    { id: 8, key: "aug", label: "أغسطس" },
    { id: 9, key: "sep", label: "سبتمبر" },
    { id: 10, key: "oct", label: "أكتوبر" },
    { id: 11, key: "nov", label: "نوفمبر" },
    { id: 12, key: "dec", label: "ديسمبر" },
  ];

  function completeCostMonths() {
    const paceMonths = (R.pace && R.pace.months) || [];
    return COST_MONTH_DEFS.filter((def) => {
      const pace = paceMonths.find((month) => Number(month.id) === def.id);
      if (pace) return !pace.partial;
      return R.items.some((item) => Object.prototype.hasOwnProperty.call(item, def.key));
    });
  }

  function displayCostMonths() {
    const complete = completeCostMonths();
    const paceMonths = (R.pace && R.pace.months) || [];
    const partial = COST_MONTH_DEFS.filter((def) => {
      const pace = paceMonths.find((month) => Number(month.id) === def.id);
      return pace && pace.partial;
    }).map((def) => ({ ...def, label: `${def.label} (جزئي)`, partial: true }));
    const seen = new Set(complete.map((month) => month.key));
    return [...complete, ...partial.filter((month) => !seen.has(month.key))];
  }

  function monthCostBySector(months) {
    const map = new Map();
    R.sectors.forEach((sector) => {
      const costs = {};
      months.forEach((month) => {
        costs[month.key] = 0;
      });
      map.set(sector.name, {
        name: sector.name,
        openValue: sector.openValue || 0,
        costs,
      });
    });
    R.items.forEach((item) => {
      const name = item.sector || "بدون قطاع";
      let row = map.get(name);
      if (!row) {
        const costs = {};
        months.forEach((month) => {
          costs[month.key] = 0;
        });
        row = { name, openValue: 0, costs };
        map.set(name, row);
      }
      const unit = item.unitCost || 0;
      months.forEach((month) => {
        row.costs[month.key] += (item[month.key] || 0) * unit;
      });
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }

  function monthCostBundle(months) {
    const selected = months || completeCostMonths();
    const rows = monthCostBySector(selected);
    const openTotal = R.totals.openValue || rows.reduce((sum, row) => sum + (row.openValue || 0), 0);
    const monthTotals = {};
    selected.forEach((month) => {
      monthTotals[month.key] = rows.reduce((sum, row) => sum + (row.costs[month.key] || 0), 0);
    });
    const completeKeys = new Set(completeCostMonths().map((month) => month.key));
    const spanMonths = selected.filter((month) => completeKeys.has(month.key));
    const compareMonths = spanMonths.length ? spanMonths : selected;
    const enriched = rows.map((row) => {
      const cleared = selected.reduce((sum, month) => sum + (row.costs[month.key] || 0), 0);
      const first = compareMonths[0] ? row.costs[compareMonths[0].key] || 0 : 0;
      const last = compareMonths.length ? row.costs[compareMonths[compareMonths.length - 1].key] || 0 : 0;
      const prev = compareMonths.length > 1 ? row.costs[compareMonths[compareMonths.length - 2].key] || 0 : 0;
      return {
        ...row,
        cleared,
        ofOpen: row.openValue ? cleared / row.openValue : null,
        spanDelta: last - first,
        spanPct: first ? (last - first) / Math.abs(first) : null,
        stepDelta: last - prev,
        stepPct: prev ? (last - prev) / Math.abs(prev) : null,
      };
    });
    const clearedTotal = enriched.reduce((sum, row) => sum + row.cleared, 0);
    return { months: selected, rows: enriched, openTotal, monthTotals, clearedTotal };
  }

  function monthCostMatrixHtml(bundle) {
    const data = bundle || monthCostBundle(displayCostMonths());
    const { months, rows, openTotal, monthTotals, clearedTotal } = data;
    if (!months.length) return `<p class="lead">لا توجد أشهر لعرض تكلفة المباع.</p>`;
    const head = months.map((month) => `<th class="numcol">${esc(month.label)}</th>`).join("");
    const body = rows.map((row) => {
      const cells = months.map((month) => {
        const cost = row.costs[month.key] || 0;
        const total = monthTotals[month.key] || 0;
        const share = total ? cost / total : null;
        const note = month.partial ? "من الشهر الحالي" : "من الشهر";
        return `<td class="numcol">${num(cost, "money")}<span class="qty-meta">${num(share, "pct")} ${note}</span></td>`;
      }).join("");
      return `<tr><td class="stick">${esc(row.name)}<span class="qty-meta">${num(row.cleared, "money")} · ${num(row.ofOpen, "pct")} من افتتاح القطاع</span></td>${cells}</tr>`;
    }).join("");
    const foot = months.map((month) => {
      const cost = monthTotals[month.key] || 0;
      const ofOpen = openTotal ? cost / openTotal : null;
      return `<td class="numcol">${num(cost, "money")}<span class="qty-meta">${num(ofOpen, "pct")} من الافتتاح</span></td>`;
    }).join("");
    const footOpen = openTotal ? clearedTotal / openTotal : null;
    return `<div class="table-wrap open"><table class="matrix">
      <thead><tr><th class="stick">القطاع</th>${head}</tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td class="stick">الإجمالي<span class="qty-meta">${num(clearedTotal, "money")} · ${num(footOpen, "pct")} من الافتتاح</span></td>${foot}</tr></tfoot>
    </table></div>`;
  }

  function costReadingHtml(bundle) {
    const { months, rows, openTotal, monthTotals, clearedTotal } = bundle;
    if (!months.length) return `<p>لا توجد أشهر مكتملة لتلخيص تكلفة المباع.</p>`;
    const path = months.map((month) => `${esc(month.label)} ${num(monthTotals[month.key], "money")}`).join("، ثم ");
    const first = months[0];
    const last = months[months.length - 1];
    const firstTotal = monthTotals[first.key] || 0;
    const lastTotal = monthTotals[last.key] || 0;
    const spanPct = firstTotal ? (lastTotal - firstTotal) / Math.abs(firstTotal) : null;
    const ofOpen = openTotal ? clearedTotal / openTotal : null;
    const rising = rows.filter((row) => row.spanDelta > 0.005).length;
    const falling = rows.filter((row) => row.spanDelta < -0.005).length;
    const topUp = rows.filter((row) => row.spanDelta > 0).slice().sort((a, b) => b.spanDelta - a.spanDelta).slice(0, 3);
    const topDown = rows.filter((row) => row.spanDelta < 0).slice().sort((a, b) => a.spanDelta - b.spanDelta).slice(0, 3);
    const topCleared = rows.slice().sort((a, b) => (b.ofOpen || -1) - (a.ofOpen || -1))[0];
    function sectorList(list) {
      if (!list.length) return "لا يوجد";
      return list.map((row) => `${esc(row.name)} (${num(row.spanDelta, "money")}، ${num(row.spanPct, "deltaPct")})`).join("، ");
    }
    let stepNote = "";
    if (months.length > 1) {
      const prev = months[months.length - 2];
      const prevTotal = monthTotals[prev.key] || 0;
      const stepPct = prevTotal ? (lastTotal - prevTotal) / Math.abs(prevTotal) : null;
      const stepUp = rows.filter((row) => row.stepDelta > 0).slice().sort((a, b) => b.stepDelta - a.stepDelta)[0];
      const stepDown = rows.filter((row) => row.stepDelta < 0).slice().sort((a, b) => a.stepDelta - b.stepDelta)[0];
      stepNote = `<p>من ${esc(prev.label)} إلى ${esc(last.label)} تحركت تكلفة المباع الإجمالية ${num(lastTotal - prevTotal, "money")} (${num(stepPct, "deltaPct")}). أبرز نمو شهري في ${esc(stepUp ? stepUp.name : "—")} (${num(stepUp ? stepUp.stepDelta : null, "money")})، وأبرز تراجع في ${esc(stepDown ? stepDown.name : "—")} (${num(stepDown ? stepDown.stepDelta : null, "money")}).</p>`;
    }
    return `
      <p>تكلفة المباع عبر الأشهر المكتملة: ${path}. المحصلة من ${esc(first.label)} إلى ${esc(last.label)} ${num(spanPct, "deltaPct")} (${num(lastTotal - firstTotal, "money")}). إجمالي التصريف ${num(clearedTotal, "money")} بما يعادل ${num(ofOpen, "pct")} من تكلفة الافتتاح.</p>
      <p>من ${esc(first.label)} إلى ${esc(last.label)}: تصاعدت تكلفة المباع في ${num(rising, "qty")} قطاعاً، وتراجعت في ${num(falling, "qty")}. أبرز القطاعات نمواً: ${sectorList(topUp)}. أبرز القطاعات تراجعاً: ${sectorList(topDown)}.</p>
      ${stepNote}
      <p>أعلى نسبة تصريف من افتتاح القطاع: ${esc(topCleared ? topCleared.name : "—")} بمعدل ${num(topCleared ? topCleared.ofOpen : null, "pct")} (${num(topCleared ? topCleared.cleared : null, "money")}).</p>`;
  }

  function renderHaraka() {
    const rows = R.sectors.map(sectorTrend);
    const costBundle = monthCostBundle(completeCostMonths());
    const displayBundle = monthCostBundle(displayCostMonths());
    const costMonths = costBundle.months;
    const displayMonths = displayBundle.months;
    const costMonthLabels = displayMonths.map((month) => month.label).join(" و");
    const prevMonth = costMonths.length > 1 ? costMonths[costMonths.length - 2] : null;
    const lastMonth = costMonths.length ? costMonths[costMonths.length - 1] : null;
    const prevCost = prevMonth ? costBundle.monthTotals[prevMonth.key] || 0 : 0;
    const lastCost = lastMonth ? costBundle.monthTotals[lastMonth.key] || 0 : 0;
    const costDelta = lastCost - prevCost;
    const costPct = prevCost ? costDelta / Math.abs(prevCost) : null;
    const prevQty = prevMonth ? R.totals[prevMonth.key] || 0 : 0;
    const lastQty = lastMonth ? R.totals[lastMonth.key] || 0 : 0;
    const qtyDelta = lastQty - prevQty;
    const qtyPct = prevQty ? qtyDelta / Math.abs(prevQty) : null;
    const stepRising = costBundle.rows.filter((row) => row.stepDelta > 0.005).length;
    const stepFalling = costBundle.rows.filter((row) => row.stepDelta < -0.005).length;
    const lastOfOpen = costBundle.openTotal ? lastCost / costBundle.openTotal : null;
    const compareNote = prevMonth && lastMonth
      ? `البطاقات تقارن ${lastMonth.label} بالشهر الذي يسبقه (${prevMonth.label}).`
      : "البطاقات تعرض آخر شهر مكتمل عند توفر شهر سابق للمقارنة.";
    const app = document.getElementById("app");
    app.innerHTML = `
      ${kpis([
        { label: prevMonth ? prevMonth.label : "الشهر السابق", html: num(prevCost, "money"), note: `كمية ${fmtQty(prevQty)}` },
        {
          label: lastMonth ? lastMonth.label : "آخر شهر",
          html: num(lastCost, "money"),
          note: prevMonth ? `${num(costPct, "deltaPct")} عن ${prevMonth.label}` : `كمية ${fmtQty(lastQty)}`,
          tone: costDelta >= 0 ? "good" : "bad",
        },
        {
          label: "التغير بالتكلفة",
          html: num(costDelta, "money"),
          note: prevMonth && lastMonth ? `${prevMonth.label} → ${lastMonth.label}` : "يلزم شهران مكتملان",
          tone: costDelta >= 0 ? "good" : "bad",
        },
        {
          label: "التغير بالكمية",
          html: num(qtyDelta, "deltaQty"),
          note: num(qtyPct, "deltaPct"),
          tone: qtyDelta >= 0 ? "good" : "bad",
        },
        { label: "قطاعات صاعدة عن السابق", html: num(stepRising, "qty"), tone: "good", note: lastMonth && prevMonth ? `${lastMonth.label} مقابل ${prevMonth.label}` : "" },
        { label: "قطاعات هابطة عن السابق", html: num(stepFalling, "qty"), tone: "bad", note: `حصة آخر شهر من الافتتاح ${fmtPct(lastOfOpen)}` },
      ])}
      <div class="note">
        ${esc(compareNote)}
        ملخص قراءة الحركة أدناه مبني على تكلفة المباع للأشهر المكتملة في الجدول.
      </div>
      <section class="section">
        <h2>قراءة الحركة</h2>
        ${costReadingHtml(costBundle)}
      </section>
      <section class="section">
        <h2>تكلفة المباع حسب القطاع والشهر</h2>
        <p class="lead">بجانب اسم القطاع: إجمالي تكلفة التصريف للأشهر المعروضة ونسبته من تكلفة افتتاح القطاع. لكل شهر: تكلفة المباع ونسبتها من إجمالي ذلك الشهر. صف الإجمالي يعرض مجموع الشهر ونسبته من إجمالي تكلفة الافتتاح. الأشهر المعروضة الآن: ${esc(costMonthLabels)}.</p>
        <div class="toolbar">
          <button type="button" id="month-cost-export" class="action">تصدير تكلفة المباع إلى إكسل</button>
        </div>
        <p class="scroll-hint">عمود الشهر الحالي يظهر جزئياً حتى يكتمل الشهر في بيانات التقرير. البطاقات وقراءة الحركة تعتمد الأشهر المكتملة فقط.</p>
        <div id="month-cost-table">${monthCostMatrixHtml(displayBundle)}</div>
      </section>
      <section class="section">
        <div class="pair">
          <div>
            <h2>التغير بالكمية</h2>
            <p class="lead">أكتوبر ناقص أغسطس. الشريط الأخضر تصاعد، والأحمر تقلص.</p>
            <div id="qty-bars"></div>
          </div>
          <div>
            <h2>التغير بالنسبة</h2>
            <p class="lead">نسبة أكتوبر إلى أغسطس. الشريط يمتد حتى 150٪، وما زاد عن ذلك يملأ الشريط وتبقى النسبة مكتوبة. النسبة تكبر في القطاعات الصغيرة حتى لو كانت الكمية المضافة قليلة.</p>
            <div id="pace-bars"></div>
          </div>
        </div>
      </section>
      <section class="section">
        <h2>تفصيل القطاعات</h2>
        <div class="chips" id="trend-views">
          <button type="button" data-view="all" aria-pressed="true">الكل</button>
          <button type="button" data-view="up" aria-pressed="false">محصلة صاعدة</button>
          <button type="button" data-view="down" aria-pressed="false">محصلة هابطة</button>
          <button type="button" data-view="turn" aria-pressed="false">انعكاس</button>
        </div>
        <p class="meta-line" id="trend-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. المسار يرسم أغسطس ثم سبتمبر ثم أكتوبر ثم نوفمبر. محصلة الأشهر الثلاثة تبقى من أغسطس إلى أكتوبر.</p>
        <div id="trend-table"></div>
      </section>`;

    const state = { sort: "dQ", dir: -1, view: "all" };

    function exportMonthCostWorkbook() {
      const { months, rows: costRows, openTotal, monthTotals, clearedTotal } = displayBundle;
      if (!months.length) return;
      function cellXml(value) {
        if (value == null || value === "") return `<Cell><Data ss:Type="String"></Data></Cell>`;
        if (typeof value === "number" && Number.isFinite(value)) {
          return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
        }
        return `<Cell><Data ss:Type="String">${esc(value)}</Data></Cell>`;
      }
      const headers = [
        "القطاع",
        "التكلفة الافتتاحية",
        ...months.map((month) => month.label),
        "إجمالي تكلفة المباع",
        "نسبة التصريف من الافتتاح",
      ];
      const body = costRows.map((row) => {
        const values = [
          row.name,
          row.openValue || 0,
          ...months.map((month) => row.costs[month.key] || 0),
          row.cleared || 0,
          row.ofOpen == null ? "" : row.ofOpen,
        ];
        return `<Row>${values.map(cellXml).join("")}</Row>`;
      }).join("");
      const footValues = [
        "الإجمالي",
        openTotal || 0,
        ...months.map((month) => monthTotals[month.key] || 0),
        clearedTotal || 0,
        openTotal ? clearedTotal / openTotal : "",
      ];
      const foot = `<Row>${footValues.map(cellXml).join("")}</Row>`;
      const head = `<Row>${headers.map((label) => `<Cell><Data ss:Type="String">${esc(label)}</Data></Cell>`).join("")}</Row>`;
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="تكلفة المباع">
  <Table>${head}${body}${foot}</Table>
 </Worksheet>
</Workbook>`;
      const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `تكلفة_المباع_حسب_القطاع_والشهر_${stamp}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    function visible() {
      if (state.view === "up") return rows.filter((row) => row.dQ > 0);
      if (state.view === "down") return rows.filter((row) => row.dQ < 0);
      if (state.view === "turn") return rows.filter((row) => row.kind === "turn");
      return rows;
    }
    function drawBars() {
      const current = visible();
      const byQty = current.slice().sort((a, b) => b.dQ - a.dQ);
      const byPace = current.filter((row) => row.pQ != null).slice().sort((a, b) => b.pQ - a.pQ);
      document.getElementById("qty-bars").innerHTML = hbars(byQty, (row) => row.name, (row) => row.dQ, (value) => num(value, "deltaQty"));
      document.getElementById("pace-bars").innerHTML = hbars(byPace, (row) => row.name, (row) => row.pQ, (value) => num(value, "deltaPct"), 1.5);
    }
    function drawTable() {
      const current = visible();
      const added = current.reduce((sum, row) => sum + Math.max(row.dQ, 0), 0);
      const cut = current.reduce((sum, row) => sum + Math.min(row.dQ, 0), 0);
      document.getElementById("trend-meta").innerHTML = `القطاعات المعروضة ${num(current.length, "qty")}. كمية مضافة ${num(added, "deltaQty")}، وكمية متراجعة ${num(cut, "deltaQty")}.`;
      mountTable(document.getElementById("trend-table"), trendColumns, current, state, drawTable);
    }
    document.getElementById("month-cost-export").addEventListener("click", exportMonthCostWorkbook);
    document.getElementById("trend-views").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.view = button.dataset.view;
      document.querySelectorAll("#trend-views button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      drawBars();
      drawTable();
    });
    drawBars();
    drawTable();
  }

  const MONTH_OPTIONS = [
    [0, "كل الأشهر"],
    [7, "يوليو"],
    [8, "أغسطس"],
    [9, "سبتمبر"],
    [10, "أكتوبر"],
    [11, "نوفمبر"],
    [12, "ديسمبر (جزئي)"],
  ];

  function monthOptions() {
    return MONTH_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
  }

  function sectorOptions() {
    return R.sectors.map((row) => `<option value="${esc(row.name)}">${esc(row.name)}</option>`).join("");
  }

  function branchName(rep) {
    const found = R.tirador.branches.find((row) => row.rep === rep);
    if (!found || !found.warehouse) return rep;
    return found.warehouse.replace(/^مستودع\s+/, "");
  }

  function renderBranchSectors() {
    const branchSet = new Set([
      ...R.tirador.branches.map((row) => row.rep),
      ...R.tiradorGrid.sales.map((row) => row.branch),
      ...R.tiradorGrid.stock.map((row) => row.branch),
    ]);
    const branches = [...branchSet].sort((a, b) => branchName(a).localeCompare(branchName(b), "ar"));
    const app = document.getElementById("app");
    app.innerHTML = `
      <div id="branch-kpis"></div>
      <p id="filter-banner" class="note" hidden></p>
      <div class="note">المخزون رصيد حالي للأصناف الراكدة، ولا يتغير عند اختيار شهر. التصفية بالشهر تغيّر المبيعات فقط. ${esc(R.meta.periodNote)}.</div>
      <section class="section">
        <div class="toolbar">
          <label class="field">القطاع
            <select id="filter-sector"><option value="all">كل القطاعات</option>${sectorOptions()}</select>
          </label>
          <label class="field">الفرع
            <select id="filter-branch"><option value="all">كل الفروع</option>${branches.map((rep) => `<option value="${esc(rep)}">${esc(branchName(rep))}</option>`).join("")}</select>
          </label>
          <label class="field">الشهر
            <select id="filter-month">${monthOptions()}</select>
          </label>
        </div>
        <p class="meta-line" id="branch-meta"></p>
      </section>
      <section class="section">
        <h2>إجمالي الفروع</h2>
        <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
        <div id="branch-total"></div>
      </section>
      <section class="section">
        <h2>إجمالي القطاعات</h2>
        <p class="lead">عدد الأصناف هنا يجمع فروع القطاع، فالصنف الموجود في فرعين يُحسب مرتين. الكمية والقيمة لا تُكرران.</p>
        <div id="sector-total"></div>
      </section>
      <section class="section">
        <h2>تفصيل الفرع والقطاع</h2>
        <p class="lead">الأعمدة فروع لوازم الأبواب، والصفوف قطاعات. القيمة إجمالي تكلفة المباع، وتحتها حصة الفرع من إجمالي تكلفة المباع للوازم في القطاع نفسه.</p>
        <div id="branch-detail"></div>
      </section>`;

    const filters = { sector: "all", branch: "all", month: 0 };
    const branchState = { sort: "salesValue", dir: -1 };
    const sectorState = { sort: "salesValue", dir: -1 };

    function collect() {
      const salesMap = new Map();
      for (const row of R.tiradorGrid.sales) {
        if (filters.sector !== "all" && row.sector !== filters.sector) continue;
        if (filters.branch !== "all" && row.branch !== filters.branch) continue;
        if (filters.month && row.month !== filters.month) continue;
        const key = `${row.branch}\0${row.sector}`;
        let cell = salesMap.get(key);
        if (!cell) {
          cell = { qty: 0, salesValue: 0, profit: 0, jul: 0, aug: 0, sep: 0, oct: 0 };
          salesMap.set(key, cell);
        }
        cell.qty += row.qty;
        cell.salesValue += row.salesValue;
        cell.profit += row.profit;
        if (row.month === 7) cell.jul += row.qty;
        else if (row.month === 8) cell.aug += row.qty;
        else if (row.month === 9) cell.sep += row.qty;
        else if (row.month === 10) cell.oct += row.qty;
      }
      const stockMap = new Map();
      for (const row of R.tiradorGrid.stock) {
        if (filters.sector !== "all" && row.sector !== filters.sector) continue;
        if (filters.branch !== "all" && row.branch !== filters.branch) continue;
        stockMap.set(`${row.branch}\0${row.sector}`, row);
      }
      const detail = [];
      for (const key of new Set([...salesMap.keys(), ...stockMap.keys()])) {
        const sale = salesMap.get(key);
        const held = stockMap.get(key);
        const [branch, sector] = key.split("\0");
        detail.push({
          branch,
          branchName: branchName(branch),
          sector,
          qty: sale ? sale.qty : 0,
          salesValue: sale ? sale.salesValue : 0,
          profit: sale ? sale.profit : 0,
          jul: sale ? sale.jul : 0,
          aug: sale ? sale.aug : 0,
          sep: sale ? sale.sep : 0,
          oct: sale ? sale.oct : 0,
          stockQty: held ? held.qty : 0,
          stockValue: held ? held.value : 0,
          skus: held ? held.skus : 0,
        });
      }
      return detail;
    }

    function rollup(rows, key) {
      const map = new Map();
      for (const row of rows) {
        const id = row[key];
        let acc = map.get(id);
        if (!acc) {
          acc = {
            name: key === "branch" ? row.branchName : row.sector,
            rep: row.branch,
            qty: 0,
            salesValue: 0,
            profit: 0,
            stockQty: 0,
            stockValue: 0,
            skus: 0,
          };
          map.set(id, acc);
        }
        acc.qty += row.qty;
        acc.salesValue += row.salesValue;
        acc.profit += row.profit;
        acc.stockQty += row.stockQty;
        acc.stockValue += row.stockValue;
        acc.skus += row.skus;
      }
      return [...map.values()];
    }

    const branchColumns = [
      { key: "name", label: "الفرع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
      { key: "rep", label: "المشرف", type: "text", clip: true, html: (row) => esc(row.rep) },
      { key: "qty", label: "كمية البيع", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "salesValue", label: "قيمة البيع", type: "num", html: (row) => num(row.salesValue, "money") },
      { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
      { key: "stockQty", label: "المخزون الحالي", type: "num", html: (row) => num(row.stockQty, "qty") },
      { key: "stockValue", label: "قيمة المخزون", type: "num", html: (row) => num(row.stockValue, "money") },
      { key: "skus", label: "أصناف راكدة", type: "num", html: (row) => num(row.skus, "qty") },
    ];
    const sectorColumns = [
      { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
      { key: "qty", label: "كمية البيع", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "salesValue", label: "قيمة البيع", type: "num", html: (row) => num(row.salesValue, "money") },
      { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
      { key: "stockQty", label: "المخزون الحالي", type: "num", html: (row) => num(row.stockQty, "qty") },
      { key: "stockValue", label: "قيمة المخزون", type: "num", html: (row) => num(row.stockValue, "money") },
      { key: "skus", label: "أصناف الفروع", type: "num", html: (row) => num(row.skus, "qty") },
    ];

    function costMatrix() {
      const cells = new Map();
      const sectorBase = new Map();
      for (const row of R.tiradorGrid.sales) {
        if (filters.month && row.month !== filters.month) continue;
        if (filters.sector !== "all" && row.sector !== filters.sector) continue;
        const cost = (row.salesValue || 0) - (row.profit || 0);
        sectorBase.set(row.sector, (sectorBase.get(row.sector) || 0) + cost);
        if (filters.branch !== "all" && row.branch !== filters.branch) continue;
        const key = `${row.branch}\0${row.sector}`;
        cells.set(key, (cells.get(key) || 0) + cost);
      }
      const order = new Map(R.sectors.map((sector, index) => [sector.name, index]));
      const sectorNames = [...sectorBase.keys()]
        .filter((name) => filters.branch === "all" || [...cells.keys()].some((key) => key.endsWith(`\0${name}`)))
        .sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999) || a.localeCompare(b, "ar"));
      const branchTotals = new Map();
      cells.forEach((cost, key) => {
        const branch = key.split("\0")[0];
        branchTotals.set(branch, (branchTotals.get(branch) || 0) + cost);
      });
      const branchNames = [...branchTotals.keys()].sort((a, b) => (branchTotals.get(b) - branchTotals.get(a)) || branchName(a).localeCompare(branchName(b), "ar"));
      const cellHtml = (cost, base) => {
        if (Math.abs(cost) < 0.005) return `<td class="numcol">—</td>`;
        const share = Math.abs(base) > 0.005 ? cost / base : null;
        return `<td class="numcol">${num(cost, "money")}<span class="qty-meta">${num(share, "pct")}</span></td>`;
      };
      const head = branchNames.map((branch) => `<th class="numcol branch-col">${esc(branchName(branch))}</th>`).join("");
      const body = sectorNames.map((sector) => {
        const base = sectorBase.get(sector) || 0;
        const rowCells = branchNames.map((branch) => cellHtml(cells.get(`${branch}\0${sector}`) || 0, base)).join("");
        return `<tr><td class="stick">${esc(sector)}</td>${rowCells}<td class="numcol">${num(base, "money")}</td></tr>`;
      }).join("");
      const foot = branchNames.map((branch) => `<td class="numcol">${num(branchTotals.get(branch) || 0, "money")}</td>`).join("");
      const grand = sectorNames.reduce((sum, sector) => sum + (sectorBase.get(sector) || 0), 0);
      return {
        html: branchNames.length && sectorNames.length
          ? `<div class="table-wrap open"><table class="matrix"><thead><tr><th class="stick">القطاع</th>${head}<th class="numcol">إجمالي القطاع</th></tr></thead><tbody>${body}</tbody><tfoot><tr><td class="stick">الإجمالي</td>${foot}<td class="numcol">${num(grand, "money")}</td></tr></tfoot></table></div>`
          : `<p class="lead">لا توجد تكلفة مباعة لهذا الاختيار.</p>`,
        sectors: sectorNames.length,
        branches: branchNames.length,
      };
    }

    function draw() {
      const detail = collect();
      const byBranch = rollup(detail, "branch");
      const bySector = rollup(detail, "sector");
      const salesValue = detail.reduce((sum, row) => sum + row.salesValue, 0);
      const qty = detail.reduce((sum, row) => sum + row.qty, 0);
      const profit = detail.reduce((sum, row) => sum + row.profit, 0);
      const stockQty = detail.reduce((sum, row) => sum + row.stockQty, 0);
      const stockValue = detail.reduce((sum, row) => sum + row.stockValue, 0);
      document.getElementById("branch-kpis").innerHTML = kpis([
        { label: "قيمة البيع", html: num(salesValue, "money"), note: `${fmtQty(qty)} وحدة` },
        { label: "صافي الربح", html: num(profit, "profit"), tone: profit >= 0 ? "good" : "bad" },
        { label: "المخزون الحالي", html: num(stockQty, "qty") },
        { label: "قيمة المخزون", html: num(stockValue, "money"), tone: "gold" },
        { label: "الفروع", html: num(byBranch.length, "qty") },
        { label: "القطاعات", html: num(bySector.length, "qty") },
      ]);
      const banner = document.getElementById("filter-banner");
      if (filters.sector === "all") banner.hidden = true;
      else {
        banner.hidden = false;
        banner.textContent = `التصفية المطبقة: قطاع ${filters.sector} فقط`;
      }
      const matrix = costMatrix();
      document.getElementById("branch-meta").textContent = `تفصيل التكلفة: ${fmtQty(matrix.sectors)} قطاعاً في ${fmtQty(matrix.branches)} فرع.`;
      mountTable(document.getElementById("branch-total"), branchColumns, byBranch, branchState, draw);
      mountTable(document.getElementById("sector-total"), sectorColumns, bySector, sectorState, draw);
      document.getElementById("branch-detail").innerHTML = matrix.html;
    }

    document.getElementById("filter-sector").addEventListener("change", (event) => {
      filters.sector = event.target.value;
      draw();
    });
    document.getElementById("filter-branch").addEventListener("change", (event) => {
      filters.branch = event.target.value;
      draw();
    });
    document.getElementById("filter-month").addEventListener("change", (event) => {
      filters.month = Number(event.target.value);
      draw();
    });
    const presetSector = new URLSearchParams(location.search).get("sector");
    const sectorSelect = document.getElementById("filter-sector");
    if (presetSector && [...sectorSelect.options].some((option) => option.value === presetSector)) {
      filters.sector = presetSector;
      sectorSelect.value = presetSector;
    }
    draw();
  }

  function renderAtwarRegions() {
    const app = document.getElementById("app");
    const regionNames = Array.from(new Set(R.atwarLines.map((line) => line.region).filter(Boolean))).sort((a, b) => a.localeCompare(b, "ar"));
    const regionFilterOptions = regionNames.map((region) => `<option value="${esc(region)}">${esc(region)}</option>`).join("");
    app.innerHTML = `
      <div id="region-kpis"></div>
      <p id="filter-banner" class="note" hidden></p>
      <div class="note">العميل يُحسب مرة واحدة داخل المنطقة حتى لو تكررت فواتيره أو أصنافه. إذا اشترى في منطقتين يُحسب في كل منطقة مرة، لذلك مجموع عملاء المناطق قد يزيد على عدد العملاء المختلفين في كامل المبيعات.</div>
      <section class="section">
        <div class="toolbar">
          <label class="field">المنطقة
            <select id="filter-region"><option value="all">كل المناطق</option>${regionFilterOptions}</select>
          </label>
          <label class="field">القطاع
            <select id="filter-sector"><option value="all">كل القطاعات</option>${sectorOptions()}</select>
          </label>
          <label class="field">الشهر
            <select id="filter-month">${monthOptions()}</select>
          </label>
        </div>
        <div class="pair">
          <div>
            <h2>قيمة المبيعات حسب المنطقة</h2>
            <div id="region-sales-bars"></div>
          </div>
          <div>
            <h2>العملاء دون تكرار</h2>
            <div id="region-customer-bars"></div>
          </div>
        </div>
      </section>
      <section class="section">
        <h2>إجمالي المناطق</h2>
        <div id="region-total"></div>
      </section>
      <section class="section" id="region-detail-section">
        <h2>تفصيل المنطقة والقطاع</h2>
        <p class="lead">عدد العملاء في هذا الجدول بلا تكرار داخل القطاع والمنطقة معاً. جمعه قد يزيد على عدد عملاء المنطقة، لأن العميل قد يشتري من أكثر من قطاع.</p>
        <div id="region-detail"></div>
      </section>
      <section class="section">
        <h2>كمية المبيع حسب العميل والقطاع</h2>
        <p class="lead">كل صف عميل داخل منطقة. أعمدة القطاعات تعرض صافي الكمية المباعة لذلك العميل. استخدم تصفية المنطقة لتضييق الجدول.</p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. حرّك الجدول أفقياً لرؤية بقية القطاعات.</p>
        <div id="customer-sector-table"></div>
      </section>`;

    const filters = { region: "all", sector: "all", month: 0 };
    const regionState = { sort: "salesValue", dir: -1 };
    const detailState = { sort: "salesValue", dir: -1 };
    const customerState = { sort: "totalQty", dir: -1 };
    const regionColumns = [
      { key: "region", label: "المنطقة", type: "text", stick: true, html: (row) => esc(row.region) },
      { key: "qty", label: "صافي الكمية", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
      { key: "share", label: "حصة المبيعات", type: "num", html: (row) => num(row.share, "pct") },
      { key: "customers", label: "العملاء دون تكرار", type: "num", html: (row) => num(row.customers, "qty") },
    ];
    const detailColumns = [
      { key: "region", label: "المنطقة", type: "text", stick: true, html: (row) => esc(row.region) },
      { key: "sector", label: "القطاع", type: "text", clip: true, html: (row) => esc(row.sector) },
      { key: "qty", label: "صافي الكمية", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
      { key: "customers", label: "العملاء دون تكرار", type: "num", html: (row) => num(row.customers, "qty") },
    ];

    function selectedLines() {
      return R.atwarLines.filter((line) => {
        if (filters.region !== "all" && line.region !== filters.region) return false;
        if (filters.sector !== "all" && line.sector !== filters.sector) return false;
        if (filters.month && line.month !== filters.month) return false;
        return true;
      });
    }

    function groupRegions(lines) {
      const map = new Map();
      let salesValue = 0;
      for (const line of lines) {
        let acc = map.get(line.region);
        if (!acc) {
          acc = { region: line.region, qty: 0, salesValue: 0, customers: new Set() };
          map.set(line.region, acc);
        }
        acc.qty += line.qty;
        acc.salesValue += line.salesValue;
        salesValue += line.salesValue;
        if (line.customer) acc.customers.add(line.customer);
      }
      return [...map.values()].map((row) => ({
        region: row.region,
        qty: row.qty,
        salesValue: row.salesValue,
        share: salesValue ? row.salesValue / salesValue : null,
        customers: row.customers.size,
      }));
    }

    function groupDetail(lines) {
      const map = new Map();
      for (const line of lines) {
        const key = `${line.region}\0${line.sector}`;
        let acc = map.get(key);
        if (!acc) {
          acc = { region: line.region, sector: line.sector, qty: 0, salesValue: 0, customers: new Set() };
          map.set(key, acc);
        }
        acc.qty += line.qty;
        acc.salesValue += line.salesValue;
        if (line.customer) acc.customers.add(line.customer);
      }
      return [...map.values()].map((row) => ({
        region: row.region,
        sector: row.sector,
        qty: row.qty,
        salesValue: row.salesValue,
        customers: row.customers.size,
      }));
    }

    function sectorKeysFor(lines) {
      const present = new Set(lines.map((line) => line.sector).filter(Boolean));
      const ordered = R.sectors.map((row) => row.name).filter((name) => present.has(name));
      present.forEach((name) => {
        if (!ordered.includes(name)) ordered.push(name);
      });
      return ordered;
    }

    function groupCustomers(lines) {
      const sectors = sectorKeysFor(lines);
      const map = new Map();
      for (const line of lines) {
        if (!line.customer) continue;
        const key = `${line.customer}\0${line.region || ""}`;
        let acc = map.get(key);
        if (!acc) {
          acc = { customer: line.customer, region: line.region || "—", totalQty: 0 };
          sectors.forEach((name) => {
            acc[name] = 0;
          });
          map.set(key, acc);
        }
        if (!(line.sector in acc)) acc[line.sector] = 0;
        acc[line.sector] += line.qty;
        acc.totalQty += line.qty;
      }
      return {
        sectors,
        rows: [...map.values()].filter((row) => Math.abs(row.totalQty) > 1e-6),
      };
    }

    function customerColumns(sectors) {
      return [
        { key: "customer", label: "العميل", type: "text", stick: true, clip: true, html: (row) => esc(row.customer) },
        { key: "region", label: "المنطقة", type: "text", html: (row) => esc(row.region) },
        ...sectors.map((name) => ({
          key: name,
          label: name,
          type: "num",
          html: (row) => {
            const value = row[name];
            return Math.abs(value || 0) > 1e-6 ? num(value, "qty") : "—";
          },
        })),
        { key: "totalQty", label: "الإجمالي", type: "num", html: (row) => num(row.totalQty, "qty") },
      ];
    }

    function draw() {
      const lines = selectedLines();
      const regions = groupRegions(lines);
      const detail = groupDetail(lines);
      const customerPivot = groupCustomers(lines);
      const banner = document.getElementById("filter-banner");
      const parts = [];
      if (filters.region !== "all") parts.push(`منطقة ${filters.region}`);
      if (filters.sector !== "all") parts.push(`قطاع ${filters.sector}`);
      if (filters.month) {
        const month = MONTH_OPTIONS.find(([id]) => id === filters.month);
        parts.push(month ? month[1] : `شهر ${filters.month}`);
      }
      if (!parts.length) banner.hidden = true;
      else {
        banner.hidden = false;
        banner.textContent = `التصفية المطبقة: ${parts.join("، ")}`;
      }
      const people = new Set();
      for (const line of lines) {
        if (line.customer) people.add(line.customer);
      }
      const regionCustomers = regions.reduce((sum, row) => sum + row.customers, 0);
      const salesValue = lines.reduce((sum, line) => sum + line.salesValue, 0);
      const qty = lines.reduce((sum, line) => sum + line.qty, 0);
      const sectorCount = new Set(lines.map((line) => line.sector)).size;
      document.getElementById("region-kpis").innerHTML = kpis([
        { label: "قيمة المبيعات", html: num(salesValue, "money") },
        { label: "صافي الكمية", html: num(qty, "qty") },
        { label: "المناطق", html: num(regions.length, "qty") },
        { label: "القطاعات", html: num(sectorCount, "qty") },
        { label: "عملاء بلا تكرار", html: num(people.size, "qty"), note: "في النطاق الظاهر", tone: "good" },
        { label: "مجموع عملاء المناطق", html: num(regionCustomers, "qty"), note: "قد يُحسب العميل في أكثر من منطقة" },
      ]);
      const bySales = regions.slice().sort((a, b) => b.salesValue - a.salesValue);
      const byCustomers = regions.slice().sort((a, b) => b.customers - a.customers);
      document.getElementById("region-sales-bars").innerHTML = pieChart(bySales, (row) => row.region, (row) => row.salesValue, (value) => num(value, "money"));
      document.getElementById("region-customer-bars").innerHTML = pieChart(byCustomers, (row) => row.region, (row) => row.customers, (value) => num(value, "qty"));
      mountTable(document.getElementById("region-total"), regionColumns, regions, regionState, draw);
      document.getElementById("region-detail-section").hidden = filters.sector !== "all";
      if (filters.sector === "all") {
        mountTable(document.getElementById("region-detail"), detailColumns, detail, detailState, draw);
      }
      const host = document.getElementById("customer-sector-table");
      if (!customerPivot.rows.length) {
        host.innerHTML = `<p class="lead">لا توجد كميات عملاء لهذا الاختيار.</p>`;
      } else {
        if (!customerPivot.sectors.includes(customerState.sort) && customerState.sort !== "customer" && customerState.sort !== "region" && customerState.sort !== "totalQty") {
          customerState.sort = "totalQty";
          customerState.dir = -1;
        }
        mountTable(host, customerColumns(customerPivot.sectors), customerPivot.rows, customerState, draw);
      }
    }

    document.getElementById("filter-region").addEventListener("change", (event) => {
      filters.region = event.target.value;
      draw();
    });
    document.getElementById("filter-sector").addEventListener("change", (event) => {
      filters.sector = event.target.value;
      draw();
    });
    document.getElementById("filter-month").addEventListener("change", (event) => {
      filters.month = Number(event.target.value);
      draw();
    });
    const params = new URLSearchParams(location.search);
    const presetSector = params.get("sector");
    const sectorSelect = document.getElementById("filter-sector");
    if (presetSector && [...sectorSelect.options].some((option) => option.value === presetSector)) {
      filters.sector = presetSector;
      sectorSelect.value = presetSector;
    }
    const presetRegion = params.get("region");
    const regionSelect = document.getElementById("filter-region");
    if (presetRegion && [...regionSelect.options].some((option) => option.value === presetRegion)) {
      filters.region = presetRegion;
      regionSelect.value = presetRegion;
    }
    draw();
  }

  const PERF_MONTHS = [
    [7, "يوليو"],
    [8, "أغسطس"],
    [9, "سبتمبر"],
    [10, "أكتوبر"],
    [11, "نوفمبر"],
    [12, "ديسمبر (جزئي)"],
  ];

  function renderItemPerf() {
    const monthOptions = PERF_MONTHS.map(([id, label]) => `<option value="${id}">${label}</option>`).join("");
    const groupButtons = R.groups.map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");
    const app = document.getElementById("app");
    const sectorOptions = R.sectors.map((row) => `<option value="${esc(row.name)}">${esc(row.name)}</option>`).join("");
    const state = { company: "all", group: "all", sector: "all", from: 7, to: 10, q: "", sort: "sales", dir: -1 };
    const groupColors = { 1: "#2C4C7C", 2: "#C6A36A", 3: "#8A94A3", 4: "#6E8B74", 5: "#8C6A4A" };

    function selectedMonths() {
      const months = [];
      for (let month = state.from; month <= state.to; month += 1) months.push(month);
      return months;
    }

    function columns() {
      const list = [
        { key: "sku", label: "رقم الصنف", type: "text", stick: true, html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
        { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
        { key: "sector", label: "القطاع", type: "text", clip: true, html: (row) => esc(row.sector) },
        { key: "stock", label: "المخزون", type: "num", html: (row) => num(row.stock, "qty") },
        { key: "unitCost", label: "تكلفة الحبة", type: "num", html: (row) => num(row.unitCost, "money") },
        { key: "avgPrice", label: "متوسط سعر البيع", type: "num", html: (row) => num(row.avgPrice, "money") },
      ];
      selectedMonths().forEach((month) => {
        const label = monthName(month);
        list.push({ key: `s${month}`, label: `مبيعات ${label}`, type: "num", html: (row) => num(row[`s${month}`], "money") });
        list.push({ key: `r${month}`, label: `ربحية ${label}`, type: "num", html: (row) => num(row[`r${month}`], "pct") });
      });
      list.push({ key: "sales", label: "إجمالي المبيعات", type: "num", html: (row) => num(row.sales, "money") });
      list.push({ key: "margin", label: "متوسط الربحية", type: "num", html: (row) => num(row.margin, "pct") });
      return list;
    }

    function monthName(id) {
      return PERF_MONTHS.find(([month]) => month === id)[1];
    }

    function companyName() {
      if (state.company === "atwar") return "أطوار";
      if (state.company === "tirador") return "تيرادور";
      return "أطوار وتيرادور";
    }

    function groupName() {
      if (state.group === "all") return "كل المجموعات";
      return R.groups.find((group) => String(group.id) === String(state.group)).name;
    }

    function rows() {
      const months = selectedMonths();
      const companies = state.company === "all" ? ["atwar", "tirador"] : [state.company];
      const query = state.q.trim();
      return R.itemPerf.filter((item) => {
        if (state.group !== "all" && String(item.group) !== String(state.group)) return false;
        if (state.sector !== "all" && item.sector !== state.sector) return false;
        if (!query) return true;
        return `${item.sku} ${item.name} ${item.sector}`.includes(query);
      }).map((item) => {
        let qty = 0;
        let sales = 0;
        let profit = 0;
        let stock = 0;
        const row = {
          sku: item.sku,
          name: item.name,
          sector: item.sector,
          unitCost: item.unitCost,
        };
        if (companies.includes("atwar")) stock += item.stock[0] || 0;
        if (companies.includes("tirador")) stock += item.stock[1] || 0;
        months.forEach((month) => {
          let monthQty = 0;
          let monthSales = 0;
          companies.forEach((company) => {
            const cell = item[company][month - 7];
            monthQty += cell[0];
            monthSales += cell[1];
          });
          const monthProfit = monthSales - monthQty * item.unitCost;
          row[`s${month}`] = monthSales;
          row[`r${month}`] = Math.abs(monthSales) > 0.005 ? monthProfit / monthSales : null;
          qty += monthQty;
          sales += monthSales;
          profit += monthProfit;
        });
        row.stock = stock;
        row.avgPrice = Math.abs(qty) > 1e-6 ? sales / qty : null;
        row.sales = sales;
        row.profit = profit;
        row.margin = Math.abs(sales) > 0.005 ? profit / sales : null;
        return row;
      });
    }

    function stackChart() {
      const months = selectedMonths();
      const companies = state.company === "all" ? ["atwar", "tirador"] : [state.company];
      const bySector = new Map();
      R.itemPerf.forEach((item) => {
        if (state.group !== "all" && String(item.group) !== String(state.group)) return;
        if (state.sector !== "all" && item.sector !== state.sector) return;
        let qty = 0;
        months.forEach((month) => {
          companies.forEach((company) => {
            qty += item[company][month - 7][0];
          });
        });
        if (!bySector.has(item.sector)) bySector.set(item.sector, {});
        const bucket = bySector.get(item.sector);
        bucket[item.group] = (bucket[item.group] || 0) + qty;
      });
      const bars = [...bySector.entries()].map(([name, groups]) => {
        const total = Object.values(groups).reduce((sum, value) => sum + value, 0);
        return { name, groups, total };
      }).filter((bar) => Math.abs(bar.total) > 1e-6).sort((a, b) => b.total - a.total);
      if (!bars.length) return `<p class="lead">لا توجد كمية مباعة لهذا الاختيار.</p>`;
      const max = Math.max(...bars.map((bar) => bar.total));
      const rowsHtml = bars.map((bar) => {
        const segments = R.groups.map((group) => {
          const qty = bar.groups[group.id] || 0;
          if (Math.abs(qty) < 1e-6) return "";
          return `<span class="stack-seg" style="flex:${qty.toFixed(4)} 1 0;background:${groupColors[group.id]}" title="${esc(group.name)}"></span>`;
        }).join("");
        const width = (bar.total / max) * 100;
        return `<div class="stack-row"><div class="stack-name">${esc(bar.name)}</div><div class="stack-track"><div class="stack-bar" style="width:${width.toFixed(2)}%">${segments}</div></div><div class="stack-val">${num(bar.total, "qty")}</div></div>`;
      }).join("");
      const legend = R.groups.map((group) => `<span class="legend-item"><span class="swatch" style="background:${groupColors[group.id]}"></span>${esc(group.name)}</span>`).join("");
      return `<div class="stack-legend">${legend}</div><div class="stack">${rowsHtml}</div>`;
    }

    function draw() {
      const view = rows();
      const tableColumns = columns();
      if (!tableColumns.some((column) => column.key === state.sort)) state.sort = "sales";
      const sorted = sortRows(view, tableColumns, state.sort, state.dir);
      const sales = view.reduce((sum, row) => sum + row.sales, 0);
      const profit = view.reduce((sum, row) => sum + row.profit, 0);
      const stock = view.reduce((sum, row) => sum + row.stock, 0);
      document.getElementById("perf-stack").innerHTML = stackChart();
      const host = document.getElementById("perf-table");
      host.innerHTML = tableHtml(tableColumns, sorted, state.sort, state.dir);
      const wrap = host.querySelector(".table-wrap");
      if (wrap) wrap.classList.add("open");
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          const type = th.dataset.t || "num";
          if (state.sort === key) state.dir *= -1;
          else {
            state.sort = key;
            state.dir = type === "text" ? 1 : -1;
          }
          draw();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
      document.getElementById("perf-kpis").innerHTML = kpis([
        { label: "الأصناف", html: num(view.length, "qty") },
        { label: "المخزون", html: num(stock, "qty"), note: "رصيد حالي" },
        { label: "إجمالي المبيعات", html: num(sales, "money") },
        { label: "صافي الربح", html: num(profit, "profit"), tone: profit >= 0 ? "good" : "bad" },
        { label: "متوسط الربحية", html: num(Math.abs(sales) > 0.005 ? profit / sales : null, "pct"), tone: "gold" },
        { label: "أشهر الفترة", html: num(state.to - state.from + 1, "qty"), note: `${monthName(state.from)} إلى ${monthName(state.to)}` },
      ]);
      const sectorLabel = state.sector === "all" ? "كل القطاعات" : state.sector;
      document.getElementById("perf-banner").textContent = `التصفية المطبقة: ${companyName()}، ${groupName()}، ${sectorLabel}، من ${monthName(state.from)} إلى ${monthName(state.to)}.`;
      document.getElementById("perf-meta").innerHTML = `المعروض ${num(view.length, "qty")} صنفاً.`;
    }

    app.innerHTML = `
      <div id="perf-kpis"></div>
      <p id="perf-banner" class="note"></p>
      <section class="section">
        <h2>أداء الأصناف</h2>
        <div class="toolbar">
          <label class="field">الشركة
            <select id="perf-company">
              <option value="all">أطوار وتيرادور</option>
              <option value="atwar">أطوار</option>
              <option value="tirador">تيرادور</option>
            </select>
          </label>
          <label class="field">القطاع
            <select id="perf-sector"><option value="all">كل القطاعات</option>${sectorOptions}</select>
          </label>
          <label class="field">من شهر
            <select id="perf-from">${monthOptions}</select>
          </label>
          <label class="field">إلى شهر
            <select id="perf-to">${monthOptions}</select>
          </label>
          <label class="field">بحث
            <input id="perf-q" type="search" placeholder="رقم الصنف أو وصفه أو قطاعه">
          </label>
        </div>
        <div class="chips" id="perf-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <h2 class="chart-title">الكمية المباعة حسب القطاع والمجموعة</h2>
        <div id="perf-stack"></div>
        <p class="meta-line" id="perf-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. الجدول يعرض كل الصفوف المطابقة.</p>
        <div id="perf-table"></div>
      </section>`;

    document.getElementById("perf-to").value = "10";
    document.getElementById("perf-company").addEventListener("change", (event) => {
      state.company = event.target.value;
      draw();
    });
    document.getElementById("perf-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("perf-from").addEventListener("change", (event) => {
      state.from = Number(event.target.value);
      if (state.from > state.to) {
        state.to = state.from;
        document.getElementById("perf-to").value = String(state.to);
      }
      draw();
    });
    document.getElementById("perf-to").addEventListener("change", (event) => {
      state.to = Number(event.target.value);
      if (state.to < state.from) {
        state.from = state.to;
        document.getElementById("perf-from").value = String(state.from);
      }
      draw();
    });
    document.getElementById("perf-q").addEventListener("input", (event) => {
      state.q = event.target.value;
      draw();
    });
    document.getElementById("perf-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#perf-groups button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    draw();
  }

  function negativeQty(item) {
    return item.netQty < -1e-6;
  }

  function noMovement(item) {
    return Math.abs(item.grossQty) < 1e-6 && Math.abs(item.returns) < 1e-6;
  }

  function renderMovementList() {
    const negative = PAGE === "salb";
    const groupName = new Map(R.groups.map((group) => [group.id, group.name]));
    const groupOf = new Map(R.itemPerf.map((item) => [item.sku, item.group]));
    const source = R.items.filter(negative ? negativeQty : noMovement).map((item) => ({
      ...item,
      groupName: groupName.get(groupOf.get(item.sku)) || "—",
    }));
    const columns = [
      { key: "sector", label: "القطاع", type: "text", stick: true, html: (row) => esc(row.sector) },
      { key: "sku", label: "رقم الصنف", type: "text", html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
      { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
      { key: "groupName", label: "المجموعة", type: "text", html: (row) => esc(row.groupName) },
      { key: "openQty", label: "كمية الافتتاح", type: "num", html: (row) => num(row.openQty, "qty") },
      { key: "openValue", label: "قيمة الافتتاح", type: "num", html: (row) => num(row.openValue, "money") },
    ];
    if (negative) {
      columns.push(
        { key: "grossQty", label: "الكمية المباعة", type: "num", html: (row) => num(row.grossQty, "qty") },
        { key: "returns", label: "المرتجعات", type: "num", html: (row) => num(row.returns, "qty") },
        { key: "netQty", label: "صافي الكمية", type: "num", html: (row) => num(row.netQty, "qty") },
        { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
        { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
      );
    }
    const sectorColumns = [
      { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
      { key: "count", label: "الأصناف", type: "num", html: (row) => num(row.count, "qty") },
      { key: "openQty", label: "كمية الافتتاح", type: "num", html: (row) => num(row.openQty, "qty") },
      { key: "openValue", label: "قيمة الافتتاح", type: "num", html: (row) => num(row.openValue, "money") },
    ];
    if (negative) {
      sectorColumns.push(
        { key: "netQty", label: "صافي الكمية", type: "num", html: (row) => num(row.netQty, "qty") },
        { key: "salesValue", label: "قيمة المبيعات", type: "num", html: (row) => num(row.salesValue, "money") },
        { key: "profit", label: "صافي الربح", type: "num", html: (row) => num(row.profit, "profit") },
      );
    }
    const options = R.sectors.map((row) => `<option value="${esc(row.name)}">${esc(row.name)}</option>`).join("");
    const groupButtons = R.groups.map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");
    const app = document.getElementById("app");
    const state = {
      q: "",
      sector: "all",
      group: "all",
      sort: negative ? "netQty" : "openValue",
      dir: negative ? 1 : -1,
      sectorSort: "openValue",
      sectorDir: -1,
    };

    function selected() {
      const query = state.q.trim();
      return source.filter((item) => {
        if (state.sector !== "all" && item.sector !== state.sector) return false;
        if (state.group !== "all" && String(groupOf.get(item.sku)) !== String(state.group)) return false;
        if (!query) return true;
        return `${item.sector} ${item.sku} ${item.name} ${item.groupName}`.includes(query);
      });
    }

    function sectorRows(rows) {
      const map = new Map();
      rows.forEach((item) => {
        const row = map.get(item.sector) || { name: item.sector, count: 0, openQty: 0, openValue: 0, netQty: 0, salesValue: 0, profit: 0 };
        row.count += 1;
        row.openQty += item.openQty || 0;
        row.openValue += item.openValue || 0;
        row.netQty += item.netQty || 0;
        row.salesValue += item.salesValue || 0;
        row.profit += item.profit || 0;
        map.set(item.sector, row);
      });
      return [...map.values()];
    }

    function draw() {
      const rows = selected();
      const sorted = sortRows(rows, columns, state.sort, state.dir);
      const openQty = rows.reduce((sum, row) => sum + (row.openQty || 0), 0);
      const openValue = rows.reduce((sum, row) => sum + (row.openValue || 0), 0);
      const netQty = rows.reduce((sum, row) => sum + (row.netQty || 0), 0);
      const salesValue = rows.reduce((sum, row) => sum + (row.salesValue || 0), 0);
      const profit = rows.reduce((sum, row) => sum + (row.profit || 0), 0);
      const sectors = sectorRows(rows);
      const cards = negative
        ? [
          { label: "الأصناف", html: num(rows.length, "qty") },
          { label: "صافي الكمية", html: num(netQty, "qty"), tone: "bad" },
          { label: "قيمة المبيعات", html: num(salesValue, "money") },
          { label: "صافي الربح", html: num(profit, "profit"), tone: profit >= 0 ? "good" : "bad" },
          { label: "قيمة الافتتاح", html: num(openValue, "money") },
          { label: "القطاعات", html: num(sectors.length, "qty") },
        ]
        : [
          { label: "الأصناف", html: num(rows.length, "qty") },
          { label: "كمية الافتتاح", html: num(openQty, "qty") },
          { label: "قيمة الافتتاح", html: num(openValue, "money") },
          { label: "حصة الأصناف", html: rate(R.meta.itemCount ? rows.length / R.meta.itemCount : null) },
          { label: "حصة قيمة الافتتاح", html: rate(R.totals.openValue ? openValue / R.totals.openValue : null) },
          { label: "القطاعات", html: num(sectors.length, "qty") },
        ];
      document.getElementById("move-kpis").innerHTML = kpis(cards);
      const sectorHost = document.getElementById("move-sectors");
      sectorHost.innerHTML = sectors.length
        ? tableHtml(sectorColumns, sortRows(sectors, sectorColumns, state.sectorSort, state.sectorDir), state.sectorSort, state.sectorDir)
        : `<p class="lead">لا توجد أصناف لهذا الاختيار.</p>`;
      sectorHost.querySelectorAll("th[data-k]").forEach((th) => {
        th.addEventListener("click", () => {
          const key = th.dataset.k;
          if (state.sectorSort === key) state.sectorDir *= -1;
          else {
            state.sectorSort = key;
            state.sectorDir = th.dataset.t === "text" ? 1 : -1;
          }
          draw();
        });
      });
      const host = document.getElementById("move-items");
      host.innerHTML = sorted.length ? tableHtml(columns, sorted, state.sort, state.dir) : `<p class="lead">لا توجد أصناف لهذا الاختيار.</p>`;
      const wrap = host.querySelector(".table-wrap");
      if (wrap) wrap.classList.add("open");
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          if (state.sort === key) state.dir *= -1;
          else {
            state.sort = key;
            state.dir = th.dataset.t === "text" ? 1 : -1;
          }
          draw();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
      document.getElementById("move-meta").textContent = `المعروض ${rows.length.toLocaleString("en-US")} صنفاً.`;
    }

    app.innerHTML = `
      <div id="move-kpis"></div>
      <section class="section">
        <h2>${negative ? "الأصناف ذات الكمية السالبة" : "الأصناف بلا حركة"}</h2>
        <div class="toolbar">
          <label class="field">بحث
            <input id="move-q" type="search" placeholder="رقم الصنف أو وصفه أو قطاعه">
          </label>
          <label class="field">القطاع
            <select id="move-sector"><option value="all">كل القطاعات</option>${options}</select>
          </label>
        </div>
        <div class="chips" id="move-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <h2 class="chart-title">حسب القطاع</h2>
        <div id="move-sectors"></div>
        <p class="meta-line" id="move-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. الجدول يعرض كل الصفوف المطابقة.</p>
        <div id="move-items"></div>
      </section>`;
    document.getElementById("move-q").addEventListener("input", (event) => {
      state.q = event.target.value;
      draw();
    });
    document.getElementById("move-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("move-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#move-groups button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    draw();
  }

  function changeRate(current, previous) {
    if (!finite(previous) || Math.abs(previous) < 1e-9) return null;
    return (current - previous) / Math.abs(previous);
  }

  function paceDefault(list) {
    let index = list.length - 1;
    while (index > 1 && list[index].partial) index -= 1;
    return Math.max(index, 1);
  }

  function renderPace() {
    const app = document.getElementById("app");
    const state = { mode: "week", index: paceDefault(R.pace.weeks), company: "all", sort: "dCost", dir: -1 };
    const companies = [
      ["all", "الكل"],
      ["atwar", "أطوار"],
      ["tirador", "تيرادور"],
    ];

    function periods() {
      return state.mode === "week" ? R.pace.weeks : R.pace.months;
    }

    function deltaCell(value, pct, kind) {
      const amount = kind === "qty" ? num(value, "deltaQty") : num(value, "profit");
      return `${amount}<span class="delta-sub">${num(pct, "deltaPct")}</span>`;
    }

    function costOf(block) {
      return (block.sales || 0) - (block.profit || 0);
    }

    function compareRow(name, current, previous) {
      const prevCost = costOf(previous);
      const cost = costOf(current);
      return {
        name,
        prevQty: previous.qty,
        qty: current.qty,
        dQty: current.qty - previous.qty,
        pQty: changeRate(current.qty, previous.qty),
        prevCost,
        cost,
        dCost: cost - prevCost,
        pCost: changeRate(cost, prevCost),
      };
    }

    function sectorRows(current, previous) {
      const now = new Map(current.sectors.map((row) => [row.name, row]));
      const then = new Map(previous.sectors.map((row) => [row.name, row]));
      const names = [];
      R.sectors.forEach((sector) => {
        if (now.has(sector.name) || then.has(sector.name)) names.push(sector.name);
      });
      now.forEach((_, name) => {
        if (!names.includes(name)) names.push(name);
      });
      then.forEach((_, name) => {
        if (!names.includes(name)) names.push(name);
      });
      const empty = { qty: 0, sales: 0, profit: 0 };
      return names.map((name) => compareRow(name, now.get(name) || empty, then.get(name) || empty));
    }

    const columns = [
      { key: "name", label: "البيان", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
      { key: "prevQty", label: "كمية سابقة", type: "num", html: (row) => num(row.prevQty, "qty") },
      { key: "qty", label: "كمية حالية", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "dQty", label: "تغير الكمية", type: "num", html: (row) => deltaCell(row.dQty, row.pQty, "qty") },
      { key: "prevCost", label: "تكلفة سابقة", type: "num", html: (row) => num(row.prevCost, "money") },
      { key: "cost", label: "تكلفة حالية", type: "num", html: (row) => num(row.cost, "money") },
      { key: "dCost", label: "تغير التكلفة", type: "num", html: (row) => deltaCell(row.dCost, row.pCost, "money") },
    ];

    function bindSort(host, keyName, dirName) {
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          if (state[keyName] === key) state[dirName] *= -1;
          else {
            state[keyName] = key;
            state[dirName] = th.dataset.t === "text" ? 1 : -1;
          }
          draw();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
    }

    function draw() {
      const list = periods();
      if (state.index >= list.length) state.index = paceDefault(list);
      const current = list[state.index];
      const previous = list[state.index - 1];
      const now = current[state.company];
      const then = previous[state.company];
      const qtyChange = now.qty - then.qty;
      const costChange = costOf(now) - costOf(then);
      document.getElementById("pace-kpis").innerHTML = kpis([
        { label: "الكمية الحالية", html: num(now.qty, "qty"), note: `السابق ${fmtQty(then.qty)}` },
        { label: "تغير الكمية", html: num(qtyChange, "deltaQty"), note: num(changeRate(now.qty, then.qty), "deltaPct") },
        { label: "تكلفة المباع الحالية", html: num(costOf(now), "money"), note: `السابق ${fmtMoney(costOf(then))}` },
        { label: "تغير التكلفة", html: num(costChange, "profit"), note: num(changeRate(costOf(now), costOf(then)), "deltaPct") },
      ], "four");
      const partials = [previous, current].filter((period) => period.partial);
      const banner = document.getElementById("pace-banner");
      if (partials.length) {
        banner.hidden = false;
        const detail = partials.map((period) => `${period.label} يغطي ${fmtQty(period.days)} أيام داخل الفترة`).join("، و");
        banner.textContent = `المقارنة ليست على عدد أيام متساوٍ: ${detail}.`;
      } else banner.hidden = true;
      document.getElementById("pace-caption").textContent = `${current.label} مقابل ${previous.label}.`;
      const companyColumns = columns.map((col, index) => ({ ...col, label: index === 0 ? "الشركة" : col.label, nosort: true }));
      const sectorColumns = columns.map((col, index) => (index === 0 ? { ...col, label: "القطاع" } : col));
      const companyRows = [
        compareRow("أطوار", current.atwar, previous.atwar),
        compareRow("تيرادور", current.tirador, previous.tirador),
        compareRow("الإجمالي", current.all, previous.all),
      ];
      document.getElementById("pace-companies").innerHTML = tableHtml(companyColumns, companyRows, "", 1);
      const sectorHost = document.getElementById("pace-sectors");
      const sectors = sortRows(sectorRows(now, then), sectorColumns, state.sort, state.dir);
      sectorHost.innerHTML = sectors.length ? tableHtml(sectorColumns, sectors, state.sort, state.dir) : `<p class="lead">لا توجد حركة لهذا الاختيار.</p>`;
      bindSort(sectorHost, "sort", "dir");
    }

    function fillPeriods() {
      const list = periods();
      const select = document.getElementById("pace-period");
      select.innerHTML = list.map((period, index) => {
        if (index === 0) return "";
        const mark = period.partial ? " (جزئي)" : "";
        return `<option value="${index}">${esc(period.label)}${mark} مقابل ${esc(list[index - 1].label)}</option>`;
      }).join("");
      if (state.index < 1 || state.index >= list.length) state.index = paceDefault(list);
      select.value = String(state.index);
    }

    app.innerHTML = `
      <div id="pace-kpis"></div>
      <p id="pace-banner" class="note" hidden></p>
      <section class="section">
        <h2>مقارنة الفترة بالتي تسبقها</h2>
        <p class="lead">الأسبوع من السبت إلى الجمعة. الشهر يقارن بالشهر السابق داخل الفترة، من أغسطس مقابل يوليو حتى أكتوبر مقابل سبتمبر.</p>
        <div class="toolbar">
          <div class="switch" id="pace-mode">
            <button type="button" data-mode="week" aria-pressed="true">أسبوع</button>
            <button type="button" data-mode="month" aria-pressed="false">شهر</button>
          </div>
          <label class="field">الفترة
            <select id="pace-period"></select>
          </label>
          <div class="chips" id="pace-company">
            ${companies.map(([id, label]) => `<button type="button" data-company="${id}" aria-pressed="${id === "all" ? "true" : "false"}">${label}</button>`).join("")}
          </div>
        </div>
        <p class="meta-line" id="pace-caption"></p>
        <h2 class="chart-title">الشركتان</h2>
        <div id="pace-companies"></div>
        <h2 class="chart-title">القطاعات</h2>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. النسبة تحت الفرق هي التغير عن الفترة السابقة.</p>
        <div id="pace-sectors"></div>
      </section>`;

    fillPeriods();
    document.getElementById("pace-mode").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.mode = button.dataset.mode;
      state.index = paceDefault(periods());
      document.querySelectorAll("#pace-mode button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      fillPeriods();
      draw();
    });
    document.getElementById("pace-period").addEventListener("change", (event) => {
      state.index = Number(event.target.value);
      draw();
    });
    document.getElementById("pace-company").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.company = button.dataset.company;
      document.querySelectorAll("#pace-company button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    draw();
  }

  function renderTahlil() {
    const monthOptions = PERF_MONTHS.map(([id, label]) => `<option value="${id}">${label}</option>`).join("");
    const groupButtons = R.groups.map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");
    const sectorOptions = R.sectors.map((row) => `<option value="${esc(row.name)}">${esc(row.name)}</option>`).join("");
    const app = document.getElementById("app");
    const state = {
      sector: "all",
      group: "all",
      company: "all",
      from: 7,
      to: 10,
      opex: false,
      ageOp: "",
      ageValue: "",
      marginOp: "",
      marginValue: "",
      sort: "age",
      dir: -1,
    };

    function selectedMonths() {
      const months = [];
      for (let month = state.from; month <= state.to; month += 1) months.push(month);
      return months;
    }

    function monthName(id) {
      return PERF_MONTHS.find(([month]) => month === id)[1];
    }

    function price(amount, qty) {
      return Math.abs(qty) > 1e-6 ? amount / qty : null;
    }

    function profitOf(amount, qty, unitCost, company) {
      let profit = amount - qty * unitCost;
      if (state.opex && company === "tirador") profit -= amount * TIRADOR_OPEX_RATE;
      return profit;
    }

    function marginOf(profit, amount) {
      if (Math.abs(amount) <= 0.005) return null;
      return profit / amount;
    }

    function qtyCell(qty, amount, shownMargin) {
      return `${num(qty, "qty")}<span class="qty-meta">السعر ${num(price(amount, qty), "money")}</span><span class="qty-meta">الهامش ${num(shownMargin, "deltaPct")}</span>`;
    }

    function companies() {
      if (state.company === "all") return ["atwar", "tirador"];
      return [state.company];
    }

    function passesBound(value, op, raw) {
      if (!op || String(raw).trim() === "") return true;
      const limit = Number(raw);
      if (!Number.isFinite(limit)) return true;
      if (!finite(value)) return false;
      return op === "lt" ? value < limit : value > limit;
    }

    function ageText(value) {
      if (!finite(value)) return num(null, "qty");
      return `<span class="num">${value.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>`;
    }

    function closeStockOf(item) {
      const source = item.closeStock || item.sepStock;
      const parts = Array.isArray(source) ? source : [source || 0, 0];
      if (state.company === "atwar") return parts[0] || 0;
      if (state.company === "tirador") return parts[1] || 0;
      return (parts[0] || 0) + (parts[1] || 0);
    }

    function columns() {
      const list = [
        { key: "sku", label: "رقم الصنف", type: "text", stick: true, html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
        { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
      ];
      if (companies().includes("atwar")) {
        selectedMonths().forEach((month) => {
          list.push({
            key: `aq${month}`,
            label: `أطوار ${monthName(month)}`,
            type: "num",
            html: (row) => qtyCell(row[`aq${month}`], row[`as${month}`], row[`am${month}`]),
          });
        });
      }
      if (companies().includes("tirador")) {
        selectedMonths().forEach((month) => {
          list.push({
            key: `tq${month}`,
            label: `لوازم ${monthName(month)}`,
            type: "num",
            html: (row) => qtyCell(row[`tq${month}`], row[`ts${month}`], row[`tm${month}`]),
          });
        });
      }
      list.push({ key: "qty", label: "إجمالي الكمية المباعة", type: "num", html: (row) => qtyCell(row.qty, row.sales, row.margin) });
      list.push({ key: "closeStock", label: "إجمالي مخزون نهاية أكتوبر", type: "num", html: (row) => num(row.closeStock, "qty") });
      list.push({ key: "margin", label: "متوسط الربحية", type: "num", html: (row) => num(row.margin, "deltaPct") });
      list.push({ key: "age", label: "عمر المخزون", type: "num", html: (row) => ageText(row.age) });
      return list;
    }

    function rows() {
      const months = selectedMonths();
      const span = months.length;
      return R.itemPerf.filter((item) => {
        if (state.group !== "all" && String(item.group) !== String(state.group)) return false;
        if (state.sector !== "all" && item.sector !== state.sector) return false;
        return true;
      }).map((item) => {
        const row = {
          sku: item.sku,
          name: item.name,
          closeStock: closeStockOf(item),
          qty: 0,
          sales: 0,
          profit: 0,
        };
        months.forEach((month) => {
          const atwar = item.atwar[month - 7];
          const tirador = item.tirador[month - 7];
          row[`aq${month}`] = atwar[0];
          row[`as${month}`] = atwar[1];
          row[`am${month}`] = marginOf(profitOf(atwar[1], atwar[0], item.unitCost, "atwar"), atwar[1]);
          row[`tq${month}`] = tirador[0];
          row[`ts${month}`] = tirador[1];
          row[`tm${month}`] = marginOf(profitOf(tirador[1], tirador[0], item.unitCost, "tirador"), tirador[1]);
          companies().forEach((company) => {
            const qty = company === "atwar" ? atwar[0] : tirador[0];
            const sales = company === "atwar" ? atwar[1] : tirador[1];
            row.qty += qty;
            row.sales += sales;
            row.profit += profitOf(sales, qty, item.unitCost, company);
          });
        });
        row.margin = marginOf(row.profit, row.sales);
        const monthly = span ? row.qty / span : 0;
        row.age = monthly > 1e-6 ? row.closeStock / monthly : null;
        return row;
      }).filter((row) => {
        if (!passesBound(row.age, state.ageOp, state.ageValue)) return false;
        if (!passesBound(row.margin == null ? null : row.margin * 100, state.marginOp, state.marginValue)) return false;
        return true;
      });
    }

    function draw() {
      const view = rows();
      const tableColumns = columns();
      if (!tableColumns.some((column) => column.key === state.sort)) state.sort = "age";
      const sorted = sortRows(view, tableColumns, state.sort, state.dir);
      const closeStock = view.reduce((sum, row) => sum + row.closeStock, 0);
      const qty = view.reduce((sum, row) => sum + row.qty, 0);
      const span = state.to - state.from + 1;
      const monthly = span ? qty / span : 0;
      const age = monthly > 1e-6 ? closeStock / monthly : null;
      const stockNote = state.company === "atwar" ? "مستودعات أطوار والمناديب" : state.company === "tirador" ? "مستودعات تيرادور" : "أطوار والمناديب وتيرادور";
      document.getElementById("tahlil-kpis").innerHTML = kpis([
        { label: "الأصناف", html: num(view.length, "qty") },
        { label: "مخزون نهاية أكتوبر", html: num(closeStock, "qty"), note: stockNote },
        { label: "إجمالي الكمية المباعة", html: num(qty, "qty"), note: `${monthName(state.from)} إلى ${monthName(state.to)}` },
        { label: "متوسط الحركة الشهرية", html: num(monthly, "qty") },
        { label: "عمر المخزون", html: ageText(age), note: "شهر للمتبقي" },
      ]);
      const groupLabel = state.group === "all" ? "كل المجموعات" : R.groups.find((group) => String(group.id) === String(state.group)).name;
      const sectorLabel = state.sector === "all" ? "كل القطاعات" : state.sector;
      const companyLabel = state.company === "atwar" ? "أطوار" : state.company === "tirador" ? "لوازم" : "كل الشركات";
      const bounds = [];
      if (state.ageOp && String(state.ageValue).trim() !== "") bounds.push(`عمر المخزون ${state.ageOp === "lt" ? "أقل من" : "أكبر من"} ${state.ageValue} شهر`);
      if (state.marginOp && String(state.marginValue).trim() !== "") bounds.push(`متوسط الربحية ${state.marginOp === "lt" ? "أقل من" : "أكبر من"} ${state.marginValue}%`);
      if (state.opex && state.company !== "atwar") bounds.push("بعد خصم مخصص لوازم");
      document.getElementById("tahlil-banner").textContent = `التصفية المطبقة: ${companyLabel}، ${sectorLabel}، ${groupLabel}، من ${monthName(state.from)} إلى ${monthName(state.to)}${bounds.length ? `، ${bounds.join("، ")}` : ""}.`;
      document.getElementById("tahlil-meta").innerHTML = `المعروض ${num(view.length, "qty")} صنفاً.`;
      const host = document.getElementById("tahlil-table");
      host.innerHTML = sorted.length ? tableHtml(tableColumns, sorted, state.sort, state.dir) : `<p class="lead">لا توجد أصناف لهذا الاختيار.</p>`;
      const wrap = host.querySelector(".table-wrap");
      if (wrap) wrap.classList.add("open");
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          const type = th.dataset.t || "num";
          if (state.sort === key) state.dir *= -1;
          else {
            state.sort = key;
            state.dir = type === "text" ? 1 : -1;
          }
          draw();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
    }

    app.innerHTML = `
      <div id="tahlil-kpis"></div>
      <p id="tahlil-banner" class="note"></p>
      <label class="check-option">
        <input type="checkbox" id="tahlil-opex">
        <span>
          خصم مخصص المصاريف التشغيلية التقديرية من نتائج تيرادور
          <small>المخصص يساوي 30% من إيراد لوازم، ويُطرح من الربح قبل حساب الهامش ومتوسط الربحية. نتائج أطوار تبقى كما هي.</small>
        </span>
      </label>
      <section class="section">
        <h2>تحليل أداء الأصناف</h2>
        <div class="toolbar">
          <label class="field">الشركة
            <select id="tahlil-company">
              <option value="all">الكل</option>
              <option value="atwar">أطوار</option>
              <option value="tirador">لوازم</option>
            </select>
          </label>
          <label class="field">القطاع
            <select id="tahlil-sector"><option value="all">كل القطاعات</option>${sectorOptions}</select>
          </label>
          <label class="field">من شهر
            <select id="tahlil-from">${monthOptions}</select>
          </label>
          <label class="field">إلى شهر
            <select id="tahlil-to">${monthOptions}</select>
          </label>
          <label class="field">عمر المخزون
            <span class="bound">
              <select id="tahlil-age-op">
                <option value="">بدون حد</option>
                <option value="lt">أقل من</option>
                <option value="gt">أكبر من</option>
              </select>
              <input id="tahlil-age-value" type="number" inputmode="decimal" step="any" placeholder="شهر">
            </span>
          </label>
          <label class="field">متوسط الربحية
            <span class="bound">
              <select id="tahlil-margin-op">
                <option value="">بدون حد</option>
                <option value="lt">أقل من</option>
                <option value="gt">أكبر من</option>
              </select>
              <input id="tahlil-margin-value" type="number" inputmode="decimal" step="any" placeholder="%">
            </span>
          </label>
        </div>
        <div class="chips" id="tahlil-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <p class="meta-line" id="tahlil-meta"></p>
        <p class="scroll-hint">تحت كل كمية يظهر متوسط سعر البيع ثم هامش الربح. انقر عنوان العمود للترتيب.</p>
        <div id="tahlil-table"></div>
      </section>`;

    document.getElementById("tahlil-to").value = "10";
    document.getElementById("tahlil-opex").addEventListener("change", (event) => {
      state.opex = event.target.checked;
      draw();
    });
    document.getElementById("tahlil-company").addEventListener("change", (event) => {
      state.company = event.target.value;
      draw();
    });
    document.getElementById("tahlil-age-op").addEventListener("change", (event) => {
      state.ageOp = event.target.value;
      draw();
    });
    document.getElementById("tahlil-age-value").addEventListener("input", (event) => {
      state.ageValue = event.target.value;
      draw();
    });
    document.getElementById("tahlil-margin-op").addEventListener("change", (event) => {
      state.marginOp = event.target.value;
      draw();
    });
    document.getElementById("tahlil-margin-value").addEventListener("input", (event) => {
      state.marginValue = event.target.value;
      draw();
    });
    document.getElementById("tahlil-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("tahlil-from").addEventListener("change", (event) => {
      state.from = Number(event.target.value);
      if (state.from > state.to) {
        state.to = state.from;
        document.getElementById("tahlil-to").value = String(state.to);
      }
      draw();
    });
    document.getElementById("tahlil-to").addEventListener("change", (event) => {
      state.to = Number(event.target.value);
      if (state.to < state.from) {
        state.from = state.to;
        document.getElementById("tahlil-from").value = String(state.from);
      }
      draw();
    });
    document.getElementById("tahlil-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#tahlil-groups button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    draw();
  }

  function renderQaemat() {
    const list = R.slowList || [];
    const app = document.getElementById("app");
    const STOCK_POOLS = [
      { id: "atwarWh", key: "monthAtwarWh", label: "مستودعات أطوار" },
      { id: "reps", key: "monthReps", label: "مستودعات المناديب" },
      { id: "lawazem", key: "monthLawazem", label: "فروع لوازم" },
    ];
    const state = {
      q: "",
      sector: "all",
      subSector: "all",
      group: "all",
      stockPool: "all",
      priceMismatch: false,
      sort: "sku",
      dir: 1,
    };
    const summaryState = { sort: "sku", dir: -1 };
    const sectors = [...new Set(list.map((row) => row.sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
    const subSectors = [...new Set(list.map((row) => row.subSector).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
    const asOf = R.meta.monthStockAsOf || "2026-10-31";
    const asOfLabel = asOf === "2026-10-31"
      ? "31 أكتوبر 2026"
      : asOf === "2026-12-29"
        ? "29 ديسمبر 2026"
      : asOf === "2026-12-25"
        ? "25 ديسمبر 2026"
      : asOf === "2026-12-18"
        ? "18 ديسمبر 2026"
      : asOf === "2026-12-11"
        ? "11 ديسمبر 2026"
      : asOf === "2026-12-12"
        ? "12 ديسمبر 2026"
      : asOf === "2026-12-05"
        ? "5 ديسمبر 2026"
      : asOf === "2026-11-30"
        ? "30 نوفمبر 2026"
      : asOf === "2026-11-28"
        ? "28 نوفمبر 2026"
      : asOf === "2026-11-21"
        ? "21 نوفمبر 2026"
      : asOf === "2026-11-14"
        ? "14 نوفمبر 2026"
        : asOf;

    function priceMismatch(row) {
      const approved = row.approvedPrice;
      return finite(approved) && Math.abs(approved) > 1e-9 && finite(row.systemPrice) && Math.abs(row.systemPrice - approved) > 1e-9;
    }

    function hasApproved(row) {
      return row.approvedPrice != null && finite(row.approvedPrice);
    }

    function stockQty(row, key) {
      if (key === "monthAtwarWh" && row.monthAtwarWh == null && row.monthReps == null) return row.monthAtwar || 0;
      if (key === "monthLawazem" && row.monthLawazem == null) return row.monthTirador || 0;
      return row[key] || 0;
    }

    function selectedStockQty(row) {
      if (state.stockPool === "all") return row.monthTotal || 0;
      const pool = STOCK_POOLS.find((item) => item.id === state.stockPool);
      return pool ? stockQty(row, pool.key) : row.monthTotal || 0;
    }

    function matchesStockPool(row) {
      if (state.stockPool === "all") return true;
      return Math.abs(selectedStockQty(row)) > 1e-6;
    }

    const summaryColumns = [
      { key: "sector", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.sector) },
      { key: "sku", label: "عدد الأصناف", type: "num", html: (row) => num(row.sku, "qty") },
      { key: "approved", label: "بأسعار معتمدة", type: "num", html: (row) => num(row.approved, "qty") },
      { key: "mismatch", label: "أسعار نظام غير مطابقة", type: "num", html: (row) => num(row.mismatch, "qty") },
      { key: "missing", label: "بدون أسعار معتمدة", type: "num", html: (row) => num(row.missing, "qty") },
    ];

    function sectorSummary() {
      const map = new Map();
      list.forEach((row) => {
        const name = row.sector || "بدون قطاع";
        let rec = map.get(name);
        if (!rec) {
          rec = { sector: name, sku: 0, approved: 0, mismatch: 0, missing: 0 };
          map.set(name, rec);
        }
        rec.sku += 1;
        if (hasApproved(row)) {
          rec.approved += 1;
          if (priceMismatch(row)) rec.mismatch += 1;
        } else {
          rec.missing += 1;
        }
      });
      return [...map.values()];
    }

    const columns = [
      { key: "sku", label: "رقم الصنف", type: "text", stick: true, html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
      { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
      { key: "sector", label: "القطاع الرئيسي", type: "text", clip: true, html: (row) => esc(row.sector) },
      { key: "subSector", label: "القطاع الفرعي", type: "text", clip: true, html: (row) => esc(row.subSector) },
      { key: "groupName", label: "مجموعة الرواكد", type: "text", html: (row) => esc(row.groupName) },
      { key: "openQty", label: "إجمالي المخزون الافتتاحي", type: "num", html: (row) => num(row.openQty, "qty") },
      { key: "monthAtwarWh", label: "مستودعات أطوار", type: "num", html: (row) => num(stockQty(row, "monthAtwarWh"), "qty") },
      { key: "monthReps", label: "مستودعات المناديب", type: "num", html: (row) => num(stockQty(row, "monthReps"), "qty") },
      { key: "monthLawazem", label: "فروع لوازم", type: "num", html: (row) => num(stockQty(row, "monthLawazem"), "qty") },
      { key: "monthTotal", label: "إجمالي مخزون نهاية الأسبوع", type: "num", html: (row) => num(row.monthTotal, "qty") },
      { key: "clearQty", label: "كمية التصريف", type: "num", html: (row) => num(row.clearQty, "deltaQty") },
      { key: "approvedPrice", label: "سعر البيع المعتمد", type: "num", html: (row) => num(row.approvedPrice, "money") },
      {
        key: "systemPrice",
        label: "سعر البيع في النظام",
        type: "num",
        html: (row) => {
          const price = num(row.systemPrice, "money");
          return priceMismatch(row) ? `<span class="neg">${price}</span>` : price;
        },
      },
    ];

    function rows() {
      const query = state.q.trim();
      return list.filter((row) => {
        if (state.sector !== "all" && row.sector !== state.sector) return false;
        if (state.subSector !== "all" && row.subSector !== state.subSector) return false;
        if (state.group !== "all" && String(row.group) !== String(state.group)) return false;
        if (!matchesStockPool(row)) return false;
        if (state.priceMismatch && !priceMismatch(row)) return false;
        if (!query) return true;
        return row.sku.includes(query) || (row.name || "").includes(query) || (row.sector || "").includes(query) || (row.subSector || "").includes(query);
      });
    }

    function drawSummary() {
      const summary = sectorSummary();
      const totals = summary.reduce(
        (acc, row) => {
          acc.sku += row.sku;
          acc.approved += row.approved;
          acc.mismatch += row.mismatch;
          acc.missing += row.missing;
          return acc;
        },
        { sku: 0, approved: 0, mismatch: 0, missing: 0 },
      );
      mountTable(document.getElementById("qaemat-summary"), summaryColumns, summary, summaryState, drawSummary);
      const wrap = document.querySelector("#qaemat-summary .table-wrap");
      if (wrap) wrap.classList.add("open");
      document.getElementById("qaemat-summary-meta").innerHTML =
        `القطاعات ${num(summary.length, "qty")}. أصناف ${num(totals.sku, "qty")}، بأسعار معتمدة ${num(totals.approved, "qty")}، غير مطابقة ${num(totals.mismatch, "qty")}، بدون معتمد ${num(totals.missing, "qty")}.`;
    }

    function draw() {
      const view = rows();
      const sorted = sortRows(view, columns, state.sort, state.dir);
      const openQty = view.reduce((sum, row) => sum + (row.openQty || 0), 0);
      const monthAtwarWh = view.reduce((sum, row) => sum + stockQty(row, "monthAtwarWh"), 0);
      const monthReps = view.reduce((sum, row) => sum + stockQty(row, "monthReps"), 0);
      const monthLawazem = view.reduce((sum, row) => sum + stockQty(row, "monthLawazem"), 0);
      const monthTotal = view.reduce((sum, row) => sum + (row.monthTotal || 0), 0);
      const selectedStock = view.reduce((sum, row) => sum + selectedStockQty(row), 0);
      const clearQty = view.reduce((sum, row) => sum + (row.clearQty || 0), 0);
      const stockLabel = state.stockPool === "all"
        ? "مخزون نهاية الأسبوع"
        : `مخزون ${(STOCK_POOLS.find((item) => item.id === state.stockPool) || {}).label || ""}`;
      document.getElementById("qaemat-kpis").innerHTML = kpis([
        { label: "الأصناف", html: num(view.length, "qty") },
        { label: "المخزون الافتتاحي", html: num(openQty, "qty") },
        { label: stockLabel, html: num(selectedStock, "qty"), note: asOfLabel },
        { label: "مستودعات أطوار", html: num(monthAtwarWh, "qty") },
        { label: "مستودعات المناديب", html: num(monthReps, "qty") },
        { label: "فروع لوازم", html: num(monthLawazem, "qty"), note: `الإجمالي ${fmtQty(monthTotal)} · تصريف ${fmtQty(clearQty)}` },
      ]);
      const sectorLabel = state.sector === "all" ? "كل القطاعات" : state.sector;
      const subLabel = state.subSector === "all" ? "كل القطاعات الفرعية" : state.subSector;
      const groupLabel = state.group === "all" ? "كل المجموعات" : (R.groups.find((group) => String(group.id) === String(state.group)) || { name: state.group }).name;
      const stockPoolLabel = state.stockPool === "all" ? "كل مواقع المخزون" : (STOCK_POOLS.find((item) => item.id === state.stockPool) || {}).label;
      const mismatchLabel = state.priceMismatch ? "، أسعار النظام المخالفة فقط" : "";
      document.getElementById("qaemat-banner").textContent = `التصفية المطبقة: ${sectorLabel}، ${subLabel}، ${groupLabel}، ${stockPoolLabel}${state.q.trim() ? `، بحث «${state.q.trim()}»` : ""}${mismatchLabel}.`;
      document.getElementById("qaemat-meta").innerHTML = `المعروض ${num(view.length, "qty")} من ${num(list.length, "qty")} صنفاً.`;
      mountTable(document.getElementById("qaemat-table"), columns, sorted, state, draw);
      const wrap = document.querySelector("#qaemat-table .table-wrap");
      if (wrap) wrap.classList.add("open");
    }

    const sectorOptions = sectors.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
    const subOptions = subSectors.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
    const groupButtons = R.groups.map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");
    const stockButtons = STOCK_POOLS.map((pool) => `<button type="button" data-stock="${pool.id}" aria-pressed="false">${esc(pool.label)}</button>`).join("");
    const mismatchCount = list.filter(priceMismatch).length;

    app.innerHTML = `
      <div id="qaemat-kpis"></div>
      <p id="qaemat-banner" class="note"></p>
      <section class="section">
        <h2>ملخص القطاعات</h2>
        <p class="lead">عدد الأصناف لكل قطاع، وما له سعر معتمد، وما سعر نظامه غير مطابق للمعتمد، وما بلا سعر معتمد.</p>
        <p class="meta-line" id="qaemat-summary-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
        <div id="qaemat-summary"></div>
      </section>
      <section class="section">
        <h2>قائمة الأصناف الراكدة</h2>
        <div class="toolbar">
          <label class="field">بحث
            <input id="qaemat-q" type="search" placeholder="رقم الصنف أو الوصف">
          </label>
          <label class="field">القطاع الرئيسي
            <select id="qaemat-sector"><option value="all">كل القطاعات</option>${sectorOptions}</select>
          </label>
          <label class="field">القطاع الفرعي
            <select id="qaemat-sub"><option value="all">كل القطاعات الفرعية</option>${subOptions}</select>
          </label>
        </div>
        <label class="check-option">
          <input type="checkbox" id="qaemat-mismatch">
          <span>
            عرض أسعار النظام المخالفة فقط
            <small>الأصناف ذات السعر المعتمد غير الصفري والمختلف عن سعر النظام (${fmtQty(mismatchCount)} صنفاً).</small>
          </span>
        </label>
        <div class="chips" id="qaemat-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <p class="lead">تصفية المخزون حسب موقع التخزين. عند اختيار موقع تُعرض الأصناف ذات رصيد غير صفري فيه فقط.</p>
        <div class="chips" id="qaemat-stock">
          <button type="button" data-stock="all" aria-pressed="true">كل المواقع</button>
          ${stockButtons}
        </div>
        <div class="toolbar">
          <button type="button" id="qaemat-export" class="action">تصدير القائمة والمخزون إلى إكسل</button>
        </div>
        <p class="meta-line" id="qaemat-meta"></p>
        <p class="scroll-hint">مخزون نهاية الأسبوع حتى ${esc(asOfLabel)}. سعر النظام = أقل شريحة في قائمة سعر بيع عملاء أطوار. انقر عنوان العمود للترتيب.</p>
        <div id="qaemat-table"></div>
      </section>`;

    function exportPriceWorkbook() {
      const view = sortRows(rows(), columns, state.sort, state.dir);
      const headers = [
        "رقم الصنف",
        "الوصف",
        "القطاع الرئيسي",
        "القطاع الفرعي",
        "مجموعة الرواكد",
        "مخزون مستودعات أطوار",
        "مخزون المناديب",
        "مخزون لوازم",
        "سعر البيع المعتمد",
        "سعر البيع في النظام",
      ];
      function cellXml(value) {
        if (value == null || value === "") return `<Cell><Data ss:Type="String"></Data></Cell>`;
        if (typeof value === "number" && Number.isFinite(value)) {
          return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
        }
        return `<Cell><Data ss:Type="String">${esc(value)}</Data></Cell>`;
      }
      const body = view.map((row) => {
        const values = [
          row.sku,
          row.name,
          row.sector,
          row.subSector,
          row.groupName,
          stockQty(row, "monthAtwarWh"),
          stockQty(row, "monthReps"),
          stockQty(row, "monthLawazem"),
          row.approvedPrice == null ? "" : row.approvedPrice,
          row.systemPrice == null ? "" : row.systemPrice,
        ];
        return `<Row>${values.map(cellXml).join("")}</Row>`;
      }).join("");
      const head = `<Row>${headers.map((label) => `<Cell><Data ss:Type="String">${esc(label)}</Data></Cell>`).join("")}</Row>`;
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="قائمة الرواكد">
  <Table>${head}${body}</Table>
 </Worksheet>
</Workbook>`;
      const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `قائمة_الرواكد_المخزون_${stamp}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    document.getElementById("qaemat-q").addEventListener("input", (event) => {
      state.q = event.target.value;
      draw();
    });
    document.getElementById("qaemat-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("qaemat-sub").addEventListener("change", (event) => {
      state.subSector = event.target.value;
      draw();
    });
    document.getElementById("qaemat-mismatch").addEventListener("change", (event) => {
      state.priceMismatch = event.target.checked;
      draw();
    });
    document.getElementById("qaemat-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#qaemat-groups button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    document.getElementById("qaemat-stock").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      state.stockPool = button.dataset.stock;
      document.querySelectorAll("#qaemat-stock button").forEach((item) => {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      draw();
    });
    document.getElementById("qaemat-export").addEventListener("click", exportPriceWorkbook);
    drawSummary();
    draw();
  }

  function renderInjaz(host) {
    const root = host || document.getElementById("app");
    const embedded = Boolean(host);
    const monthKey = { 7: "jul", 8: "aug", 9: "sep", 10: "oct", 11: "nov", 12: "dec" };
    const targets = [
      { id: "2026-q3", label: "الربع الثالث 2026", rate: 0.1, months: [7, 8, 9], span: "يوليو إلى سبتمبر", partial: false },
      { id: "2026-q4", label: "الربع الرابع 2026", rate: 0.2, months: [10, 11, 12], span: "أكتوبر إلى 29 ديسمبر", partial: true },
    ];
    const bases = new Map();
    R.items.forEach((item) => {
      const name = item.sector || "بدون قطاع";
      let row = bases.get(name);
      if (!row) {
        row = { name, openValue: 0, months: { 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 } };
        bases.set(name, row);
      }
      const unit = item.unitCost || 0;
      row.openValue += item.openValue || 0;
      Object.entries(monthKey).forEach(([month, key]) => {
        row.months[month] += (item[key] || 0) * unit;
      });
    });

    function targetRate(value) {
      if (!finite(value)) return num(null, "pct");
      const band = value < 0.8 ? "rate-low" : value < 1 ? "rate-mid" : "rate-high";
      return `<span class="num ${band}">${fmtPct(value)}</span>`;
    }

    function rowsFor(target) {
      return [...bases.values()].map((row) => {
        const cleared = target.months.reduce((sum, month) => sum + (row.months[month] || 0), 0);
        const goal = row.openValue * target.rate;
        return {
          name: row.name,
          openValue: row.openValue,
          goal,
          cleared,
          rate: goal > 0.005 ? cleared / goal : null,
          left: goal - cleared,
        };
      });
    }

    const columns = [
      { key: "name", label: "القطاع", type: "text", stick: true, clip: true, html: (row) => esc(row.name) },
      { key: "openValue", label: "تكلفة الافتتاح", type: "num", html: (row) => num(row.openValue, "money") },
      { key: "goal", label: "المستهدف", type: "num", html: (row) => num(row.goal, "money") },
      { key: "cleared", label: "تكلفة المباع", type: "num", html: (row) => num(row.cleared, "money") },
      { key: "rate", label: "الإنجاز", type: "num", html: (row) => targetRate(row.rate) },
      { key: "left", label: "المتبقي", type: "num", html: (row) => num(row.left, "money") },
    ];
    const state = { target: targets.length - 1, sort: "left", dir: -1 };
    const options = targets.map((target, index) => `<option value="${index}">${esc(target.label)} — ${fmtPct(target.rate)}</option>`).join("");
    root.innerHTML = `
      <section class="section">
        ${embedded ? `<h2>تطور الإنجاز</h2>` : ""}
        <div class="toolbar">
          <label class="field">المستهدف
            <select id="injaz-target">${options}</select>
          </label>
        </div>
        <p id="injaz-banner" class="note"></p>
        <div id="injaz-summary"></div>
      </section>
      <section class="section">
        <h2>الإنجاز مقابل المستهدف بالقطاع</h2>
        <p class="lead">المتبقي الأكبر يظهر أولاً. الأخضر بلغ المستهدف أو تجاوزه، والأصفر بين 80% و100%، والأحمر دون 80%.</p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
        <div id="injaz-table"></div>
      </section>`;
    const select = root.querySelector("#injaz-target");
    select.value = String(state.target);

    function kpiCard(item) {
      return `<article class="kpi ${item.tone || ""}">
        <p class="kpi-label">${esc(item.label)}</p>
        <p class="kpi-value">${item.html}</p>
        ${item.note ? `<p class="kpi-note">${item.note}</p>` : ""}
      </article>`;
    }

    function draw() {
      const target = targets[state.target];
      const rows = rowsFor(target);
      const openValue = rows.reduce((sum, row) => sum + row.openValue, 0);
      const cleared = rows.reduce((sum, row) => sum + row.cleared, 0);
      const goal = openValue * target.rate;
      const rate = goal ? cleared / goal : null;
      root.querySelector("#injaz-banner").textContent = target.id === "2026-q4"
        ? `${target.label} جزئي، ويغطي ${target.span}. بقية نوفمبر وديسمبر لم تدخلا بعد.`
        : target.partial
          ? `${target.label} جزئي، ويغطي ${target.span}.`
          : `${target.label} مكتمل، ويغطي ${target.span}.`;
      root.querySelector("#injaz-summary").innerHTML = `
        <div class="summary-row">
          ${donutCard(rate, `إنجاز ${target.label}`, `${fmtMoney(cleared)} من مستهدف ${fmtMoney(goal)}`)}
          ${kpiCard({ label: "المستهدف", html: num(goal, "money"), note: `${fmtPct(target.rate)} من تكلفة الافتتاح` })}
          ${kpiCard({ label: "تكلفة المباع", html: num(cleared, "money"), note: target.span })}
          ${kpiCard({ label: "الإنجاز", html: targetRate(rate), tone: rate >= 1 ? "good" : "bad", note: `المتبقي ${fmtMoney(goal - cleared)}` })}
        </div>`;
      const host = root.querySelector("#injaz-table");
      host.innerHTML = tableHtml(columns, sortRows(rows, columns, state.sort, state.dir), state.sort, state.dir);
      const wrap = host.querySelector(".table-wrap");
      if (wrap) wrap.classList.add("open");
      host.querySelectorAll("th[data-k]").forEach((th) => {
        const activate = () => {
          const key = th.dataset.k;
          if (state.sort === key) state.dir *= -1;
          else {
            state.sort = key;
            state.dir = th.dataset.t === "text" ? 1 : -1;
          }
          draw();
        };
        th.addEventListener("click", activate);
        th.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        });
      });
    }

    select.addEventListener("change", () => {
      state.target = Number(select.value);
      draw();
    });
    draw();
  }

  function renderQima() {
    const slow = R.slowList || [];
    const bySku = new Map((R.items || []).map((item) => [item.sku, item]));
    const itemWeeks = R.itemWeeks || {};
    const paceWeeks = (R.pace && R.pace.weeks) || [];
    const paceMonths = (R.pace && R.pace.months) || [];
    const monthKey = { 7: "jul", 8: "aug", 9: "sep", 10: "oct", 11: "nov", 12: "dec" };
    const app = document.getElementById("app");
    const state = {
      q: "",
      sector: "all",
      group: "all",
      priceSource: "all",
      periodMode: "month",
      periodId: paceMonths.length ? String(paceMonths[paceMonths.length - 1].id) : "all",
      sort: "soldValue",
      dir: -1,
    };
    const monthSummaryState = { sort: "id", dir: 1 };

    function sellPriceOf(row) {
      // Approved price only if recorded and non-zero; else lowest Atwar system tier.
      if (row.approvedPrice != null && finite(row.approvedPrice) && Math.abs(row.approvedPrice) > 1e-9) {
        return { price: row.approvedPrice, source: "approved", sourceLabel: "معتمد" };
      }
      if (row.systemPrice != null && finite(row.systemPrice) && Math.abs(row.systemPrice) > 1e-9) {
        return { price: row.systemPrice, source: "system", sourceLabel: "أدنى شريحة أطوار" };
      }
      return { price: null, source: "missing", sourceLabel: "بدون سعر" };
    }

    function qtyFor(item, sku) {
      if (state.periodMode === "month" && state.periodId !== "all") {
        const key = monthKey[Number(state.periodId)];
        return key ? item[key] || 0 : 0;
      }
      if (state.periodMode === "week" && state.periodId !== "all") {
        const weeks = itemWeeks[sku] || {};
        return weeks[state.periodId] || 0;
      }
      return item.netQty || 0;
    }

    function periodLabel() {
      if (state.periodMode === "month" && state.periodId !== "all") {
        const month = paceMonths.find((row) => String(row.id) === String(state.periodId));
        return month ? `${month.label}${month.partial ? " (جزئي)" : ""}` : `شهر ${state.periodId}`;
      }
      if (state.periodMode === "week" && state.periodId !== "all") {
        const week = paceWeeks.find((row) => row.id === state.periodId);
        return week ? `${week.label}${week.partial ? " (جزئي)" : ""}` : state.periodId;
      }
      return "كل الفترة";
    }

    function pricedRows() {
      return slow.map((row) => {
        const item = bySku.get(row.sku) || {};
        const unitCost = row.unitCost != null ? row.unitCost : item.unitCost || 0;
        const sell = sellPriceOf(row);
        return {
          sku: row.sku,
          name: row.name || item.name || "",
          sector: row.sector || item.sector || "",
          group: row.group,
          groupName: row.groupName || "",
          item,
          unitCost,
          sellPrice: sell.price,
          priceSource: sell.source,
          priceSourceLabel: sell.sourceLabel,
        };
      });
    }

    function withQty(baseRows) {
      return baseRows.map((row) => {
        const qty = qtyFor(row.item, row.sku);
        const soldCost = qty * (row.unitCost || 0);
        const soldValue = row.sellPrice == null ? null : qty * row.sellPrice;
        const spread = soldValue == null ? null : soldValue - soldCost;
        return {
          ...row,
          qty,
          soldCost,
          soldValue,
          spread,
          margin: soldValue ? spread / soldValue : null,
        };
      });
    }

    function monthSummaryRows(baseRows) {
      return paceMonths.map((month) => {
        const key = monthKey[Number(month.id)];
        let qty = 0;
        let soldCost = 0;
        let soldValue = 0;
        let pricedQty = 0;
        let missingQty = 0;
        baseRows.forEach((row) => {
          const amount = key ? row.item[key] || 0 : 0;
          if (Math.abs(amount) < 1e-9) return;
          qty += amount;
          soldCost += amount * (row.unitCost || 0);
          if (row.sellPrice == null) missingQty += amount;
          else {
            pricedQty += amount;
            soldValue += amount * row.sellPrice;
          }
        });
        const spread = soldValue - soldCost;
        return {
          id: month.id,
          label: month.label,
          partial: month.partial,
          qty,
          pricedQty,
          missingQty,
          soldCost,
          soldValue,
          spread,
          margin: soldValue ? spread / soldValue : null,
        };
      });
    }

    const sectors = [...new Set(slow.map((row) => row.sector || (bySku.get(row.sku) || {}).sector).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar"));
    const baseRows = pricedRows();

    const monthColumns = [
      {
        key: "label",
        label: "الشهر",
        type: "text",
        html: (row) => `${esc(row.label)}${row.partial ? '<span class="qty-meta">جزئي</span>' : ""}`,
      },
      { key: "qty", label: "كمية المباع", type: "num", html: (row) => num(row.qty, "qty") },
      { key: "soldValue", label: "قيمة المباع (معتمد/نظام)", type: "num", html: (row) => num(row.soldValue, "money") },
      { key: "soldCost", label: "تكلفة المباع", type: "num", html: (row) => num(row.soldCost, "money") },
      { key: "spread", label: "الفرق", type: "num", html: (row) => num(row.spread, "profit") },
      { key: "margin", label: "الهامش", type: "num", html: (row) => num(row.margin, "pct") },
      {
        key: "missingQty",
        label: "كمية بلا سعر",
        type: "num",
        html: (row) => (Math.abs(row.missingQty) < 1e-9 ? "—" : num(row.missingQty, "qty")),
      },
    ];

    const columns = [
      { key: "sku", label: "رقم الصنف", type: "text", stick: true, html: (row) => `<span class="sku">${esc(row.sku)}</span>` },
      { key: "name", label: "الوصف", type: "text", clip: true, html: (row) => esc(row.name) },
      { key: "sector", label: "القطاع", type: "text", clip: true, html: (row) => esc(row.sector) },
      { key: "groupName", label: "مجموعة الرواكد", type: "text", html: (row) => esc(row.groupName) },
      { key: "qty", label: "كمية المباع", type: "num", html: (row) => num(row.qty, "qty") },
      {
        key: "sellPrice",
        label: "السعر المستخدم",
        type: "num",
        html: (row) => {
          const price = num(row.sellPrice, "money");
          const belowCost = finite(row.sellPrice) && finite(row.unitCost) && row.sellPrice < row.unitCost;
          const shown = belowCost ? `<span class="neg">${price}</span>` : price;
          if (row.priceSource === "system") return `${shown}<span class="qty-meta">أدنى شريحة أطوار</span>`;
          if (row.priceSource === "missing") return `${shown}<span class="qty-meta">بدون سعر</span>`;
          return `${shown}<span class="qty-meta">معتمد</span>`;
        },
      },
      { key: "unitCost", label: "تكلفة الصنف (أطوار)", type: "num", html: (row) => num(row.unitCost, "money") },
      { key: "soldCost", label: "تكلفة المباع", type: "num", html: (row) => num(row.soldCost, "money") },
      { key: "soldValue", label: "قيمة المباع", type: "num", html: (row) => num(row.soldValue, "money") },
      { key: "spread", label: "الفرق", type: "num", html: (row) => num(row.spread, "profit") },
      { key: "margin", label: "الهامش", type: "num", html: (row) => num(row.margin, "pct") },
    ];

    function syncPeriodSelect() {
      const select = document.getElementById("qima-period");
      const wrap = document.getElementById("qima-period-wrap");
      if (!select || !wrap) return;
      if (state.periodMode === "all") {
        wrap.hidden = true;
        select.innerHTML = `<option value="all">كل الفترة</option>`;
        state.periodId = "all";
        return;
      }
      wrap.hidden = false;
      if (state.periodMode === "month") {
        select.innerHTML = paceMonths.map((month) => {
          const mark = month.partial ? " (جزئي)" : "";
          return `<option value="${esc(month.id)}">${esc(month.label)}${mark}</option>`;
        }).join("");
        if (!paceMonths.some((month) => String(month.id) === String(state.periodId))) {
          state.periodId = paceMonths.length ? String(paceMonths[paceMonths.length - 1].id) : "all";
        }
      } else {
        select.innerHTML = paceWeeks.map((week) => {
          const mark = week.partial ? " (جزئي)" : "";
          return `<option value="${esc(week.id)}">${esc(week.label)}${mark}</option>`;
        }).join("");
        if (!paceWeeks.some((week) => week.id === state.periodId)) {
          state.periodId = paceWeeks.length ? paceWeeks[paceWeeks.length - 1].id : "all";
        }
      }
      select.value = String(state.periodId);
    }

    function scopeBase() {
      const query = state.q.trim();
      return baseRows.filter((row) => {
        if (state.sector !== "all" && row.sector !== state.sector) return false;
        if (state.group !== "all" && String(row.group) !== String(state.group)) return false;
        if (state.priceSource !== "all" && row.priceSource !== state.priceSource) return false;
        if (!query) return true;
        return row.sku.includes(query) || (row.name || "").includes(query) || (row.sector || "").includes(query);
      });
    }

    function filtered() {
      return withQty(scopeBase()).filter((row) => {
        if (state.periodMode !== "all" && Math.abs(row.qty || 0) < 1e-9) return false;
        return true;
      });
    }

    function drawMonthSummary() {
      const rows = monthSummaryRows(scopeBase());
      mountTable(document.getElementById("qima-month-table"), monthColumns, rows, monthSummaryState, drawMonthSummary);
      const wrap = document.querySelector("#qima-month-table .table-wrap");
      if (wrap) wrap.classList.add("open");
      const qty = rows.reduce((sum, row) => sum + (row.qty || 0), 0);
      const soldValue = rows.reduce((sum, row) => sum + (row.soldValue || 0), 0);
      const soldCost = rows.reduce((sum, row) => sum + (row.soldCost || 0), 0);
      document.getElementById("qima-month-meta").innerHTML =
        `مجموع الأشهر المعروضة: كمية ${num(qty, "qty")}، قيمة ${num(soldValue, "money")}، تكلفة ${num(soldCost, "money")}. القيمة محسوبة بالسعر المعتمد أو أدنى شريحة أطوار، لا بأسعار فواتير لوازم.`;
    }

    function draw() {
      const view = filtered();
      const qty = view.reduce((sum, row) => sum + (row.qty || 0), 0);
      const soldCost = view.reduce((sum, row) => sum + (row.soldCost || 0), 0);
      const soldValue = view.reduce((sum, row) => sum + (row.soldValue || 0), 0);
      const spread = soldValue - soldCost;
      const approvedCount = view.filter((row) => row.priceSource === "approved").length;
      const systemCount = view.filter((row) => row.priceSource === "system").length;
      const missingCount = view.filter((row) => row.priceSource === "missing").length;
      document.getElementById("qima-kpis").innerHTML = kpis([
        { label: "الأصناف", html: num(view.length, "qty") },
        { label: "كمية المباع", html: num(qty, "qty"), note: `${periodLabel()} · أطوار + لوازم` },
        { label: "قيمة المباع", html: num(soldValue, "money"), note: "معتمد أو أدنى شريحة أطوار", big: true },
        { label: "تكلفة المباع", html: num(soldCost, "money"), note: "الكمية × تكلفة أطوار" },
        { label: "الفرق", html: num(spread, "profit"), tone: spread >= 0 ? "good" : "bad", note: "القيمة − التكلفة" },
        { label: "مصدر السعر", html: num(approvedCount, "qty"), note: `معتمد ${fmtQty(approvedCount)} · شريحة ${fmtQty(systemCount)} · بلا سعر ${fmtQty(missingCount)}` },
      ]);
      document.getElementById("qima-meta").innerHTML =
        `تفصيل الأصناف للفترة: ${esc(periodLabel())}. المعروض ${num(view.length, "qty")} صنفاً. قيمة المباع ${num(soldValue, "money")} مقابل تكلفة ${num(soldCost, "money")}.`;
      mountTable(document.getElementById("qima-table"), columns, view, state, draw);
      const wrap = document.querySelector("#qima-table .table-wrap");
      if (wrap) wrap.classList.add("open");
      drawMonthSummary();
    }

    const sectorOptions = sectors.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
    const groupButtons = (R.groups || []).map((group) => `<button type="button" data-group="${group.id}" aria-pressed="false">${esc(group.name)}</button>`).join("");

    app.innerHTML = `
      <div id="qima-kpis"></div>
      <section class="section">
        <h2>القيمة الشهرية للمبيعات</h2>
        <p class="lead">لوازم تبيع غالباً بأسعار أعلى من المعتمد. الصفحة تجمع كميات المباع عبر أطوار (لعملاء أطوار) وعبر لوازم، ثم تُسعِّرها بالسعر المعتمد إن وُجد، وإلا بأدنى سعر في شرائح نظام أطوار، لعرض قيمة شهرية موحّدة للمقارنة.</p>
        <p class="meta-line" id="qima-month-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب.</p>
        <div id="qima-month-table"></div>
      </section>
      <section class="section">
        <h2>تفصيل الأصناف</h2>
        <p class="lead">نفس أساس التسعير أعلاه، مع إمكانية عرض شهر أو أسبوع أو كل الفترة، وتصفية القطاع والمجموعة ومصدر السعر.</p>
        <div class="chips" id="qima-period-mode">
          <button type="button" data-mode="all" aria-pressed="false">كل الفترة</button>
          <button type="button" data-mode="month" aria-pressed="true">حسب الشهر</button>
          <button type="button" data-mode="week" aria-pressed="false">حسب الأسبوع</button>
        </div>
        <div class="toolbar">
          <label class="field" id="qima-period-wrap">الفترة
            <select id="qima-period"></select>
          </label>
          <label class="field">بحث
            <input id="qima-q" type="search" placeholder="رقم الصنف أو الوصف">
          </label>
          <label class="field">القطاع
            <select id="qima-sector"><option value="all">كل القطاعات</option>${sectorOptions}</select>
          </label>
          <label class="field">مصدر السعر
            <select id="qima-source">
              <option value="all">كل المصادر</option>
              <option value="approved">السعر المعتمد</option>
              <option value="system">أدنى شريحة أطوار</option>
              <option value="missing">بدون سعر</option>
            </select>
          </label>
        </div>
        <div class="chips" id="qima-groups">
          <button type="button" data-group="all" aria-pressed="true">كل المجموعات</button>
          ${groupButtons}
        </div>
        <p class="meta-line" id="qima-meta"></p>
        <p class="scroll-hint">انقر عنوان العمود للترتيب. عند اختيار شهر أو أسبوع تُعرض الأصناف ذات الحركة فقط.</p>
        <div id="qima-table"></div>
      </section>`;

    document.getElementById("qima-period-mode").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-mode]");
      if (!button) return;
      state.periodMode = button.dataset.mode;
      document.querySelectorAll("#qima-period-mode button").forEach((node) => {
        node.setAttribute("aria-pressed", String(node === button));
      });
      syncPeriodSelect();
      draw();
    });
    document.getElementById("qima-period").addEventListener("change", (event) => {
      state.periodId = event.target.value;
      draw();
    });
    document.getElementById("qima-q").addEventListener("input", (event) => {
      state.q = event.target.value;
      draw();
    });
    document.getElementById("qima-sector").addEventListener("change", (event) => {
      state.sector = event.target.value;
      draw();
    });
    document.getElementById("qima-source").addEventListener("change", (event) => {
      state.priceSource = event.target.value;
      draw();
    });
    document.getElementById("qima-groups").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-group]");
      if (!button) return;
      state.group = button.dataset.group;
      document.querySelectorAll("#qima-groups button").forEach((node) => {
        node.setAttribute("aria-pressed", String(node === button));
      });
      draw();
    });
    syncPeriodSelect();
    draw();
  }

  bootChrome();
  const pages = {
    home: renderHome,
    asnaf: renderAsnaf,
    tirador: renderTirador,
    atwar: renderAtwar,
    ribh: renderProfit,
    haraka: renderHaraka,
    tsec: renderBranchSectors,
    areg: renderAtwarRegions,
    ada: renderItemPerf,
    salb: renderMovementList,
    sifr: renderMovementList,
    pace: renderPace,
    injaz: renderInjaz,
    tahlil: renderTahlil,
    qaemat: renderQaemat,
    qima: renderQima,
  };
  pages[PAGE]();
})();
