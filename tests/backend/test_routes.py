"""Tests for the routes that serve the website and its JavaScript modules."""

from backend.app import app


def client():
    return app.test_client()


def test_root_redirects_to_frontend():
    response = client().get("/")
    assert response.status_code == 302
    assert response.headers["Location"].endswith("/frontend/")


def test_frontend_page_is_served():
    response = client().get("/frontend/")
    assert response.status_code == 200
    assert response.mimetype == "text/html"
    assert b"Crack the Vault" in response.data


def test_frontend_assets_are_served():
    for path in ("/frontend/script.js", "/frontend/style.css", "/frontend/verificationEstimate.js"):
        assert client().get(path).status_code == 200, path


def test_modules_are_served_as_javascript():
    for path in ("/modules/analyzer.js", "/modules/simulator.js"):
        response = client().get(path)
        assert response.status_code == 200, path
        assert "javascript" in response.mimetype, path


def test_missing_files_return_404():
    assert client().get("/frontend/missing.js").status_code == 404
    assert client().get("/modules/missing.js").status_code == 404


def test_files_outside_served_folders_are_not_exposed():
    assert client().get("/modules/../backend/app.py").status_code == 404
    assert client().get("/frontend/..%2Fbackend%2Fapp.py").status_code == 404
