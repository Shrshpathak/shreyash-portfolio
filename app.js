
(() => {

  
  
const API_BASE = "https://shreyash-portfolio-105q.onrender.com";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let networkColor = getComputedStyle(document.documentElement).getPropertyValue("--teal").trim();

  // HERO TYPEWRITER
  const roles = [
    "AI & Software",
    "Machine Learning",
    "RAG Applications",
    "Web Development"
  ];

  let roleIndex = 0;
  const roleNode = document.getElementById("typedRole");

  if (roleNode) {
    if (prefersReducedMotion) {
      roleNode.textContent = roles[0];
    } else {
      let characterIndex = roles[0].length;
      let deleting = true;

      const typeRole = () => {
        const role = roles[roleIndex];
        characterIndex += deleting ? -1 : 1;
        roleNode.textContent = role.slice(0, characterIndex);

        let delay = deleting ? 42 : 72;
        if (!deleting && characterIndex === role.length) {
          deleting = true;
          delay = 1500;
        } else if (deleting && characterIndex === 0) {
          deleting = false;
          roleIndex = (roleIndex + 1) % roles.length;
          delay = 260;
        }

        window.setTimeout(typeRole, delay);
      };

      window.setTimeout(typeRole, 1800);
    }
  }

  // CUSTOM CURSOR
  const cursorDot = document.getElementById("cursorDot");
  const cursorRing = document.getElementById("cursorRing");

  if (window.matchMedia("(pointer: fine)").matches && !prefersReducedMotion && cursorDot && cursorRing) {
    const hideCursor = () => {
      document.body.classList.remove("custom-cursor-ready");
      cursorRing.classList.remove("is-pressed", "is-hovering");
    };

    document.addEventListener("pointermove", event => {
      const position = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`;
      const isInteractive = event.target instanceof Element &&
        event.target.closest("a, button, input, textarea, select, [role='button']");

      cursorDot.style.transform = position;
      cursorRing.style.transform = position;
      cursorRing.classList.toggle("is-hovering", Boolean(isInteractive));
      document.body.classList.add("custom-cursor-ready");
    }, { passive: true });

    document.addEventListener("pointerdown", () => {
      cursorRing.classList.add("is-pressed");
    });

    document.addEventListener("pointerup", () => {
      cursorRing.classList.remove("is-pressed");
    });

    document.documentElement.addEventListener("pointerleave", hideCursor);
    window.addEventListener("blur", hideCursor);
  }

  // AMBIENT PARTICLE NETWORK
  const networkCanvas = document.getElementById("ambientNetwork");
  const networkContext = networkCanvas?.getContext("2d");

  if (networkCanvas && networkContext) {
    let width = 0;
    let height = 0;
    let particles = [];

    const resizeNetwork = () => {
      const previousWidth = width;
      const previousHeight = height;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

      width = window.innerWidth;
      height = window.innerHeight;
      networkCanvas.width = Math.round(width * pixelRatio);
      networkCanvas.height = Math.round(height * pixelRatio);
      networkContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      if (previousWidth && previousHeight) {
        particles = particles.map(particle => ({
          ...particle,
          x: particle.x * width / previousWidth,
          y: particle.y * height / previousHeight
        }));
        return;
      }

      const count = Math.min(48, Math.max(12, Math.round(width * height / 40000)));
      particles = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.3 + Math.random() * 0.45;

        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: prefersReducedMotion ? 0 : Math.cos(angle) * speed,
          vy: prefersReducedMotion ? 0 : Math.sin(angle) * speed,
          radius: 1 + Math.random() * 1.1
        };
      });
    };

    const drawNetwork = () => {
      const maxLinkDistance = Math.min(190, Math.max(110, width * 0.14));

      networkContext.clearRect(0, 0, width, height);

      particles.forEach(particle => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < 0) particle.x = width;
        if (particle.x > width) particle.x = 0;
        if (particle.y < 0) particle.y = height;
        if (particle.y > height) particle.y = 0;
      });

      networkContext.lineWidth = 0.8;
      networkContext.strokeStyle = networkColor;

      particles.forEach((particle, index) => {
        for (let nextIndex = index + 1; nextIndex < particles.length; nextIndex++) {
          const nextParticle = particles[nextIndex];
          const distance = Math.hypot(particle.x - nextParticle.x, particle.y - nextParticle.y);

          if (distance < maxLinkDistance) {
            networkContext.globalAlpha = (1 - distance / maxLinkDistance) * 0.38;
            networkContext.beginPath();
            networkContext.moveTo(particle.x, particle.y);
            networkContext.lineTo(nextParticle.x, nextParticle.y);
            networkContext.stroke();
          }
        }
      });

      particles.forEach(particle => {
        networkContext.globalAlpha = 0.85;
        networkContext.fillStyle = networkColor;
        networkContext.shadowColor = networkColor;
        networkContext.shadowBlur = 12;
        networkContext.beginPath();
        networkContext.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        networkContext.fill();
      });

      networkContext.globalAlpha = 1;
      networkContext.shadowBlur = 0;

      if (!prefersReducedMotion) {
        window.requestAnimationFrame(drawNetwork);
      }
    };

    resizeNetwork();
    drawNetwork();
    window.addEventListener("resize", () => {
      resizeNetwork();
      if (prefersReducedMotion) {
        drawNetwork();
      }
    }, { passive: true });
  } else if (networkCanvas) {
    console.error("Could not initialize the portfolio particle network.");
  }

  // ACCENT COLOR
  const accentButtons = document.querySelectorAll(".accent-swatch");

  accentButtons.forEach(button => {
    button.addEventListener("click", () => {
      document.documentElement.dataset.accent = button.dataset.accent;
      networkColor = getComputedStyle(document.documentElement).getPropertyValue("--teal").trim();

      accentButtons.forEach(swatch => {
        const isActive = swatch === button;
        swatch.classList.toggle("active", isActive);
        swatch.setAttribute("aria-pressed", String(isActive));
      });
    });
  });

  // NAVIGATION
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  menuToggle?.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("show");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
  });

  navLinks?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("show");
      menuToggle?.setAttribute("aria-expanded", "false");
      menuToggle?.setAttribute("aria-label", "Open navigation menu");
    });
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && navLinks?.classList.contains("show")) {
      navLinks.classList.remove("show");
      menuToggle?.setAttribute("aria-expanded", "false");
      menuToggle?.setAttribute("aria-label", "Open navigation menu");
      menuToggle?.focus();
    }
  });

  // PROJECT FILTERS
  document.querySelectorAll(".filter").forEach(button => {

    button.addEventListener("click", () => {

      document.querySelectorAll(".filter").forEach(b => {
        b.classList.remove("active");
      });

      button.classList.add("active");

      const filter = button.dataset.filter;

      document.querySelectorAll(".project-card").forEach(card => {

        card.style.display =
          filter === "all" || card.dataset.category === filter
            ? ""
            : "none";

      });

    });

  });

  // CHATBOT
  const launcher = document.getElementById("chatLauncher");
  const chatWindow = document.getElementById("chatWindow");
  const close = document.getElementById("chatClose");
  const messages = document.getElementById("chatMessages");
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");

  const history = [];

  function openChat() {
    chatWindow.classList.add("open");
    chatWindow.setAttribute("aria-hidden", "false");
    input.focus();
  }

  launcher.addEventListener("click", openChat);

  close.addEventListener("click", () => {
    chatWindow.classList.remove("open");
    chatWindow.setAttribute("aria-hidden", "true");
  });

  function addMessage(text, who) {

    const node = document.createElement("div");

    node.className = `message ${who}`;
    node.textContent = text;

    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;

    return node;
  }

  async function ask(question) {

    if (!question.trim()) return;

    messages.querySelector(".suggestions")?.remove();

    addMessage(question, "user");

    history.push({
      role: "user",
      content: question
    });

    const pending = addMessage("Thinking...", "bot");

    // Avoid leaving the visitor on "Thinking..." forever if the free
    // backend is waking up or a request stalls.
    const controller = new AbortController();
    const requestTimeout = setTimeout(() => controller.abort(), 330000);

    try {

      const response = await fetch(`${API_BASE}/api/chat`, {

        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          message: question,
          history: history.slice(-6)
        }),
        signal: controller.signal

      });

      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`);
      }

      const data = await response.json();

      pending.textContent =
        data.answer ||
        "I couldn't find an answer in the available profile.";

      history.push({
        role: "assistant",
        content: pending.textContent
      });

    } catch (error) {

      pending.textContent = error.name === "AbortError"
        ? "The assistant is taking longer than expected. Please try again in a moment or contact Shreyash at shrshpathak@gmail.com."
        : "The assistant is temporarily unavailable. Please try again later or contact Shreyash at shrshpathak@gmail.com.";

      pending.classList.add("error");

      console.error("Portfolio assistant:", error);

    } finally {
      clearTimeout(requestTimeout);
    }

    messages.scrollTop = messages.scrollHeight;
  }

  form.addEventListener("submit", event => {

    event.preventDefault();

    const question = input.value.trim();

    input.value = "";

    ask(question);

  });

  // SUGGESTED QUESTIONS
  messages.addEventListener("click", event => {

    if (event.target.matches(".suggestions button")) {
      ask(event.target.textContent);
    }

  });

})();
