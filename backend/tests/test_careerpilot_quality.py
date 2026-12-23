from fastapi.testclient import TestClient

from app.main import app
from app.services.skill_matcher import find_skills, analyze_skills

client = TestClient(app)


def test_python_skill_detection():
    skills = find_skills("I have experience with Python, FastAPI and SQL.")
    assert "python" in skills
    assert "fastapi" in skills
    assert "sql" in skills


def test_skill_detection_ignores_unrelated_words():
    skills = find_skills("I enjoy programming and problem solving.")
    assert skills == []


def test_matching_skills():
    result = analyze_skills(
        "Python SQL",
        "Python SQL FastAPI"
    )

    assert set(result["matched_skills"]) == {"python", "sql"}
    assert result["missing_skills"] == ["fastapi"]


def test_match_score_calculation():
    result = analyze_skills(
        "Python SQL",
        "Python SQL FastAPI"
    )

    assert result["score"] == 67


def test_no_required_skills_returns_zero():
    result = analyze_skills("Python SQL", "Communication and teamwork")

    assert result["score"] == 0
    assert result["required_skills"] == []


def test_health_endpoint():
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_home_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["status"] == "Running"


def test_invalid_resume_file_is_rejected():
    response = client.post(
        "/api/analyze",
        files={"resume": ("resume.txt", b"Sample resume", "text/plain")},
        data={"job_description": "Python Developer"}
    )

    assert response.status_code == 400
    assert "PDF and DOCX" in response.json()["detail"]


def test_empty_job_description_is_rejected():
    response = client.post(
        "/api/analyze",
        files={"resume": ("resume.pdf", b"sample", "application/pdf")},
        data={"job_description": ""}
    )

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "job_description"]
