import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { AuthProvider } from "@/lib/authContext"
import { SchoolProvider } from "@/lib/schoolContext"
import App from "./App"
import "./globals.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <SchoolProvider>
        <App />
      </SchoolProvider>
    </AuthProvider>
  </StrictMode>
)
