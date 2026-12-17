const http = require("node:http");
const { open, readFile } = require("node:fs/promises");
const path = require("node:path");

const rootDirectory = __dirname;
const csvPath = path.join(rootDirectory, "students.csv");
const csvHeaders = ["student_name", "student_id", "course", "year"];
const courses = [
  "Python Fullstack",
  "Java Fullstack",
  "Devops",
  "Data Engineering",
  "Data Science",
];
let writeQueue = Promise.resolve();

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  response.end(JSON.stringify(data));
}

function escapeCsvValue(value) {
  return `"${value.replace(/"/g, '""')}"`;
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let value = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        value += character;
      }
    } else if (character === '"' && value.length === 0) {
      inQuotes = true;
    } else if (character === ",") {
      row.push(value);
      value = "";
    } else if (character === "\n" || character === "\r") {
      row.push(value);
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      value = "";
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
    } else {
      value += character;
    }
  }

  if (inQuotes) {
    throw new Error("The student data file contains an unterminated quoted value.");
  }
  row.push(value);
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

async function readFormBody(request) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > 16 * 1024) {
      const error = new Error("Form submission is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

function appendStudent(student) {
  const row = `${csvHeaders.map((header) => escapeCsvValue(student[header])).join(",")}\r\n`;
  const operation = writeQueue.then(async () => {
    const file = await open(csvPath, "a");
    try {
      const { size } = await file.stat();
      if (size === 0) {
        await file.writeFile(`${csvHeaders.join(",")}\r\n`);
      }
      await file.writeFile(row);
    } finally {
      await file.close();
    }
  });

  writeQueue = operation.then(() => {}, () => {});
  return operation;
}

const server = http.createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url, "http://localhost");

    if (request.method === "GET" && requestUrl.pathname === "/students") {
      await writeQueue;
      const contents = await readFile(csvPath, "utf8");
      const rows = parseCsvRows(contents);
      const headers = rows.shift() || [];
      const columnIndexes = csvHeaders.map((header) => headers.indexOf(header));

      if (columnIndexes.some((index) => index === -1)) {
        throw new Error("The student data file is missing required columns.");
      }

      const students = rows.map((row) =>
        Object.fromEntries(
          csvHeaders.map((header, index) => [header, row[columnIndexes[index]] || ""])
        )
      );
      sendJson(response, 200, { students });
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === "/submit_student") {
      const formData = await readFormBody(request);
      const student = {
        student_name: (formData.get("student_name") || "").trim(),
        student_id: (formData.get("student_id") || "").trim(),
        course: (formData.get("course") || "").trim(),
        year: (formData.get("year") || "").trim(),
      };

      if (
        !student.student_name ||
        !student.student_id ||
        !courses.includes(student.course) ||
        !/^[1-5]$/.test(student.year)
      ) {
        sendJson(response, 400, {
          error: "Enter all details, select a listed course, and choose a year from 1 to 5.",
        });
        return;
      }

      await appendStudent(student);
      sendJson(response, 200, { message: "Form submitted successfully." });
      return;
    }

    if (request.method !== "GET") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    const relativePath = requestUrl.pathname === "/" ? "index.html" : requestUrl.pathname.slice(1);
    const filePath = path.resolve(rootDirectory, relativePath);
    if (!filePath.startsWith(`${rootDirectory}${path.sep}`)) {
      sendJson(response, 403, { error: "Forbidden." });
      return;
    }

    const contentTypes = {
      ".css": "text/css; charset=utf-8",
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
    };
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendJson(response, 404, { error: "Not found." });
      return;
    }

    console.error("Request failed:", error);
    sendJson(response, error.statusCode || 500, {
      error: error.statusCode ? error.message : "The server could not process the request.",
    });
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, "127.0.0.1", () => {
  console.log(`Student form available at http://127.0.0.1:${port}`);
});
