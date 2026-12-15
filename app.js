const PRIMARY_EMAIL = "hafeezquantum@gmail.com";
// TODO: Replace with the second approver's email address
const SECONDARY_EMAIL = "second-approver@example.com";

const form = document.getElementById("hallRequestForm");
const accessDateInput = document.getElementById("accessDate");
const startTimeInput = document.getElementById("startTime");
const endTimeInput = document.getElementById("endTime");
const durationBadge = document.getElementById("durationBadge");
const previewBtn = document.getElementById("previewBtn");
const submitBtn = document.getElementById("submitBtn");
const summaryBox = document.getElementById("summaryBox");
const summaryContent = document.getElementById("summaryContent");
const statusBanner = document.getElementById("statusBanner");

// Prevent selecting past dates
const today = new Date().toISOString().split("T")[0];
accessDateInput.setAttribute("min", today);

function calculateDuration() {
  const start = startTimeInput.value;
  const end = endTimeInput.value;
  if (!start || !end) {
    durationBadge.classList.add("hidden");
    return null;
  }

  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const diffMinutes = (eh * 60 + em) - (sh * 60 + sm);

  if (diffMinutes <= 0) {
    durationBadge.textContent = "End time must be after start time.";
    durationBadge.classList.remove("hidden");
    return -1;
  }

  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  const label = hours > 0
    ? `${hours} hr${hours > 1 ? "s" : ""}${mins > 0 ? ` ${mins} min` : ""}`
    : `${mins} min`;

  durationBadge.textContent = `Requested Duration: ${label}`;
  durationBadge.classList.remove("hidden");
  return diffMinutes;
}

startTimeInput.addEventListener("change", calculateDuration);
endTimeInput.addEventListener("change", calculateDuration);

function setFieldError(input, message) {
  const field = input.closest(".field");
  const errorEl = field ? field.querySelector(".error-msg") : null;
  if (message) {
    input.classList.add("invalid");
    if (errorEl) errorEl.textContent = message;
  } else {
    input.classList.remove("invalid");
    if (errorEl) errorEl.textContent = "";
  }
}

function validateForm() {
  let valid = true;
  const requiredIds = ["fullName", "email", "phone", "accessDate", "startTime", "endTime", "attendees", "purpose"];

  requiredIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      setFieldError(el, "This field is required.");
      valid = false;
    } else {
      setFieldError(el, "");
    }
  });

  const emailEl = document.getElementById("email");
  if (emailEl.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
    setFieldError(emailEl, "Please enter a valid email address.");
    valid = false;
  }

  const duration = calculateDuration();
  if (duration === -1) {
    setFieldError(endTimeInput, "End time must be after start time.");
    valid = false;
  }

  return valid;
}

function collectFormData() {
  const equipment = Array.from(
    document.querySelectorAll('input[name="equipment"]:checked')
  ).map((cb) => cb.value);

  return {
    fullName: document.getElementById("fullName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    organization: document.getElementById("organization").value.trim() || "N/A",
    accessDate: accessDateInput.value,
    startTime: startTimeInput.value,
    endTime: endTimeInput.value,
    attendees: document.getElementById("attendees").value,
    purpose: document.getElementById("purpose").value,
    equipment: equipment.length ? equipment.join(", ") : "None",
    notes: document.getElementById("notes").value.trim() || "None"
  };
}

function showStatus(message, type) {
  statusBanner.textContent = message;
  statusBanner.className = `status-banner ${type}`;
  statusBanner.classList.remove("hidden");
}

previewBtn.addEventListener("click", () => {
  if (!validateForm()) {
    showStatus("Please fix the highlighted fields before previewing.", "error");
    return;
  }
  statusBanner.classList.add("hidden");
  const data = collectFormData();
  summaryContent.innerHTML = `
    <p><strong>Requester:</strong> ${data.fullName} (${data.email}, ${data.phone})</p>
    <p><strong>Organization:</strong> ${data.organization}</p>
    <p><strong>Date &amp; Time:</strong> ${data.accessDate} | ${data.startTime} – ${data.endTime}</p>
    <p><strong>Attendees:</strong> ${data.attendees} | <strong>Purpose:</strong> ${data.purpose}</p>
    <p><strong>Equipment:</strong> ${data.equipment}</p>
    <p><strong>Notes:</strong> ${data.notes}</p>
  `;
  summaryBox.classList.remove("hidden");
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  statusBanner.classList.add("hidden");

  if (!validateForm()) {
    showStatus("Please complete all required fields correctly.", "error");
    return;
  }

  const data = collectFormData();
  submitBtn.disabled = true;
  submitBtn.textContent = "Sending Request...";

  const payload = {
    _subject: `YDC Hall Access Request: ${data.fullName} (${data.accessDate})`,
    _cc: SECONDARY_EMAIL,
    _replyto: data.email,
    _template: "table",
    "Full Name": data.fullName,
    "Requester Email": data.email,
    "Phone Number": data.phone,
    "Organization": data.organization,
    "Date Needed": data.accessDate,
    "Time Window": `${data.startTime} - ${data.endTime}`,
    "Expected Attendees": data.attendees,
    "Purpose": data.purpose,
    "Equipment Needed": data.equipment,
    "Additional Notes": data.notes
  };

  // AJAX fetch fails on file:// due to CORS (Origin: null); use standard form POST instead
  if (window.location.protocol === "file:") {
    const postForm = document.createElement("form");
    postForm.method = "POST";
    postForm.action = `https://formsubmit.co/${PRIMARY_EMAIL}`;
    postForm.style.display = "none";

    Object.entries(payload).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = value;
      postForm.appendChild(input);
    });

    document.body.appendChild(postForm);
    postForm.submit();
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`https://formsubmit.co/ajax/${PRIMARY_EMAIL}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success === "false") {
      throw new Error(result.message || "Failed to send request.");
    }

    showStatus(
      "Your YDC Hall access request has been sent! The administrators will respond to your email.",
      "success"
    );
    form.reset();
    durationBadge.classList.add("hidden");
    summaryBox.classList.add("hidden");
  } catch (err) {
    clearTimeout(timeoutId);
    const reason = err.name === "AbortError"
      ? "The request timed out."
      : (err.message || "Please check your internet connection.");
    showStatus(
      `Could not send automatically (${reason}) — opening your email app as a backup.`,
      "error"
    );
    const subject = encodeURIComponent(payload._subject);
    const body = encodeURIComponent(
      `Full Name: ${data.fullName}\n` +
      `Email: ${data.email}\n` +
      `Phone: ${data.phone}\n` +
      `Organization: ${data.organization}\n` +
      `Date Needed: ${data.accessDate}\n` +
      `Time Window: ${data.startTime} - ${data.endTime}\n` +
      `Expected Attendees: ${data.attendees}\n` +
      `Purpose: ${data.purpose}\n` +
      `Equipment Needed: ${data.equipment}\n` +
      `Additional Notes: ${data.notes}`
    );
    window.location.href = `mailto:${PRIMARY_EMAIL}?cc=${encodeURIComponent(SECONDARY_EMAIL)}&subject=${subject}&body=${body}`;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Hall Request";
  }
});
