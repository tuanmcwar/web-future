import { applyPalette } from "../shared/themes.js";
import { Gate } from "../modules/account/Gate.jsx";
import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";

import "../styles/index.css";
applyPalette("violet");
createRoot(document.getElementById("root")).render(
  <Gate>
    <App />
  </Gate>,
);
