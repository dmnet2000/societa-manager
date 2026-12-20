import { revalidatePath } from "next/cache";

// Rivalida le due pagine di una Categoria che mostrano i risultati delle
// Partite del torneo: risultati/ (girone) e tabellone/ (semifinali/finali).
export function rivalidaPagineRisultato(edizioneTorneoId: string, categoriaTorneoId: string): void {
  revalidatePath(`/app/torneo/${edizioneTorneoId}/${categoriaTorneoId}/risultati`);
  revalidatePath(`/app/torneo/${edizioneTorneoId}/${categoriaTorneoId}/tabellone`);
}
