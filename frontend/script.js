
let analyzePassword = null;
let simulateAttack = null;

// Load teammates' modules when available
async function loadModules() {
    try {
        const analyzer = await import("../modules/analyzer.js");

        if (typeof analyzer.analyzePassword === "function") {
            analyzePassword = analyzer.analyzePassword;
            console.log("Analyzer connected.");
        }
    } catch (error) {
        console.log("Analyzer unavailable. Using sample data.");
    }

    try {
        const simulator = await import("../modules/simulator.js");

        if (typeof simulator.simulateAttack === "function") {
            simulateAttack = simulator.simulateAttack;
            console.log("Simulator connected.");
        }
    } catch (error) {
        console.log("Simulator unavailable. Using sample data.");
    }
}

// Show or hide password
document.getElementById("showPassword").addEventListener("click", function () {
    const input = document.getElementById("password");

    if (input.type === "password") {
        input.type = "text";
        this.textContent = "Hide";
    } else {
        input.type = "password";
        this.textContent = "Show";
    }
});

// Reset old results when password changes
document.getElementById("password").addEventListener("input", function () {
    document.getElementById("strengthResults").hidden = true;
    document.getElementById("attackResults").hidden = true;
});

// Display warnings and suggestions
function showList(elementId, items) {
    const list = document.getElementById(elementId);
    list.replaceChildren();

    if (!Array.isArray(items) || items.length === 0) {
        const li = document.createElement("li");
        li.textContent = "None";
        list.appendChild(li);
        return;
    }

    items.forEach(function (message) {
        const li = document.createElement("li");
        li.textContent = message;
        list.appendChild(li);
    });
}

// Example analyzer response from CONTRACTS.md
const mockAnalysis = {
    basic: { score: 3, label: "Good" },
    smart: { score: 1, label: "Weak" },
    warnings: ["Common password pattern"],
    suggestions: ["Avoid predictable endings"]
};

// Check Password
document.getElementById("checkButton").addEventListener("click", async function () {
    const password = document.getElementById("password").value;

    if (password === "") {
        alert("Please enter a test password.");
        return;
    }

    try {
        const isSample = !analyzePassword;

        const result = analyzePassword
            ? await analyzePassword(password)
            : mockAnalysis;

        document.getElementById("strengthResults").hidden = false;

        document.getElementById("resultSource").textContent =
            isSample
                ? "Demo mode: Scores are sample data and will not change until the analyzer is connected."
                : "Results calculated by the password analyzer.";

        document.getElementById("basicScore").textContent =
            `Basic Score: ${result.basic.score}/4 (${result.basic.label})`;

        document.getElementById("smartScore").textContent =
            `Smart Score: ${result.smart.score}/4 (${result.smart.label})`;

        document.getElementById("basicBar").style.width =
            (result.basic.score / 4 * 100) + "%";

        document.getElementById("smartBar").style.width =
            (result.smart.score / 4 * 100) + "%";

        showList("warnings", result.warnings);
        showList("suggestions", result.suggestions);

    } catch (error) {
        console.error(error);
        alert("Unable to analyze the password.");
    }
});

// Attack Simulator
document.getElementById("attackButton").addEventListener("click", async function () {
    const password = document.getElementById("password").value;
    const strategy = document.getElementById("attackType").value;
    const maxGuesses = Number(document.getElementById("maxGuesses").value);

    if (password === "") {
        alert("Please enter a test password.");
        return;
    }

    if (!Number.isInteger(maxGuesses) ||
        maxGuesses < 1 ||
        maxGuesses > 10000) {
        alert("Maximum guesses must be between 1 and 10000.");
        return;
    }

    try {
        const isSample = !simulateAttack;

        const result = simulateAttack
            ? await simulateAttack(password, strategy, maxGuesses)
            : {
                strategy: strategy,
                found: false,
                attempts: Math.min(150, maxGuesses),
                capped: maxGuesses <= 150,
                explanation: "Sample only. No actual password guesses were made."
            };

        document.getElementById("attackResults").hidden = false;

        document.getElementById("attackSource").textContent =
            isSample
                ? "Demo mode: Showing sample simulation results."
                : "Results from the attack simulator.";

        document.getElementById("attackStrategy").textContent =
            "Strategy: " + result.strategy;

        document.getElementById("attackFound").textContent =
            "Password Found: " + (result.found ? "Yes" : "No");

        document.getElementById("attackAttempts").textContent =
            "Attempts: " + result.attempts;

        document.getElementById("attackCapped").textContent =
            "Limit Reached: " + (result.capped ? "Yes" : "No");

        document.getElementById("attackExplanation").textContent =
            "Explanation: " + result.explanation;

    } catch (error) {
        console.error(error);
        alert("Unable to run the simulation.");
    }
});

// Sample benchmark data - NOT actual measurements
const mockBenchmarks = {
    results: [
        {
            algorithm: "SHA-256",
            average_ms: 0.1,
            salt_used: false,
            notes: "Illustrative sample only"
        },
        {
            algorithm: "Salted SHA-256",
            average_ms: 0.2,
            salt_used: true,
            notes: "Illustrative sample only"
        },
        {
            algorithm: "Argon2id",
            average_ms: 100,
            salt_used: true,
            notes: "Illustrative sample only"
        }
    ]
};

// Display benchmark table
function displayBenchmarks(data) {
    const table = document.getElementById("hashResults");
    table.replaceChildren();

    data.results.forEach(function (item) {
        const row = document.createElement("tr");

        const values = [
            item.algorithm,
            item.average_ms,
            item.salt_used ? "Yes" : "No",
            item.notes
        ];

        values.forEach(function (value) {
            const cell = document.createElement("td");
            cell.textContent = value ?? "";
            row.appendChild(cell);
        });

        table.appendChild(row);
    });
}

// Refresh Benchmarks
async function loadBenchmarks() {
    const button = document.getElementById("refreshButton");
    const status = document.getElementById("benchmarkSource");

    button.disabled = true;
    button.textContent = "Refreshing...";
    status.textContent = "Checking for backend benchmark results...";

    try {
        const response = await fetch("/api/benchmarks", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Backend unavailable");
        }

        const data = await response.json();

        if (!Array.isArray(data.results)) {
            throw new Error("Invalid benchmark response");
        }

        displayBenchmarks(data);
        status.textContent =
            "Benchmarks refreshed successfully from the backend.";

    } catch (error) {
        displayBenchmarks(mockBenchmarks);

        status.textContent =
            "Backend unavailable. Showing sample benchmark data. These are not measured times.";

        console.log("Benchmark API unavailable:", error.message);

    } finally {
        button.disabled = false;
        button.textContent = "Refresh Benchmarks";
    }
}

// Start application
document.getElementById("refreshButton")
    .addEventListener("click", loadBenchmarks);

loadModules();
displayBenchmarks(mockBenchmarks);

document.getElementById("benchmarkSource").textContent =
    "Showing sample benchmark data. Click Refresh Benchmarks to check the backend.";
