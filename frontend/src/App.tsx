import { Route, Routes } from "react-router-dom";

import { ProtectedShell } from "@/components/AppShell";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import AiCeo from "@/pages/AiCeo";
import Agents from "@/pages/Agents";
import Departments from "@/pages/Departments";
import Tasks from "@/pages/Tasks";
import Chat from "@/pages/Chat";
import Customers from "@/pages/Customers";
import Projects from "@/pages/Projects";
import Finance from "@/pages/Finance";
import Reports from "@/pages/Reports";
import Performance from "@/pages/Performance";
import Settings from "@/pages/Settings";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
// Everything behind ProtectedShell needs a Founder session (PIN gate).
export default function App() {
  return (
    <>
      <Toaster richColors closeButton />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedShell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/ai-ceo" element={<AiCeo />} />
          <Route path="/agents" element={<Agents />} />
          <Route path="/departments" element={<Departments />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/performance" element={<Performance />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </>
  );
}
