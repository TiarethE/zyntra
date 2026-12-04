// Aplica el tema guardado antes de pintar, para que no parpadee. Va en archivo aparte
// porque la política de seguridad (CSP) no permite scripts dentro del HTML.
try {
  if (localStorage.getItem("zyntra-tema") === "oscuro") document.documentElement.classList.add("dark");
} catch (e) {}
