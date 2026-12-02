"use client";
// Squad sheets for owners and captains. Libraries load only when someone clicks export.
import type { AppState, Player, Team } from "./types";
import { fmtDate, pts } from "./format";

const safeName = (s: string) => s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "team";

function squadOf(state: AppState, teamId: string): Player[] {
  return state.players.filter((p) => p.status === "sold" && p.teamId === teamId).sort((a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? ""));
}
const leaders = (sq: Player[]) => ({
  captain: sq.find((p) => p.leadership === "Captain")?.name ?? "-",
  vice: sq.find((p) => p.leadership === "Vice-Captain")?.name ?? "-",
});

function download(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Excel ---------- */
export async function exportExcel(state: AppState, teams: Team[]) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "GavelXI";
  const navy = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF0D2B5E" } };

  if (teams.length > 1) {
    const ws = wb.addWorksheet("Summary");
    ws.addRow([state.settings.title]).font = { bold: true, size: 14 };
    ws.addRow([]);
    const h = ws.addRow(["Team", "Owner", "Mentor", "Players", "Spent", "Remaining"]);
    h.eachCell((c) => { c.fill = navy; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; });
    teams.forEach((t) => ws.addRow([t.name, t.ownerName || "-", t.mentorName || "-", t.squadCount, t.spent, t.remaining]));
    ws.columns = [{ width: 24 }, { width: 20 }, { width: 20 }, { width: 10 }, { width: 12 }, { width: 12 }];
  }

  const used = new Set<string>(["Summary"]);
  for (const t of teams) {
    let title = t.name.replace(/[[\]:*?/\\]/g, "").slice(0, 31) || "Team";
    for (let i = 2; used.has(title); i++) title = `${title.slice(0, 28)} ${i}`;
    used.add(title);
    const ws = wb.addWorksheet(title);
    const sq = squadOf(state, t.id);
    const l = leaders(sq);
    ws.addRow([state.settings.title]).font = { bold: true, size: 14 };
    ws.addRow([t.name]).font = { bold: true, size: 12 };
    ws.addRow([]);
    [["Team owner", t.ownerName || "-"], ["Mentor", t.mentorName || "-"], ["Captain", l.captain], ["Vice-captain", l.vice],
     ["Purse", state.settings.purse], ["Spent", t.spent], ["Remaining points", t.remaining], ["Exported", fmtDate(new Date().toISOString())]]
      .forEach((r) => { const row = ws.addRow(r); row.getCell(1).font = { bold: true }; });
    ws.addRow([]);
    const h = ws.addRow(["#", "Player", "Category", "Leadership", "Base points", "Bought for"]);
    h.eachCell((c) => { c.fill = navy; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; });
    sq.forEach((p, i) => ws.addRow([i + 1, p.name, p.category, p.leadership ?? "", p.basePrice, p.soldPrice]));
    ws.columns = [{ width: 16 }, { width: 26 }, { width: 16 }, { width: 14 }, { width: 12 }, { width: 12 }];
  }

  const buf = await wb.xlsx.writeBuffer();
  const name = teams.length === 1 ? `${safeName(teams[0].name)}-squad.xlsx` : `${safeName(state.settings.title)}-all-teams.xlsx`;
  download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
}

/* ---------- PDF ---------- */
async function logoData(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob); });
  } catch {
    return null;
  }
}

export async function exportPdf(state: AppState, teams: Team[]) {
  const { jsPDF } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  for (const [i, t] of teams.entries()) {
    if (i) doc.addPage();
    const sq = squadOf(state, t.id);
    const l = leaders(sq);
    doc.setFillColor(13, 43, 94);
    doc.rect(0, 0, W, 96, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(state.settings.title, 40, 32);
    doc.setFont("helvetica", "bold"); doc.setFontSize(24); doc.text(t.name, 40, 64);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(`Exported ${fmtDate(new Date().toISOString())}`, 40, 82);
    const logo = await logoData(t.logoUrl);
    if (logo) { try { doc.addImage(logo, "PNG", W - 100, 18, 60, 60); } catch { /* skip a bad logo */ } }

    doc.setTextColor(15, 27, 51); doc.setFontSize(11);
    [["Team owner", t.ownerName || "-"], ["Mentor", t.mentorName || "-"], ["Captain", l.captain], ["Vice-captain", l.vice]].forEach((r, k) => {
      doc.setFont("helvetica", "bold"); doc.text(r[0], 40, 124 + k * 18);
      doc.setFont("helvetica", "normal"); doc.text(String(r[1]), 130, 124 + k * 18);
    });
    const box = (x: number, label: string, val: string) => {
      doc.setDrawColor(217, 224, 236); doc.roundedRect(x, 200, 150, 52, 6, 6);
      doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(90, 103, 129); doc.text(label, x + 10, 216);
      doc.setFontSize(16); doc.setTextColor(15, 27, 51); doc.setFont("helvetica", "bold"); doc.text(val, x + 10, 242);
    };
    box(40, "Purse", pts(state.settings.purse)); box(202, "Spent", pts(t.spent)); box(364, "Remaining points", pts(t.remaining));

    autoTable(doc, {
      startY: 272,
      head: [["#", "Player", "Category", "Leadership", "Base", "Bought for"]],
      body: sq.map((p, k) => [k + 1, p.name, p.category, p.leadership ?? "", pts(p.basePrice), pts(p.soldPrice)]),
      headStyles: { fillColor: [13, 43, 94] }, alternateRowStyles: { fillColor: [244, 246, 251] },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: { 0: { cellWidth: 28 }, 4: { halign: "right" }, 5: { halign: "right", fontStyle: "bold" } },
      margin: { left: 40, right: 40 },
    });
    if (!sq.length) { doc.setFontSize(11); doc.setTextColor(90, 103, 129); doc.setFont("helvetica", "normal"); doc.text("No players bought yet.", 40, 320); }
  }
  const name = teams.length === 1 ? `${safeName(teams[0].name)}-squad.pdf` : `${safeName(state.settings.title)}-all-teams.pdf`;
  download(doc.output("blob"), name);
}
