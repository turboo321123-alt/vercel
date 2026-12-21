import { useEffect, useState } from "react";
import PublicClinic from "./components/PublicClinic";
import AdminPortal from "./components/AdminPortal";

function getInitialRoute(): "public" | "admin" {
  const path = window.location.pathname.toLowerCase();
  if (path === "/admin" || path.startsWith("/admin/")) {
    return "admin";
  }
  return "public";
}

export default function App() {
  const [route, setRoute] = useState<"public" | "admin">(getInitialRoute);
  // Session token lives strictly in memory rather than localStorage or sessionStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);

  useEffect(() => {
    function handlePopState() {
      setRoute(getInitialRoute());
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigateTo(target: "public" | "admin") {
    const nextPath = target === "admin" ? "/admin" : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  if (route === "admin") {
    return (
      <AdminPortal
        token={adminToken}
        onTokenChange={setAdminToken}
        onBackToSite={() => navigateTo("public")}
      />
    );
  }

  return <PublicClinic onOpenAdmin={() => navigateTo("admin")} />;
}
