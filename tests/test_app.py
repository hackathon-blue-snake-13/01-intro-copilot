from fastapi.testclient import TestClient

import src.app as app_module


def test_signup_rejects_duplicate_email_for_activity(monkeypatch):
    activities = {
        "Chess Club": {
            "description": "Play chess",
            "schedule": "Fridays",
            "max_participants": 12,
            "participants": ["student@example.com"],
        }
    }
    monkeypatch.setattr(app_module, "activities", activities)
    client = TestClient(app_module.app)

    response = client.post(
        "/activities/Chess%20Club/signup?email=Student%40Example.com"
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "This email is already signed up for this activity."}
    assert activities["Chess Club"]["participants"] == ["student@example.com"]


def test_signup_accepts_new_email_for_activity(monkeypatch):
    activities = {
        "Chess Club": {
            "description": "Play chess",
            "schedule": "Fridays",
            "max_participants": 12,
            "participants": [],
        }
    }
    monkeypatch.setattr(app_module, "activities", activities)
    client = TestClient(app_module.app)

    response = client.post(
        "/activities/Chess%20Club/signup?email=student%40example.com"
    )

    assert response.status_code == 200
    assert activities["Chess Club"]["participants"] == ["student@example.com"]


def test_activities_cover_all_requested_categories():
    client = TestClient(app_module.app)

    response = client.get("/activities")

    assert response.status_code == 200
    categories = {
        activity["category"] for activity in response.json().values()
    }
    assert {"Indoor", "Outdoor", "Water", "Sky"} <= categories


def test_unregister_removes_matching_email_only_from_selected_activity(monkeypatch):
    activities = {
        "Chess Club": {
            "participants": ["Student@example.com", "student@example.com", "other@example.com"]
        },
        "Hiking": {"participants": ["student@example.com"]},
    }
    monkeypatch.setattr(app_module, "activities", activities)
    client = TestClient(app_module.app)

    response = client.delete(
        "/activities/Chess%20Club/signup", params={"email": " student@example.com "}
    )

    assert response.status_code == 200
    assert activities["Chess Club"]["participants"] == ["other@example.com"]
    assert activities["Hiking"]["participants"] == ["student@example.com"]


def test_unregister_missing_activity_or_participant(monkeypatch):
    activities = {"Chess Club": {"participants": ["student@example.com"]}}
    monkeypatch.setattr(app_module, "activities", activities)
    client = TestClient(app_module.app)

    missing_activity = client.delete("/activities/Missing/signup?email=student%40example.com")
    missing_participant = client.delete("/activities/Chess%20Club/signup?email=other%40example.com")

    assert missing_activity.status_code == 404
    assert missing_participant.status_code == 404
    assert activities["Chess Club"]["participants"] == ["student@example.com"]
