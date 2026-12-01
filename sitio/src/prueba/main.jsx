// Entrada de la página /prueba/: mismos estilos y tema que la portada.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import "../movil.css";
import Prueba from "./Prueba.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Prueba />
  </StrictMode>,
);
