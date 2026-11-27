import type { Metadata } from "next";
import { CarteFormulaire } from "@/components/ui";
import { FormulaireInscription } from "./FormulaireInscription";

export const metadata: Metadata = { title: "Inscription" };

export default function PageInscription() {
  return (
    <CarteFormulaire
      titre="Créer un compte"
      sousTitre="Rejoins la plateforme du Club Architecture UAM."
    >
      <FormulaireInscription />
    </CarteFormulaire>
  );
}
