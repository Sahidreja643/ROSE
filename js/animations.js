
export function createRosePetal() {
  const container = document.getElementById("petal-container");

  if (!container) return;

  const petal = document.createElement("span");
  petal.className = "petal";
  petal.textContent = Math.random() > 0.5 ? "🌸" : "🌹";

  petal.style.left = `${Math.random() * 100}%`;
  petal.style.fontSize = `${12 + Math.random() * 12}px`;
  petal.style.animationDuration = `${6 + Math.random() * 7}s`;

  container.appendChild(petal);

  setTimeout(() => {
    petal.remove();
  }, 14000);
}

export function startRoseAnimations() {
  const container = document.getElementById("petal-container");

  if (!container) return;

  // Avoid creating multiple petal timers.
  if (container.dataset.started === "true") return;

  container.dataset.started = "true";

  for (let i = 0; i < 8; i++) {
    setTimeout(createRosePetal, i * 350);
  }

  setInterval(createRosePetal, 1100);
}

export function celebrateRegistration() {
  const container = document.getElementById("petal-container");

  if (!container) return;

  for (let i = 0; i < 35; i++) {
    setTimeout(createRosePetal, i * 100);
  }
}

export function animateButton(button) {
  if (!button) return;

  button.classList.remove("button-pop");

  void button.offsetWidth;

  button.classList.add("button-pop");

  setTimeout(() => {
    button.classList.remove("button-pop");
  }, 350);
}

export function animatePageTransition(oldPage, newPage) {
  if (!oldPage || !newPage) return;

  oldPage.style.transition = "transform .3s ease, opacity .3s ease";
  oldPage.style.transform = "translateX(-25px) scale(.96)";
  oldPage.style.opacity = "0";

  setTimeout(() => {
    oldPage.classList.remove("active");

    newPage.classList.add("active");
    newPage.style.opacity = "0";
    newPage.style.transform = "translateX(25px) scale(.96)";

    requestAnimationFrame(() => {
      newPage.style.transition =
        "transform .4s ease, opacity .4s ease";

      newPage.style.transform = "translateX(0) scale(1)";
      newPage.style.opacity = "1";
    });

    setTimeout(() => {
      oldPage.style.transition = "";
      oldPage.style.transform = "";
      oldPage.style.opacity = "";

      newPage.style.transition = "";
      newPage.style.transform = "";
      newPage.style.opacity = "";
    }, 450);
  }, 300);
}
