
(() => {

  
  
const API_BASE = "https://shreyash-portfolio-105q.onrender.com";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let networkColor = getComputedStyle(document.documentElement).getPropertyValue("--teal").trim();

  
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

  // cursor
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

  // AMBIENT PARTICLE NETWOR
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


  
  
  function appendInlineMarkdown(parent, text) {
    const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenPattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }

      const token = match[0];
      let element;

      if (token.startsWith("**")) {
        element = document.createElement("strong");
        element.textContent = token.slice(2, -2);
      } else if (token.startsWith("`")) {
        element = document.createElement("code");
        element.textContent = token.slice(1, -1);
      } else if (token.startsWith("*")) {
        element = document.createElement("em");
        element.textContent = token.slice(1, -1);
      } else {
        const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
        element = document.createElement("a");
        element.textContent = linkMatch[1];
        element.href = linkMatch[2];
        element.target = "_blank";
        element.rel = "noopener noreferrer";
      }

      parent.appendChild(element);
      lastIndex = tokenPattern.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderMarkdown(container, markdown) {
    container.replaceChildren();

    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    let paragraph = [];
    let list = null;

    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement("p");
      paragraph.forEach((line, index) => {
        if (index) p.appendChild(document.createElement("br"));
        appendInlineMarkdown(p, line);
      });
      container.appendChild(p);
      paragraph = [];
    };

    const closeList = () => {
      if (list) {
        container.appendChild(list);
        list = null;
      }
    };

    lines.forEach(line => {
      const trimmed = line.trim();

      if (!trimmed) {
        flushParagraph();
        closeList();
        return;
      }

      const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        flushParagraph();
        closeList();
        const h = document.createElement(`h${heading[1].length + 2}`);
        appendInlineMarkdown(h, heading[2]);
        container.appendChild(h);
        return;
      }

      const bullet = trimmed.match(/^[-*]\s+(.+)$/);
      if (bullet) {
        flushParagraph();
        if (!list) list = document.createElement("ul");
        const item = document.createElement("li");
        appendInlineMarkdown(item, bullet[1]);
        list.appendChild(item);
        return;
      }

      closeList();
      paragraph.push(line);
    });

    flushParagraph();
    closeList();
  }

  function isContactRequest(question) {
    return /\b(contact|reach|message|email|connect)\b/i.test(question) &&
      /\b(shreyash|him|himself|owner|you|your|send|message|contact)\b/i.test(question);
  }

  function showChatContactForm() {
    const card = document.createElement("div");
    card.className = "message bot chat-contact-card";

    const title = document.createElement("strong");
    title.className = "chat-contact-title";
    title.textContent = "Send Shreyash a message";

    const description = document.createElement("p");
    description.textContent = "Fill in the details below. Your message will be sent directly to Shreyash.";

    const contactForm = document.createElement("form");
    contactForm.className = "chat-contact-form";

    const fields = [
      { name: "name", placeholder: "Your name", type: "text", required: true, max: 100 },
      { name: "email", placeholder: "Your email", type: "email", required: true, max: 150 },
      { name: "subject", placeholder: "Subject", type: "text", required: false, max: 180 }
    ];

    fields.forEach(field => {
      const inputField = document.createElement("input");
      inputField.className = "chat-contact-input";
      inputField.name = field.name;
      inputField.type = field.type;
      inputField.placeholder = field.placeholder;
      inputField.required = field.required;
      inputField.maxLength = field.max;
      contactForm.appendChild(inputField);
    });

    const messageField = document.createElement("textarea");
    messageField.className = "chat-contact-input chat-contact-textarea";
    messageField.name = "message";
    messageField.placeholder = "Your message";
    messageField.required = true;
    messageField.maxLength = 5000;
    messageField.rows = 3;
    contactForm.appendChild(messageField);

    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = "Send Message";
    contactForm.appendChild(submit);

    const status = document.createElement("p");
    status.className = "chat-contact-status";
    status.setAttribute("aria-live", "polite");

    contactForm.addEventListener("submit", async event => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(contactForm).entries());
      submit.disabled = true;
      status.textContent = "Sending message...";

      try {
        const response = await fetch(`${API_BASE}/api/contact`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Message could not be sent.");
        }

        status.textContent = "Your message has been sent successfully!";
        contactForm.reset();
      } catch (error) {
        status.textContent = error.message || "Message could not be sent. Please try again.";
      } finally {
        submit.disabled = false;
      }
    });

    card.append(title, description, contactForm, status);
    messages.appendChild(card);
    messages.scrollTop = messages.scrollHeight;
  }

  function addMessage(text, who) {

    const node = document.createElement("div");

    node.className = `message ${who}`;
    if (who === "bot") {
      renderMarkdown(node, text);
    } else {
      node.textContent = text;
    }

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

    if (isContactRequest(question)) {
      addMessage("Of course. You can send Shreyash a message using this form:", "bot");
      showChatContactForm();
      history.push({
        role: "assistant",
        content: "I opened the contact form so the visitor can message Shreyash."
      });
      return;
    }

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

      const answer = data.answer ||
        "I couldn't find an answer in the available profile.";

      renderMarkdown(pending, answer);

      history.push({
        role: "assistant",
        content: answer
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


  // OWNER MODE: open the password prompt in a modal from the brand name.
  const ownerModal = document.getElementById("ownerModal");
  const ownerTrigger = document.getElementById("ownerModeTrigger");
  const ownerStatus = document.getElementById("ownerStatus");
  let ownerToken = null;

  function setOwnerStatus(message, isError = false) {
    ownerStatus.textContent = message;
    ownerStatus.classList.toggle("is-error", isError);
  }
  function openOwnerModal() {
    ownerModal.classList.add("open");
    ownerModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("owner-modal-open");
    document.getElementById("ownerPassword").focus();
  }
  function closeOwnerModal() {
    ownerModal.classList.remove("open");
    ownerModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("owner-modal-open");
  }
  async function ownerApiRequest(path, data, authenticated = false) {
    const headers = { "Content-Type": "application/json" };
    if (authenticated) headers.Authorization = `Bearer ${ownerToken}`;
    const response = await fetch(`${API_BASE}${path}`, {
      method: "POST", headers, body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Request failed.");
    return result;
  }

  ownerTrigger?.addEventListener("click", openOwnerModal);
  document.getElementById("ownerModalClose")?.addEventListener("click", closeOwnerModal);
  ownerModal?.querySelector("[data-owner-close]")?.addEventListener("click", closeOwnerModal);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && ownerModal?.classList.contains("open")) closeOwnerModal();
  });

  document.getElementById("ownerLoginButton")?.addEventListener("click", async () => {
    const button = document.getElementById("ownerLoginButton");
    button.disabled = true;
    setOwnerStatus("Checking password...");
    try {
      const result = await ownerApiRequest("/api/owner/login", {
        password: document.getElementById("ownerPassword").value
      });
      ownerToken = result.token;
      document.getElementById("ownerLoginPanel").hidden = true;
      document.getElementById("ownerDashboard").hidden = false;
      setOwnerStatus("Owner login successful.");
    } catch (error) {
      setOwnerStatus(error.message, true);
    } finally { button.disabled = false; }
  });

  document.getElementById("ownerDraftButton")?.addEventListener("click", async () => {
    const button = document.getElementById("ownerDraftButton");
    button.disabled = true;
    setOwnerStatus("Generating your email draft...");
    try {
      const result = await ownerApiRequest("/api/owner/email/draft", {
        recipient: document.getElementById("ownerRecipient").value,
        company: document.getElementById("ownerCompany").value,
        role: document.getElementById("ownerRole").value,
        extra_details: document.getElementById("ownerDetails").value
      }, true);
      document.getElementById("ownerSubject").value = result.subject || "";
      document.getElementById("ownerBody").value = result.body || "";
      document.getElementById("ownerDraftArea").hidden = false;
      setOwnerStatus("Draft generated. Review and edit it before sending.");
    } catch (error) { setOwnerStatus(error.message, true); }
    finally { button.disabled = false; }
  });

  document.getElementById("ownerSendButton")?.addEventListener("click", async () => {
    if (!document.getElementById("ownerConfirmSend").checked) {
      setOwnerStatus("Please confirm the email after reviewing it.", true);
      return;
    }
    const button = document.getElementById("ownerSendButton");
    button.disabled = true;
    try {
      const result = await ownerApiRequest("/api/owner/email/send", {
        recipient: document.getElementById("ownerRecipient").value,
        subject: document.getElementById("ownerSubject").value,
        body: document.getElementById("ownerBody").value,
        confirm: true
      }, true);
      setOwnerStatus(result.message || "Email sent successfully.");
      document.getElementById("ownerConfirmSend").checked = false;
    } catch (error) { setOwnerStatus(error.message, true); }
    finally { button.disabled = false; }
  });

  document.getElementById("ownerLogoutButton")?.addEventListener("click", () => {
    ownerToken = null;
    document.getElementById("ownerDashboard").hidden = true;
    document.getElementById("ownerLoginPanel").hidden = false;
    document.getElementById("ownerDraftArea").hidden = true;
    document.getElementById("ownerPassword").value = "";
    document.getElementById("ownerConfirmSend").checked = false;
    setOwnerStatus("You have been logged out.");
  });

})();
