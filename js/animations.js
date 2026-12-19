
export function startRoseAnimations() {
  if (document.querySelector(".rose-petal-container")) {
    return;
  }

  const container = document.createElement("div");
  container.className = "rose-petal-container";

  Object.assign(container.style, {
    position: "fixed",
    inset: "0",
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "20"
  });

  document.body.appendChild(container);

  const style = document.createElement("style");
  style.textContent = `
    .rose-petal {
      position: absolute;
      top: -30px;
      width: 12px;
      height: 18px;
      background: linear-gradient(135deg,#ff8dbb,#e91e63);
      border-radius: 80% 10% 80% 10%;
      opacity: .65;
      animation: roseFall linear forwards;
    }

    @keyframes roseFall {
      0% {
        transform: translate3d(0,-20px,0) rotate(0deg);
      }
      100% {
        transform: translate3d(80px,110vh,0) rotate(720deg);
      }
    }

    .rose-button-pressed {
      transform: scale(.96);
      transition: transform .15s ease;
    }

    .rose-screen-enter {
      animation: roseScreenEnter .3s ease both;
    }

    @keyframes roseScreenEnter {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `;

  document.head.appendChild(style);

  function createPetal() {
    if (!container.isConnected) return;

    const petal = document.createElement("span");
    petal.className = "rose-petal";

    petal.style.left = `${Math.random() * 100}%`;
    petal.style.animationDuration =
      `${5 + Math.random() * 6}s`;

    petal.style.animationDelay =
      `${Math.random() * 2}s`;

    container.appendChild(petal);

    petal.addEventListener("animationend", () => {
      petal.remove();
    });
  }

  for (let i = 0; i < 12; i++) {
    createPetal();
  }

  setInterval(createPetal, 1200);
}

export function celebrateRegistration() {
  const container = document.createElement("div");

  Object.assign(container.style, {
    position: "fixed",
    inset: "0",
    zIndex: "9999",
    pointerEvents: "none",
    display: "grid",
    placeItems: "center",
    background: "rgba(20,0,10,.25)"
  });

  const message = document.createElement("div");
  message.textContent = "🌹 Welcome to ROSE! 🌹";

  Object.assign(message.style, {
    padding: "24px",
    borderRadius: "20px",
    color: "#fff",
    background: "#b81758",
    fontSize: "22px",
    fontWeight: "bold",
    textAlign: "center"
  });

  container.appendChild(message);
  document.body.appendChild(container);

  setTimeout(() => container.remove(), 2500);
}

export function animateButton(button) {
  if (!button) return;

  button.classList.add("rose-button-pressed");

  setTimeout(() => {
    button.classList.remove("rose-button-pressed");
  }, 160);
}

export function animatePageTransition(element) {
  if (!element) return;

  element.classList.remove("rose-screen-enter");

  void element.offsetWidth;

  element.classList.add("rose-screen-enter");
}
