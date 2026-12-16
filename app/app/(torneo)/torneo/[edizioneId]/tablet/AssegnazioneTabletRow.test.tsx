import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Story 5.7: cosa mostra la riga di una gara chiusa a proposito del PDF.
vi.mock("../../actions", () => ({
  assegnaTabletPartitaTorneoAction: vi.fn(),
  scaricaRefertoPdfAction: vi.fn(),
}));
vi.mock("./SegnaRegistrataAManoForm", () => ({ SegnaRegistrataAManoForm: () => null }));

const { AssegnazioneTabletRow } = await import("./AssegnazioneTabletRow");

function disegna(pdf: boolean, pdfCancellato: boolean) {
  return renderToStaticMarkup(
    createElement(AssegnazioneTabletRow, {
      tablet: [],
      gara: {
        id: "g-1",
        edizioneTorneoId: "e-1",
        numero: 7,
        categoria: "U14",
        casa: "Alfa",
        ospite: "Beta",
        slot: null,
        tablet: null,
        epoca: 1,
        chiusura: "REGISTRATA",
        motivo: null,
        pdf,
        pdfCancellato,
        respinto: null,
        hrefForm: "/x",
      },
    })
  );
}

describe("AssegnazioneTabletRow, PDF del referto (story 5.7)", () => {
  it.each([
    ["PDF archiviato", true, false, "Scarica il PDF"],
    ["PDF non ancora arrivato", false, false, "PDF non ancora arrivato"],
    ["dati cancellati", false, true, "PDF cancellato"],
    ["dati cancellati con una riga rimasta", true, true, "PDF cancellato"],
  ])("%s", (_caso, pdf, cancellato, atteso) => {
    const html = disegna(pdf, cancellato);
    expect(html).toContain(atteso);
    for (const altro of ["Scarica il PDF", "PDF non ancora arrivato", "PDF cancellato"].filter((t) => t !== atteso)) {
      expect(html).not.toContain(altro);
    }
  });
});
