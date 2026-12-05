import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

// /bo/ es la página para Bolivia (de usted y en bolivianos); se carga aparte para no pesar en la portada.
const Bolivia = lazy(() => import("./Bolivia.jsx"));
const esBolivia = /^\/bo(\/|$)/.test(window.location.pathname);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {esBolivia ? (
      <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
        <Bolivia />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
