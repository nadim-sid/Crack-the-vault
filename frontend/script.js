import { analyzePassword } from "../modules/analyzer.js";
import { simulateAttack } from "../modules/simulator.js";
import { estimateVerificationWork, formatEstimatedDuration } from "./verificationEstimate.js";

const $ = (id) => document.getElementById(id);
const panels = { analyzer: $("analyzerPanel"), simulator: $("simulatorPanel"), hashing: $("hashingPanel") };
const labels = {
  analyzer: ["01 / Password Analyzer", "How strong is your password?", "Compare simple complexity rules with checks for predictable patterns."],
  simulator: ["02 / Attack Simulator", "How easily can it be guessed?", "Test three bounded, local guessing strategies using the same password."],
  hashing: ["03 / Hashing Lab", "Why storage matters.", "Compare verification times for three password storage approaches."]
};
let benchmarksLoaded = false;
let lastAttack = null;
let benchmarkResults = null;

function password() { return $("password").value; }
function showMessage(id, message) { $(id).textContent = message; }
function openModule(name) {
  $("workspace").hidden = false;
  Object.entries(panels).forEach(([key,panel]) => { panel.hidden = key !== name; });
  document.querySelectorAll(".module-card").forEach(card => {
    const active = card.dataset.module === name;
    card.classList.toggle("active", active);
    card.setAttribute("aria-expanded", String(active));
  });
  const [eyebrow, title, subtitle] = labels[name];
  $("workspace-eyebrow").textContent = eyebrow;
  $("workspace-title").textContent = title;
  $("workspace-subtitle").textContent = subtitle;
  $("workspace").scrollIntoView({ behavior: "smooth", block: "start" });
  if (name === "hashing" && !benchmarksLoaded) loadBenchmarks();
}
document.querySelectorAll(".module-card").forEach(card =>
  card.addEventListener("click", () => openModule(card.dataset.module))
);
$("closeWorkspace").addEventListener("click", () => {
  $("workspace").hidden = true;
  document.querySelectorAll(".module-card").forEach(card => {
    card.classList.remove("active");
    card.setAttribute("aria-expanded", "false");
  });
  $("modules").scrollIntoView({ behavior: "smooth", block: "start" });
});
$("showPassword").addEventListener("click", () => {
  const visible = $("password").type === "password";
  $("password").type = visible ? "text" : "password";
  $("showPassword").textContent = visible ? "Hide" : "Show";
  $("showPassword").setAttribute("aria-label", visible ? "Hide password" : "Show password");
});
$("password").addEventListener("input", () => {
  lastAttack = null;
  $("strengthResults").hidden = true;
  updateVerificationEstimate();
  $("analyzerPrompt").hidden = false;
  $("attackResults").hidden = true;
  showMessage("passwordMessage", "");
  showMessage("attackMessage", "");
});

function showList(id, items) {
  const element = $(id);
  element.replaceChildren();
  for (const text of (items.length ? items : ["None detected"])) {
    const li = document.createElement("li");
    li.textContent = text;
    element.appendChild(li);
  }
}

$("passwordForm").addEventListener("submit", event => {
  event.preventDefault();
  const value = password();
  if (!value) {
    showMessage("passwordMessage", "Enter a test password to analyze.");
    $("password").focus();
    return;
  }
  try {
    const result = analyzePassword(value);
    $("basicScore").textContent = `${result.basic.score}/4 · ${result.basic.label}`;
    $("smartScore").textContent = `${result.smart.score}/4 · ${result.smart.label}`;
    for (const [id, score] of [["basicBar", result.basic.score],["smartBar", result.smart.score]]) {
      const bar = $(id);
      bar.style.width = `${score / 4 * 100}%`;
      bar.parentElement.setAttribute("aria-valuenow", String(score));
    }
    showList("warnings", result.warnings);
    showList("suggestions", result.suggestions);
    $("analysisTakeaway").textContent =
      result.smart.score < result.basic.score
        ? "The smart checker rates this password lower because it spots patterns the basic checker misses."
        : "Both checkers gave the same score. This is a limited educational model, not a guarantee of security.";
    showMessage("resultSource", "Calculated locally using the password analyzer.");
    $("strengthResults").hidden = false;
    $("analyzerPrompt").hidden = true;
    showMessage("passwordMessage", "");
    openModule("analyzer");
  } catch (error) {
    console.error(error);
    showMessage("passwordMessage", "Password analysis failed. Check the browser console.");
  }
});

$("attackButton").addEventListener("click", () => {
  const value = password();
  const limit = Number($("maxGuesses").value);
  if (!value) {
    showMessage("attackMessage", "Enter a test password in the field at the top first.");
    return;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) {
    showMessage("attackMessage", "Guess limit must be a whole number from 1 to 10,000.");
    return;
  }
  try {
    const result = simulateAttack(value, $("attackType").value, limit);
    $("attackBadge").textContent = result.found ? "Password found" : "Password not found";
    $("attackBadge").classList.toggle("not-found", !result.found);
    $("attackStrategy").textContent = { dictionary:"Dictionary", pattern:"Pattern-based", bruteforce:"Brute force" }[result.strategy];
    $("attackAttempts").textContent = result.attempts.toLocaleString();
    $("attackCapped").textContent = result.capped ? "Yes" : "No";
    $("attackExplanation").textContent = result.explanation;
    $("attackSource").textContent = "Real local simulation";
    $("attackResults").hidden = false;
    lastAttack = result;
    updateVerificationEstimate();
    showMessage("attackMessage", "");
  } catch (error) {
    console.error(error);
    showMessage("attackMessage", "Unable to run the simulation.");
  }
});

