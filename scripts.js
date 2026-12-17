document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("form");

  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton) {
        submitButton.disabled = true;
      }

      try {
        const response = await fetch("http://127.0.0.1:3000/submit_student", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          },
          body: new URLSearchParams(new FormData(form)),
        });
        const responseText = await response.text();
        let result;

        try {
          result = responseText ? JSON.parse(responseText) : {};
        } catch {
          throw new Error(
            "The server returned an invalid response. Make sure the Node.js server is running on port 3000."
          );
        }

        if (!response.ok) {
          throw new Error(result.error || "The form could not be submitted.");
        }

        alert(result.message);
        form.reset();
      } catch (error) {
        console.error("Form submission failed:", error);
        alert(error.message || "Unable to submit the form. Please try again.");
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
        }
      }
    });
  }
});
