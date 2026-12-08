# Minimal redesign and connected Hashing Lab

This note records the UI and integration work included in PR #9. It is separate from the original component contracts.

## Why the layout changed

- The homepage now focuses on the name **Crack the Vault** and one test-password field.
- The top-left logo/name, top-right Modules/About links, decorative period after the title, and repeated notice beneath the input were removed.
- The hero was moved up; the main three module cards remain below it.
- The bottom footer still warns users to use test passwords.
- Selecting a card opens one module panel instead of showing all the results in one long column.

## How a user moves through the app

1. Enter one **test password** and click **Analyze**. The password analyzer runs in the browser and shows a basic 0–4 score, smart 0–4 score, warnings, and suggestions.
2. Open **Attack Simulator**. It uses the *same entered password*, with dictionary, pattern, or bounded brute-force guesses. Choose a limit of 1–10,000 guesses and run the simulation.
3. Click **Compare verification work in Hashing Lab** in the attack result, or open the Hashing Lab card. The lab combines the actual attempt count from the last simulation with backend measurements.
4. **Run benchmark** retrieves real verification measurements (or runs them automatically on first opening the lab).

Changing the password, attack method, or guess limit clears the previous attack result and its connected estimate. A new simulation must run before a new estimate is shown.

## What the hashing estimate means

The backend independently benchmarks the time to verify guesses against hashes of **five predefined synthetic passwords**. It does **not** receive the password typed on the homepage.

For each storage method:
  
  estimated sequential verification work (ms) = guesses attempted in simulator × average backend verification time per guess (ms)

The Hashing Lab reports the estimate for SHA-256, Salted SHA-256 and Argon2id, along with the *measured* per-guess benchmarks. It works even when the attack stopped at the limit without finding the password: the estimate is for the guesses actually attempted.

**Do not call this crack time.** The simulator compares candidate strings locally, not against stored hashes, and this multiplication is an illustrative sequential workload estimate on the benchmark computer. It does not model attacker GPUs, parallel attack systems, password-discovery probabilities, or real-world crack duration.

Salting prevents the reuse of precomputed hashes across salts but does not make a weak password unpredictable; Argon2id makes each password verification more resource-intensive. The UI keeps the detailed benchmark notes in a collapsible section.

## Files touched

- `frontend/index.html` — new layout, panels, and cross-module estimate display
- `frontend/style.css` — minimalist styling, tighter hero spacing and estimate bars
- `frontend/script.js` — card navigation and state handling, live module integration
- `frontend/verificationEstimate.js` — validates benchmark data, multiplies attempts by per-guess cost and formats durations
- `tests/verificationEstimate.test.js` — estimate and validation tests
- `package.json` — JavaScript test scripts
- `backend/app.py` — serves frontend and modules from Flask
- `modules/simulator.js` and `tests/simulator.test.js` — ES module compatibility

## How to test before merging

From the repository root:

```bash
npm run test:all
python -m pytest tests/backend -v
python -m backend.app
```

Open http://127.0.0.1:5000/ and try:
- `Password123!` to compare basic and smart scores.
- `password` with dictionary attack; confirm the simulator reports 2 guesses and the Hashing Lab displays estimates based on 2 guesses.
- `Xk9!vq72` with brute force and a guess limit of 1000; confirm the attack is capped and the Hashing Lab estimates work for 1000 unsuccessful guesses.
- Change the input password; confirm the prior attack result and estimates disappear.
- Change the attack method or guess limit; confirm the previous estimate is cleared.
- Refresh the Hashing Lab benchmark and confirm values update without sending user-entered passwords to Flask.

Keep PR #9 unmerged until the full application and all tests pass on the local preview.