$("attackType").addEventListener("change", clearOutdatedAttack);
$("maxGuesses").addEventListener("input", clearOutdatedAttack);

function clearOutdatedAttack() {
  lastAttack = null;
  $("attackResults").hidden = true;
  updateVerificationEstimate();
}

$("goToSimulator").addEventListener("click", () => openModule("simulator"));
$("viewHashingEstimate").addEventListener("click", () => openModule("hashing"));

function updateVerificationEstimate() {
  const output = $("estimateResults");
  output.hidden = true;
  $("estimateRows").replaceChildren();

  if (!lastAttack) {
    showMessage("estimateStatus", "Run an attack simulation first. We'll use the number of guesses it actually attempted.");
    $("goToSimulator").hidden = false;
    return;
  }
  $("goToSimulator").hidden = true;
  if (!benchmarkResults) {
    showMessage("estimateStatus", "Attack data is ready. Run the hashing benchmark to calculate the estimated verification work.");
    return;
  }

  const estimates = estimateVerificationWork(lastAttack.attempts, benchmarkResults);
  $("estimateStrategy").textContent = { dictionary: "Dictionary", pattern: "Pattern-based", bruteforce: "Brute force" }[lastAttack.strategy];
  $("estimateAttempts").textContent = lastAttack.attempts.toLocaleString();
  $("estimateAttackOutcome").textContent = lastAttack.found
    ? "Found"
    : (lastAttack.capped ? "Limit reached — not found" : "Not found — candidates exhausted");

  // Use a linear scale. The short bars may be nearly invisible; the numeric
  // times are always presented alongside them for an accurate comparison.
  const maximum = Math.max(...estimates.map(item => item.estimated_ms), 0);
  for (const item of estimates) {
    const row = document.createElement("div");
    row.className = "estimate-row";

    const header = document.createElement("div");
    header.className = "estimate-row-header";
    const name = document.createElement("strong");
    name.textContent = item.algorithm;
    const time = document.createElement("span");
    time.textContent = formatEstimatedDuration(item.estimated_ms);
    header.append(name, time);

    const track = document.createElement("div");
    track.className = "estimate-bar-track";
    const bar = document.createElement("span");
    bar.className = item.algorithm === "Argon2id" ? "estimate-bar argon-bar" : "estimate-bar";
    bar.style.width = maximum > 0 ? `${item.estimated_ms / maximum * 100}%` : "0%";
    track.appendChild(bar);
    row.append(header, track);
    $("estimateRows").appendChild(row);
  }
  showMessage("estimateStatus", "Using the latest local attack simulation and the measured verification times below.");
  output.hidden = false;
}

const descriptions = {
  "SHA-256": "Extremely fast, no salt",
  "Salted SHA-256": "Unique salt, but still fast",
  "Argon2id": "Memory-hard, deliberately slower"
};
function displayBenchmarks(data) {
  if (!Array.isArray(data.results) || data.results.length !== 3) throw new Error("Unexpected benchmark response");
  const table = $("hashResults");
  const notes = $("benchmarkNotes");
  table.replaceChildren();
  notes.replaceChildren();
  for (const item of data.results) {
    if (typeof item.algorithm !== "string" || typeof item.average_ms !== "number" || !Number.isFinite(item.average_ms)) throw new Error("Invalid benchmark measurement");
    const row = document.createElement("tr");
    const cells = [item.algorithm, `${item.average_ms.toFixed(6)} ms`, descriptions[item.algorithm] || (item.salt_used ? "Salted" : "Unsalted")];
    for (const value of cells) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    }
    table.appendChild(row);
    const note = document.createElement("li");
    note.textContent = `${item.algorithm}: ${item.notes}`;
    notes.appendChild(note);
  }
  benchmarkResults = data.results;
  updateVerificationEstimate();
}
async function loadBenchmarks() {
  const button = $("refreshButton");
  button.disabled = true;
  showMessage("benchmarkSource", "Measuring verification times on this computer…");
  try {
    const response = await fetch("/api/benchmarks?refresh=1", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    displayBenchmarks(data);
    benchmarksLoaded = true;
    showMessage("benchmarkSource", "Live measurements from the hashing backend.");
  } catch (error) {
    console.error("Benchmark unavailable:", error);
    showMessage("benchmarkSource", "Could not reach the hashing backend. Start Flask and try again.");
    benchmarksLoaded = false;
    benchmarkResults = null;
    updateVerificationEstimate();
    $("hashResults").replaceChildren();
    $("benchmarkNotes").replaceChildren();
  } finally { button.disabled = false; }
}
$("refreshButton").addEventListener("click", loadBenchmarks);
updateVerificationEstimate();
