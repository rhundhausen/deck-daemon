// Esc goes back to the card list, skipping the title screen.
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  location.href = `${document.getElementById("start").href}?run=NOTITLE`;
});

document.getElementById("erase").addEventListener("click", () => {
  if (!confirm("Erase every card quantity and deck you have entered in this browser? This cannot be undone.")) return;
  localStorage.removeItem("deck-daemon-1.2");
  document.getElementById("erased").textContent = "Erased. The program will start with its original data.";
});
