import { Gate } from "../modules/account/Gate.jsx";
import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";

import "../styles/index.css";
createRoot(document.getElementById("root")).render(
  <Gate>
    <App />
  </Gate>,
);
