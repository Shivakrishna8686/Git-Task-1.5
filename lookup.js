document.addEventListener("DOMContentLoaded", async () => {
  const studentSelect = document.querySelector("#student-id");
  const status = document.querySelector("#lookup-status");
  const details = document.querySelector("#student-details");

  try {
    const response = await fetch("http://127.0.0.1:3000/students");
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not load student IDs.");
    }

    if (result.students.length === 0) {
      studentSelect.innerHTML = '<option value="">No students found</option>';
      status.textContent = "Add a student before using the lookup.";
      return;
    }

    studentSelect.innerHTML = "";
    result.students.forEach((student, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${student.student_id} - ${student.student_name}`;
      studentSelect.append(option);
    });

    studentSelect.disabled = false;
    studentSelect.addEventListener("change", () => {
      const student = result.students[Number(studentSelect.value)];
      if (!student) {
        details.hidden = true;
        return;
      }

      document.querySelector("#student-name").textContent = student.student_name;
      document.querySelector("#student-id-value").textContent = student.student_id;
      document.querySelector("#student-course").textContent = student.course;
      document.querySelector("#student-year").textContent = student.year;
      details.hidden = false;
      status.textContent = "";
    });

    studentSelect.dispatchEvent(new Event("change"));
  } catch (error) {
    console.error("Could not load students:", error);
    studentSelect.innerHTML = '<option value="">Unable to load student IDs</option>';
    status.textContent = error.message || "Could not load student IDs.";
  }
});
