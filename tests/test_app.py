import pytest
from fastapi.testclient import TestClient

import src.app as app_module


@pytest.fixture
def activity_data(monkeypatch):
    activities = {
        "Chess Club": {
            "description": "Play chess",
            "schedule": "Fridays",
            "category": "Indoor",
            "max_participants": 12,
            "participants": ["student@example.com"],
        },
        "Hiking": {
            "description": "Walk outdoors",
            "schedule": "Saturdays",
            "category": "Outdoor",
            "max_participants": 10,
            "participants": [],
        },
    }
    monkeypatch.setattr(app_module, "activities", activities)
    return activities


@pytest.fixture
def client():
    with TestClient(app_module.app) as test_client:
        yield test_client


def test_get_activities_returns_current_participants(client, activity_data):
    # Arrange
    expected = activity_data

    # Act
    response = client.get("/activities")

    # Assert
    assert response.status_code == 200
    assert response.json() == expected


def test_signup_rejects_duplicate_email_for_activity(client, activity_data):
    # Arrange
    original_participants = activity_data["Chess Club"]["participants"].copy()

    # Act
    response = client.post(
        "/activities/Chess%20Club/signup?email=Student%40Example.com"
    )

    # Assert
    assert response.status_code == 409
    assert response.json() == {"detail": "This email is already signed up for this activity."}
    assert activity_data["Chess Club"]["participants"] == original_participants


def test_signup_accepts_new_email_for_activity(client, activity_data):
    # Arrange
    email = "new@example.com"

    # Act
    response = client.post(
        "/activities/Chess%20Club/signup", params={"email": email}
    )

    # Assert
    assert response.status_code == 200
    assert activity_data["Chess Club"]["participants"] == ["student@example.com", email]


def test_signup_rejects_unknown_activity(client, activity_data):
    # Arrange
    original_participants = activity_data["Chess Club"]["participants"].copy()

    # Act
    response = client.post("/activities/Missing/signup", params={"email": "new@example.com"})

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == "Activity not found"
    assert activity_data["Chess Club"]["participants"] == original_participants


def test_signup_requires_email(client, activity_data):
    # Arrange
    original_participants = activity_data["Chess Club"]["participants"].copy()

    # Act
    response = client.post("/activities/Chess%20Club/signup")

    # Assert
    assert response.status_code == 422
    assert activity_data["Chess Club"]["participants"] == original_participants


def test_activities_cover_all_requested_categories(client):
    # Arrange
    expected_categories = {"Indoor", "Outdoor", "Water", "Sky"}

    # Act
    response = client.get("/activities")

    # Assert
    assert response.status_code == 200
    categories = {
        activity["category"] for activity in response.json().values()
    }
    assert expected_categories <= categories


def test_unregister_removes_matching_email_only_from_selected_activity(client, activity_data):
    # Arrange
    activity_data["Chess Club"]["participants"] = [
        "Student@example.com", "student@example.com", "other@example.com"
    ]
    activity_data["Hiking"]["participants"] = ["student@example.com"]

    # Act
    response = client.delete(
        "/activities/Chess%20Club/signup", params={"email": " student@example.com "}
    )

    # Assert
    assert response.status_code == 200
    assert activity_data["Chess Club"]["participants"] == ["other@example.com"]
    assert activity_data["Hiking"]["participants"] == ["student@example.com"]


@pytest.mark.parametrize(
    "path,email,detail",
    [
        ("/activities/Missing/signup", "student@example.com", "Activity not found"),
        ("/activities/Chess%20Club/signup", "other@example.com", "Participant not found"),
    ],
)
def test_unregister_missing_activity_or_participant(client, activity_data, path, email, detail):
    # Arrange
    original_participants = activity_data["Chess Club"]["participants"].copy()

    # Act
    response = client.delete(path, params={"email": email})

    # Assert
    assert response.status_code == 404
    assert response.json()["detail"] == detail
    assert activity_data["Chess Club"]["participants"] == original_participants
