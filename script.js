const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQuIxx0Og2rtdZMpTpPEWZsfG0_NH15zFAVFI5SzGk1yOhAe5iiBy2uViFPqU4BdkR7Anf0Z3Uos8HN/pub?output=csv";

const body = document.body;
const themeToggle = document.querySelector(".theme-toggle");
const navToggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");
const projectGrid = document.querySelector("#project-grid");
const projectStatus = document.querySelector("#project-status");

const savedTheme = localStorage.getItem("lagoona-theme");
if (savedTheme === "dark") {
  body.classList.add("dark");
}

function syncThemeLabel() {
  themeToggle.querySelector("span:last-child").textContent = body.classList.contains("dark")
    ? "Light Mode"
    : "Dark Mode";
}

syncThemeLabel();

themeToggle.addEventListener("click", () => {
  body.classList.toggle("dark");
  localStorage.setItem("lagoona-theme", body.classList.contains("dark") ? "dark" : "light");
  syncThemeLabel();
});

navToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  }
});

document.querySelectorAll("[data-reveal]").forEach((element) => {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        element.classList.add("is-visible");
        observer.disconnect();
      }
    },
    { threshold: 0.16 }
  );
  observer.observe(element);
});

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function renderProjects(projects) {
  projectGrid.innerHTML = "";
  projectStatus.textContent = "";

  if (!projects.length) {
    projectGrid.innerHTML = `
      <article class="project-empty">
        <p class="eyebrow">Portfolio update</p>
        <h3>New project visuals are being prepared.</h3>
        <p>Featured work will appear here soon with polished images and short project details.</p>
      </article>
    `;
    return;
  }

  projects.forEach((project) => {
    const card = document.createElement("article");
    card.className = "project-card is-visible";
    card.setAttribute("data-reveal", "");

    const figure = document.createElement("figure");
    if (project.image) {
      const image = document.createElement("img");
      image.src = project.image;
      image.alt = `${project.title} project image`;
      image.loading = "lazy";
      figure.append(image);
    } else {
      figure.classList.add("project-placeholder");
      figure.setAttribute("aria-label", "Project image placeholder");
    }

    const content = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = project.title || "Untitled Project";
    const description = document.createElement("p");
    description.textContent = project.description || "Project details coming soon.";
    content.append(title, description);
    card.append(figure, content);
    projectGrid.append(card);
  });
}

async function loadProjects() {
  try {
    const response = await fetch(SHEET_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load projects.");
    const rows = parseCsv(await response.text());
    const headers = rows.shift()?.map((header) => header.toLowerCase()) ?? [];
    const titleIndex = headers.indexOf("title");
    const descriptionIndex = headers.indexOf("description");
    const imageIndex = headers.indexOf("image");

    const projects = rows
      .map((row) => ({
        title: row[titleIndex] ?? "",
        description: row[descriptionIndex] ?? "",
        image: row[imageIndex] ?? "",
      }))
      .filter((project) => project.title || project.description || project.image);

    renderProjects(projects);
  } catch (error) {
    projectStatus.textContent = "Projects are being updated. Please check back soon.";
    projectGrid.innerHTML = "";
  }
}

loadProjects();

const canvas = document.querySelector("#lagoon-canvas");
const context = canvas.getContext("2d");
let width = 0;
let height = 0;
let pointerX = 0;
let pointerY = 0;

function resizeCanvas() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function project(point, rotation) {
  const cosY = Math.cos(rotation.y);
  const sinY = Math.sin(rotation.y);
  const cosX = Math.cos(rotation.x);
  const sinX = Math.sin(rotation.x);

  const x = point.x * cosY - point.z * sinY;
  const z = point.x * sinY + point.z * cosY;
  const y = point.y * cosX - z * sinX;
  const depth = point.y * sinX + z * cosX + 720;
  const scale = 520 / depth;

  return {
    x: width * 0.69 + x * scale,
    y: height * 0.49 + y * scale,
    scale,
  };
}

function drawLagoon(time) {
  context.clearRect(0, 0, width, height);

  const dark = body.classList.contains("dark");
  const rotation = {
    x: -0.55 + pointerY * 0.18 + Math.sin(time * 0.0004) * 0.08,
    y: time * 0.0002 + pointerX * 0.25,
  };
  const points = [];
  const rings = 8;
  const segments = 28;

  for (let ring = 0; ring < rings; ring += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const progress = segment / (segments - 1);
      const angle = progress * Math.PI * 1.65 + ring * 0.12;
      const radius = 72 + ring * 16 + Math.sin(progress * Math.PI * 3 + time * 0.001) * 8;
      points.push({
        x: Math.cos(angle) * radius + progress * 78 - 42,
        y: (ring - rings / 2) * 22 + Math.sin(angle * 1.25 + time * 0.001) * 18,
        z: Math.sin(angle) * radius - progress * 70,
      });
    }
  }

  const projected = points.map((point) => project(point, rotation));
  context.lineWidth = 1;
  context.strokeStyle = dark ? "rgba(147, 242, 238, 0.22)" : "rgba(6, 62, 104, 0.16)";

  for (let ring = 0; ring < rings; ring += 1) {
    context.beginPath();
    for (let segment = 0; segment < segments; segment += 1) {
      const point = projected[ring * segments + segment];
      if (segment === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.stroke();
  }

  for (let segment = 0; segment < segments; segment += 3) {
    context.beginPath();
    for (let ring = 0; ring < rings; ring += 1) {
      const point = projected[ring * segments + segment];
      if (ring === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.stroke();
  }

  projected.forEach((point, index) => {
    if (index % 7 !== 0) return;
    context.beginPath();
    context.fillStyle = dark ? "rgba(36, 189, 196, 0.42)" : "rgba(15, 167, 181, 0.34)";
    context.arc(point.x, point.y, Math.max(1.4, point.scale * 3.4), 0, Math.PI * 2);
    context.fill();
  });

  requestAnimationFrame(drawLagoon);
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("pointermove", (event) => {
  pointerX = event.clientX / window.innerWidth - 0.5;
  pointerY = event.clientY / window.innerHeight - 0.5;
});

resizeCanvas();
requestAnimationFrame(drawLagoon);
