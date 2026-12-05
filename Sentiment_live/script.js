const $ = (id) => document.getElementById(id);
const history = [];
const SAMPLES = [
  "I love this phone, the camera is amazing but the battery is a bit disappointing.",
  "This is the WORST service I have ever used. Totally useless!!",
  "The package arrived on Tuesday and contained two items.",
  "Not bad at all, the food was really good and the staff were friendly :)"
];
let sampleIdx = 0;

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
const pct = (x) => Math.round(x * 100) + "%";
const color = (l) => getComputedStyle(document.documentElement)
  .getPropertyValue(l === "Positive" ? "--pos" : l === "Negative" ? "--neg" : "--neu");

function showError(msg = "") { $("error").textContent = msg; }

function render(r) {
  $("result").hidden = false;
  const badge = $("badge");
  badge.textContent = r.label.toUpperCase();
  badge.className = "badge " + r.label;
  $("score").textContent = `Compound score ${r.compound >= 0 ? "+" : ""}${r.compound.toFixed(3)}`;
  const dot = $("dot");
  dot.style.left = ((r.compound + 1) / 2 * 100) + "%";
  dot.style.background = color(r.label);
  for (const k of ["pos", "neu", "neg"]) {
    $("b-" + k).style.width = pct(r[k]);
    $("p-" + k).textContent = pct(r[k]);
  }
  const words = $("words");
  words.textContent = "";
  const hits = r.tokens.filter((t) => t.score !== 0);
  if (!hits.length) words.textContent = "No sentiment-bearing words found.";
  hits.forEach((t) => {
    const s = document.createElement("span");
    s.className = "w " + (t.score > 0 ? "pos" : "neg");
    s.textContent = t.word;
    const sm = document.createElement("small");
    sm.textContent = (t.score > 0 ? "+" : "") + t.score;
    s.append(sm);
    words.append(s, " ");
  });
}

function addHistory(r) {
  history.unshift({ text: r.text, label: r.label, compound: r.compound });
  const body = $("history");
  body.textContent = "";
  history.slice(0, 200).forEach((h) => {
    const tr = document.createElement("tr");
    const a = document.createElement("td"); a.textContent = h.label; a.className = h.label;
    const b = document.createElement("td"); b.textContent = (h.compound >= 0 ? "+" : "") + h.compound.toFixed(3);
    const c = document.createElement("td"); c.textContent = h.text; c.className = "t"; c.title = h.text;
    tr.append(a, b, c);
    tr.onclick = () => { $("input").value = h.text; analyze(false); };
    body.append(tr);
  });
}

async function analyze(save = true) {
  showError();
  const text = $("input").value.trim();
  if (!text) return showError("Please enter some text first.");
  try {
    const r = await post("/api/analyze", { text });
    render(r);
    if (save) addHistory(r);
  } catch (e) { showError(e.message); }
}

async function batch(file) {
  showError();
  const raw = await file.text();
  let texts = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (file.name.toLowerCase().endsWith(".csv")) texts = texts.map((l) => l.replace(/^"|"$/g, "").replace(/","/g, " "));
  try {
    const { results, summary } = await post("/api/batch", { texts });
    results.slice().reverse().forEach(addHistory);
    $("batch").hidden = false;
    $("batch-sum").textContent = `${results.length} lines analyzed — ` +
      `${summary.Positive} positive, ${summary.Neutral} neutral, ${summary.Negative} negative.`;
  } catch (e) { showError(e.message); }
}

function exportCsv() {
  if (!history.length) return showError("Nothing to export yet.");
  const esc = (s) => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = ["text,sentiment,compound", ...history.map((h) => [esc(h.text), h.label, h.compound].join(","))];
  const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "sentiment_history.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

$("analyze").onclick = () => analyze();
$("input").addEventListener("keydown", (e) => { if (e.ctrlKey && e.key === "Enter") analyze(); });
$("sample").onclick = () => { $("input").value = SAMPLES[sampleIdx++ % SAMPLES.length]; analyze(); };
$("clear").onclick = () => { $("input").value = ""; $("result").hidden = true; $("batch").hidden = true; showError(); };
$("file").onchange = (e) => { if (e.target.files[0]) batch(e.target.files[0]); e.target.value = ""; };
$("export").onclick = exportCsv;
