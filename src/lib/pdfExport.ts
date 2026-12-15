import { csvCell } from "@/lib/utils";
/**
 * Helper PDF universel : convertit un HTML en PDF téléchargé.
 * Réutilise la même stratégie que BulletinModal (jspdf + html2canvas via Blob).
 */
export async function exportHtmlToPdf(html: string, filename: string, opts?: { orientation?: "portrait" | "landscape"; paginerParBlocs?: boolean }) {
  if (opts?.paginerParBlocs) return exportBlocsToPdf(html, filename);
  const { default: jsPDF } = await import("jspdf");
  const { default: html2canvas } = await import("html2canvas");

  const container = document.createElement("div");
  container.innerHTML = html;
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  container.style.width = "794px";
  container.style.background = "#ffffff";
  document.body.appendChild(container);

  const pageEl = (container.querySelector(".page") as HTMLElement) || container;

  try {
    const canvas = await html2canvas(pageEl, {
      scale: 2,
      useCORS: true,
      logging: false,
      width: 794,
      windowWidth: 794,
      backgroundColor: "#ffffff",
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    const orientation = opts?.orientation ?? "portrait";
    const pdf = new jsPDF({ orientation, unit: "mm", format: "a4" });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const imgH = (canvas.height * pdfW) / canvas.width;

    if (imgH <= pdfH) {
      pdf.addImage(imgData, "JPEG", 0, 0, pdfW, imgH);
    } else {
      // Multi-page : on découpe l'image en tranches
      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(imgData, "JPEG", 0, position, pdfW, imgH);
      heightLeft -= pdfH;
      while (heightLeft > 0) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, pdfW, imgH);
        heightLeft -= pdfH;
      }
    }

    const blob = pdf.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    document.body.removeChild(container);
  }
}

/** Export tableau de données en CSV compatible Excel (séparateur ;, BOM UTF-8) */
export function exportRowsToCsv(rows: (string | number)[][], filename: string) {
  const csv = rows
    .map((r) => r.map(csvCell).join(";"))
    .join("\n");
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * PDF multi-pages pour les documents longs (contrats) : chaque `.page` du HTML commence sur une nouvelle page
 * et la coupure se fait toujours entre deux blocs `.blk`, jamais au milieu d'un paragraphe.
 */
export async function exportBlocsToPdf(html: string, filename: string) {
  const { default: jsPDF } = await import("jspdf");
  const { default: html2canvas } = await import("html2canvas");
  const container = document.createElement("div");
  container.innerHTML = html;
  container.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;";
  document.body.appendChild(container);
  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const marge = 15; // mm, haut et bas
    const scale = 2;
    const pages = Array.from(container.querySelectorAll<HTMLElement>(".page"));
    let premiere = true;
    for (const el of pages) {
      const canvas = await html2canvas(el, { scale, useCORS: true, logging: false, backgroundColor: "#ffffff" });
      const top0 = el.getBoundingClientRect().top;
      const fins = Array.from(el.querySelectorAll<HTMLElement>(".blk")).map((b) => (b.getBoundingClientRect().bottom - top0) * scale);
      const pxParMm = canvas.width / pdfW;;
      const hauteurUtile = (pdfH - 2 * marge) * pxParMm;
      let y = 0;
      while (y < canvas.height - 1) {
        let fin = Math.min(y + hauteurUtile, canvas.height);
        if (fin < canvas.height) {
          const candidats = fins.filter((b) => b > y + 40 && b <= fin);
          // +14 px : html2canvas dessine le texte légèrement plus bas que la mise en page (marge de 18 px entre blocs)
          if (candidats.length) fin = Math.min(Math.max(...candidats) + 14, y + hauteurUtile);
        }
        const tranche = document.createElement("canvas");
        tranche.width = canvas.width;
        tranche.height = Math.max(1, Math.round(fin - y));
        const ctx = tranche.getContext("2d");
        if (!ctx) throw new Error("Canvas indisponible");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, tranche.width, tranche.height);
        ctx.drawImage(canvas, 0, y, canvas.width, tranche.height, 0, 0, canvas.width, tranche.height);
        if (!premiere) pdf.addPage();
        premiere = false;
        pdf.addImage(tranche.toDataURL("image/jpeg", 0.92), "JPEG", 0, marge, pdfW, tranche.height / pxParMm);
        y = fin;
      }
    }
    const blob = pdf.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    document.body.removeChild(container);
  }
}
