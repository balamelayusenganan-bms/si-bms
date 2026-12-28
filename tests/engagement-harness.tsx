import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemberEngagement, AdminEngagement } from "../src/engagement";
import "../src/styles.css";
function Harness() {
  const [mode, M] = useState("member"),
    [section, S] = useState("dues");
  return (
    <main style={{ margin: "12px", maxWidth: 1100 }}>
      <nav className="mp-tabs">
        <button onClick={() => M("member")}>Akun Bala uji</button>
        <button onClick={() => M("admin")}>Admin uji</button>
        {["dues", "notices", "participation", "proposals", "library"].map(
          (x) => (
            <button key={x} onClick={() => S(x)}>
              {x}
            </button>
          ),
        )}
      </nav>
      {mode === "member" ? (
        <MemberEngagement section={section} />
      ) : (
        <AdminEngagement role="admin" refresh={async () => undefined} />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Harness />);
