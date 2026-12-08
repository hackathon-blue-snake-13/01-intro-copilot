document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const signupButton = signupForm.querySelector('button[type="submit"]');
  const signupDialog = document.getElementById("signup-dialog");
  const dialogSpinner = document.getElementById("dialog-spinner");
  const dialogStatusIcon = document.getElementById("dialog-status-icon");
  const signupDialogTitle = document.getElementById("signup-dialog-title");
  const signupDialogMessage = document.getElementById("signup-dialog-message");
  const signupDialogClose = document.getElementById("signup-dialog-close");
  const activityDialog = document.getElementById("activity-dialog");
  const activityDialogTitle = document.getElementById("activity-dialog-title");
  const activityDialogStatus = document.getElementById("activity-dialog-status");
  const activityDialogContent = document.getElementById("activity-dialog-content");
  const activityDialogParticipants = document.getElementById("activity-dialog-participants");
  const activityDialogEmpty = document.getElementById("activity-dialog-empty");
  const activityDialogClose = document.getElementById("activity-dialog-close");
  const unregisterDialog = document.getElementById("unregister-dialog");
  const unregisterDialogMessage = document.getElementById("unregister-dialog-message");
  const unregisterCancel = document.getElementById("unregister-cancel");
  const unregisterConfirm = document.getElementById("unregister-confirm");
  let signupInProgress = false;
  let removalInProgress = false;
  let pendingRemoval = null;
  let detailsRequest = 0;

  unregisterCancel.addEventListener("click", () => unregisterDialog.close());
  unregisterDialog.addEventListener("close", () => {
    if (!unregisterDialog.open) {
      pendingRemoval = null;
    }
  });
  unregisterConfirm.addEventListener("click", () => {
    if (!unregisterDialog.open || !pendingRemoval) return;
    const { name, email, button } = pendingRemoval;
    pendingRemoval = null;
    unregisterDialog.close();
    return unregisterParticipant(name, email, button);
  });

  activityDialogClose.addEventListener("click", () => activityDialog.close());
  activityDialog.addEventListener("close", () => {
    if (!activityDialog.open) {
      detailsRequest += 1;
    }
  });

  async function showActivityDetails(name, message = "") {
    const request = ++detailsRequest;
    activityDialogTitle.textContent = name;
    activityDialogStatus.textContent = "Loading activity details...";
    activityDialogContent.classList.add("hidden");
    if (!activityDialog.open) {
      activityDialog.showModal();
    }
    activityDialogClose.focus();

    try {
      const response = await fetch("/activities");
      if (!response.ok) {
        throw new Error(`Failed to load activity details: ${response.status}`);
      }
      const activities = await response.json();
      if (request !== detailsRequest || !activityDialog.open) return;

      const details = activities[name];
      if (!details) {
        throw new Error(`Activity not found: ${name}`);
      }
      document.getElementById("activity-dialog-description").textContent = details.description;
      document.getElementById("activity-dialog-category").textContent = details.category;
      document.getElementById("activity-dialog-schedule").textContent = details.schedule;
      document.getElementById("activity-dialog-availability").textContent =
        `${details.max_participants - details.participants.length} spots left`;

      activityDialogParticipants.replaceChildren();
      details.participants.forEach((email) => {
        const participant = document.createElement("li");
        const participantEmail = document.createElement("span");
        participantEmail.textContent = email;
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-participant";
        removeButton.textContent = "\u{1F5D1}";
        removeButton.setAttribute("aria-label", `Unregister ${email} from ${name}`);
        removeButton.title = `Unregister ${email}`;
        removeButton.addEventListener("click", () => {
          if (removalInProgress) return;
          pendingRemoval = { name, email, button: removeButton };
          unregisterDialogMessage.textContent = `Unregister ${email} from ${name}?`;
          unregisterDialog.showModal();
          unregisterCancel.focus();
        });
        participant.append(participantEmail, removeButton);
        activityDialogParticipants.appendChild(participant);
      });
      activityDialogEmpty.classList.toggle("hidden", details.participants.length > 0);
      activityDialogStatus.textContent = message;
      activityDialogContent.classList.remove("hidden");
    } catch (error) {
      if (request !== detailsRequest || !activityDialog.open) return;
      activityDialogStatus.textContent = "Failed to load activity details. Please try again.";
      console.error("Error fetching activity details:", error);
    }
  }

  async function unregisterParticipant(name, email, button) {
    const request = detailsRequest;
    removalInProgress = true;
    button.disabled = true;
    activityDialogStatus.textContent = "Unregistering participant...";
    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(name)}/signup?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.detail || "Failed to unregister participant.");
      }

      await fetchActivities();
      if (activityDialog.open && activityDialogTitle.textContent === name) {
        await showActivityDetails(name, result.message);
      }
    } catch (error) {
      if (request === detailsRequest && activityDialog.open) {
        activityDialogStatus.textContent = error.message || "Failed to unregister participant.";
      }
      console.error("Error unregistering participant:", error);
    } finally {
      removalInProgress = false;
      button.disabled = false;
    }
  }

  function showSignupDialog(state, title, message) {
    signupDialogTitle.textContent = title;
    signupDialogMessage.textContent = message;
    dialogSpinner.classList.toggle("hidden", state !== "loading");
    dialogStatusIcon.className = `dialog-status-icon ${state}`;
    dialogStatusIcon.textContent = state === "success" ? "✓" : "!";
    dialogStatusIcon.classList.toggle("hidden", state === "loading");
    signupDialogClose.classList.toggle("hidden", state === "loading");
    signupDialog.setAttribute("role", state === "loading" ? "dialog" : "alertdialog");

    if (!signupDialog.open) {
      signupDialog.showModal();
    }
    if (state !== "loading") {
      signupDialogClose.focus();
    }
  }

  signupDialogClose.addEventListener("click", () => signupDialog.close());
  signupDialog.addEventListener("cancel", (event) => {
    if (signupInProgress) {
      event.preventDefault();
    }
  });

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      if (!response.ok) {
        throw new Error(`Failed to load activities: ${response.status}`);
      }
      const activities = await response.json();

      // Clear loading message
      const selectedActivity = activitySelect.value;
      activitiesList.innerHTML = "";
      while (activitySelect.options.length > 1) {
        activitySelect.remove(1);
      }

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        const heading = document.createElement("h4");
        heading.textContent = name;
        const availability = document.createElement("p");
        availability.textContent = `Availability: ${spotsLeft} spots left`;
        const detailsButton = document.createElement("button");
        detailsButton.type = "button";
        detailsButton.textContent = "View details";
        detailsButton.setAttribute("aria-label", `View details for ${name}`);
        detailsButton.addEventListener("click", () => showActivityDetails(name));
        activityCard.append(heading, availability, detailsButton);

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
      activitySelect.value = selectedActivity;
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    signupInProgress = true;
    signupButton.disabled = true;
    signupButton.textContent = "Signing up...";
    showSignupDialog(
      "loading",
      "Signing you up...",
      "Please wait while we process your request."
    );

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        signupForm.reset();
        await fetchActivities();
        showSignupDialog("success", "You're all set!", result.message);
      } else {
        const isDuplicate = response.status === 409;
        showSignupDialog(
          "error",
          isDuplicate ? "Already signed up" : "Signup unsuccessful",
          result.detail || "We couldn't complete your signup. Please try again."
        );
      }
    } catch (error) {
      showSignupDialog(
        "error",
        "Signup unsuccessful",
        "We couldn't reach the server. Please try again."
      );
      console.error("Error signing up:", error);
    } finally {
      signupInProgress = false;
      signupButton.disabled = false;
      signupButton.textContent = "Sign Up";
    }
  });

  // Initialize app
  fetchActivities();
});
