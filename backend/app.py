"""Flask API serving the hashing benchmark results.

Run from the repository root:

    python -m backend.app

Then open http://127.0.0.1:5001/. Port 5001 is used because macOS reserves
port 5000 for AirPlay Receiver.
"""

from pathlib import Path
from flask import Flask, jsonify, request, redirect, send_from_directory

from backend.benchmark import run_benchmarks

app = Flask(__name__)
PROJECT_ROOT = Path(__file__).resolve().parent.parent


@app.get("/")
def home():
    return redirect("/frontend/")


@app.get("/frontend/")
def frontend_page():
    return send_from_directory(PROJECT_ROOT / "frontend", "index.html")


@app.get("/frontend/<path:filename>")
def frontend_file(filename):
    return send_from_directory(PROJECT_ROOT / "frontend", filename)


@app.get("/modules/<path:filename>")
def module_file(filename):
    return send_from_directory(PROJECT_ROOT / "modules", filename)


# Argon2id makes a full run take a couple of seconds, so results are computed
# on the first request and reused. Pass ?refresh=1 to re-run the benchmark.
_cached_results = None


@app.get("/api/benchmarks")
def benchmarks():
    global _cached_results
    if _cached_results is None or request.args.get("refresh") == "1":
        _cached_results = run_benchmarks()
    return jsonify(_cached_results)


@app.after_request
def allow_cross_origin(response):
    # The frontend may be served from a different port during development.
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response


if __name__ == "__main__":
    app.run(port=5001, debug=True)
