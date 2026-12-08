"""
High School Management System API

A super simple FastAPI application that allows students to view and sign up
for extracurricular activities at Mergington High School.
"""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse
import os
from pathlib import Path

app = FastAPI(title="Mergington High School API",
              description="API for viewing and signing up for extracurricular activities")

# Mount the static files directory
current_dir = Path(__file__).parent
app.mount("/static", StaticFiles(directory=os.path.join(Path(__file__).parent,
          "static")), name="static")

# In-memory activity database
activities = {
    "Chess Club": {
        "description": "Learn strategies and compete in chess tournaments",
        "schedule": "Fridays, 3:30 PM - 5:00 PM",
        "category": "Indoor",
        "max_participants": 12,
        "participants": ["michael@mergington.edu", "daniel@mergington.edu"]
    },
    "Programming Class": {
        "description": "Learn programming fundamentals and build software projects",
        "schedule": "Tuesdays and Thursdays, 3:30 PM - 4:30 PM",
        "category": "Indoor",
        "max_participants": 20,
        "participants": ["emma@mergington.edu", "sophia@mergington.edu"]
    },
    "Gym Class": {
        "description": "Physical education and sports activities",
        "schedule": "Mondays, Wednesdays, Fridays, 2:00 PM - 3:00 PM",
        "category": "Indoor",
        "max_participants": 30,
        "participants": ["john@mergington.edu", "olivia@mergington.edu"]
    },
    "Robotics Lab": {
        "description": "Design, build, and program robots with a team",
        "schedule": "Mondays, 3:30 PM - 5:00 PM",
        "category": "Indoor",
        "max_participants": 16,
        "participants": []
    },
    "Hiking Club": {
        "description": "Explore local trails and learn outdoor navigation",
        "schedule": "Saturdays, 9:00 AM - 12:00 PM",
        "category": "Outdoor",
        "max_participants": 18,
        "participants": []
    },
    "Kayaking Club": {
        "description": "Learn paddling skills and water safety on the lake",
        "schedule": "Wednesdays, 3:30 PM - 5:00 PM",
        "category": "Water",
        "max_participants": 12,
        "participants": []
    },
    "Kite Flying Club": {
        "description": "Build and fly kites while learning about wind and flight",
        "schedule": "Fridays, 3:30 PM - 5:00 PM",
        "category": "Sky",
        "max_participants": 15,
        "participants": []
    "Basketball Team": {
        "description": "Competitive basketball training and tournaments",
        "schedule": "Mondays and Wednesdays, 4:00 PM - 5:30 PM",
        "max_participants": 15,
        "participants": ["alex@mergington.edu", "jordan@mergington.edu"]
    },
    "Soccer Club": {
        "description": "Develop soccer skills and compete in friendly matches",
        "schedule": "Tuesdays and Thursdays, 4:30 PM - 6:00 PM",
        "max_participants": 18,
        "participants": ["casey@mergington.edu"]
    },
    "Drama Club": {
        "description": "Act in plays and musicals, develop theatrical skills",
        "schedule": "Wednesdays and Saturdays, 3:00 PM - 5:00 PM",
        "max_participants": 25,
        "participants": ["madison@mergington.edu", "noah@mergington.edu", "ava@mergington.edu"]
    },
    "Art Painting": {
        "description": "Learn painting techniques and create artwork",
        "schedule": "Mondays and Fridays, 3:30 PM - 5:00 PM",
        "max_participants": 16,
        "participants": ["isabella@mergington.edu"]
    },
    "Science Club": {
        "description": "Explore science experiments, robotics, and research projects",
        "schedule": "Thursdays, 3:30 PM - 5:00 PM",
        "max_participants": 20,
        "participants": ["ethan@mergington.edu", "mia@mergington.edu"]
    },
    "Math Club": {
        "description": "Solve challenging math problems and compete in competitions",
        "schedule": "Tuesdays, 3:30 PM - 4:30 PM",
        "max_participants": 14,
        "participants": ["liam@mergington.edu"]
    }
}

@app.get("/")
def root():
    return RedirectResponse(url="/static/index.html")

@app.get("/activities")
def get_activities():
    return activities

@app.post("/activities/{activity_name}/signup")
def signup_for_activity(activity_name: str, email: str):
    """Sign up a student for an activity"""
    # Validate activity exists
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Get the specific activity
    activity = activities[activity_name]

    email = email.strip()
    if any(
        participant.strip().casefold() == email.casefold()
        for participant in activity["participants"]
    ):
        raise HTTPException(
            status_code=409,
            detail="This email is already signed up for this activity."
        )

    # Check if already registered
    if email in activity["participants"]:
        raise HTTPException(status_code=400, detail="Already registered for this activity")

    # Check capacity
    if len(activity["participants"]) >= activity["max_participants"]:
        raise HTTPException(status_code=400, detail="Activity is full")

    # Add student
    activity["participants"].append(email)
    return {"message": f"Signed up {email} for {activity_name}"}


@app.delete("/activities/{activity_name}/signup")
def unregister_from_activity(activity_name: str, email: str):
    """Unregister a student from an activity."""
    if activity_name not in activities:
        raise HTTPException(status_code=404, detail="Activity not found")

    participants = activities[activity_name]["participants"]
    email = email.strip()
    remaining = [
        participant for participant in participants
        if participant.strip().casefold() != email.casefold()
    ]
    if len(remaining) == len(participants):
        raise HTTPException(status_code=404, detail="Participant not found")

    participants[:] = remaining
    return {"message": f"Unregistered {email} from {activity_name}"}
