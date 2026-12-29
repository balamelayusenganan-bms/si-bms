import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BulkIdentityModal,
  IdentityCardModal,
  IdentityPhotoProfile,
} from "../src/identity-card";
import { initialProfile, type Entry } from "../src/model";
import "../src/styles.css";
const rows: Entry[] = [
  { id: "u", kind: "unit", title: "MABES", status: "Aktif", data: {} } as Entry,
  ...[
    "Bala Contoh Alfa",
    "Bala Contoh Beta",
    "Bala Contoh Gamma",
    "Bala Contoh Delta",
    "Bala Contoh Epsilon",
  ].map(
    (title, i) =>
      ({
        id: "m" + i,
        kind: "member",
        title,
        status: i === 4 ? "Nonaktif" : "Aktif",
        member_number: "BMS-DEMO-00000" + (i + 1),
        verification_token: "token-demo-" + i,
        data: { unitId: "u", memberType: "Bala Biasa" },
      }) as Entry,
  ),
  {
    id: "b",
    kind: "board",
    title: "Bala Contoh Alfa",
    status: "Aktif",
    data: {
      unitId: "u",
      memberId: "m0",
      position: "Ketua Umum",
      start: "2026-01-01",
      end: "2030-01-01",
      bidang: "",
    },
  } as Entry,
];
function Harness() {
  const [mode, M] = useState("");
  const profile = {
    ...initialProfile,
    logo: location.origin + "/icons/bms-192.png",
  };
  const member = rows[1],
    board = rows[6];
  return (
    <main className="desk-content" style={{ padding: 16 }}>
      <div className="panel">
        <h1>Data simulasi · SI-BMS</h1>
        <IdentityPhotoProfile
          member={member}
          refreshKey={!!mode}
          onEdit={() => M("single")}
        />
        <div className="mp-actions">
          <button className="btn primary" onClick={() => M("single")}>
            Buka ID Bala
          </button>
          <button className="btn secondary" onClick={() => M("board")}>
            Buka ID pengurus
          </button>
          <button className="btn secondary" onClick={() => M("bulk")}>
            Buka kolektif Bala
          </button>
          <button className="btn secondary" onClick={() => M("bulkboard")}>
            Buka kolektif pengurus
          </button>
        </div>
      </div>
      {["single", "board"].includes(mode) && (
        <IdentityCardModal
          key={mode}
          member={member}
          board={mode === "board" ? board : undefined}
          profile={profile}
          unit="MABES"
          onClose={() => M("")}
        />
      )}
      {["bulk", "bulkboard"].includes(mode) && (
        <BulkIdentityModal
          key={mode}
          records={rows}
          kind={mode === "bulk" ? "member" : "board"}
          profile={profile}
          onClose={() => M("")}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Harness />);
