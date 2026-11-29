import "server-only";
import nodemailer from "nodemailer";
import { createClient } from "@supabase/supabase-js";
import {
  coutMensuel,
  formaterFcfa,
  formaterGo,
  GRATUIT_GO,
} from "@/lib/stockage-regles";

/**
 * Emails aux admins (nouveau travail, modification).
 * Envoi par SMTP : un compte Gmail du club avec un « mot de passe d'application » suffit
 * (gratuit, environ 500 emails par jour). Variables dans .env.local :
 *   SMTP_HOST=smtp.gmail.com  SMTP_PORT=465  SMTP_USER=...  SMTP_PASS=...  EMAIL_EXPEDITEUR=...
 * Tant que ces variables ne sont pas remplies, rien n'est envoyé (le site marche quand même).
 */

export function emailConfigure() {
  return !!(
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  );
}

function transport() {
  const port = Number(process.env.SMTP_PORT?.trim()) || 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER?.trim(),
      pass: process.env.SMTP_PASS?.trim(),
    },
  });
}

function clientService() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

function urlSite() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "http://localhost:3000"
  ).replace(/\/$/, "");
}

function echapper(t: string) {
  return t.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

function gabarit(
  titre: string,
  lignes: string[],
  bouton: { texte: string; lien: string },
) {
  const corps = lignes
    .map((l) => `<p style="margin:0 0 12px;color:#333">${l}</p>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:560px;margin:24px auto;background:#fff;border:1px solid #e5e5e5">
    <div style="padding:20px 28px;border-bottom:1px solid #e5e5e5;font-size:13px;letter-spacing:3px;font-weight:bold">COMMUNAUTÉ D'ARCHITECTURE <span style="color:#888;font-weight:normal">UAM</span></div>
    <div style="padding:28px">
      <h1 style="margin:0 0 16px;font-size:20px;color:#111">${titre}</h1>
      ${corps}
      <a href="${bouton.lien}" style="display:inline-block;margin-top:8px;background:#111;color:#fff;text-decoration:none;padding:12px 20px;font-size:14px">${bouton.texte}</a>
    </div>
    <div style="padding:16px 28px;border-top:1px solid #e5e5e5;color:#999;font-size:12px">Email automatique envoyé aux admins de la communauté.</div>
  </div></body></html>`;
}

async function emailsAdmins(sauf?: string) {
  const { data } = await clientService()
    .from("profiles")
    .select("id, email")
    .eq("role", "admin")
    .eq("statut", "actif");
  return (data ?? [])
    .filter((a) => a.id !== sauf)
    .map((a) => a.email as string);
}

async function envoyer(
  destinataires: string[],
  sujet: string,
  html: string,
  texte: string,
) {
  if (!emailConfigure()) {
    console.info(`[email] non configuré, pas d'envoi : « ${sujet} »`);
    return;
  }
  if (destinataires.length === 0) return;
  try {
    await transport().sendMail({
      from: `"Communauté d'Architecture UAM" <${process.env.EMAIL_EXPEDITEUR?.trim() ?? process.env.SMTP_USER?.trim()}>`,
      bcc: destinataires, // les admins ne voient pas les adresses des autres
      subject: sujet,
      html,
      text: texte,
    });
  } catch (e) {
    console.error("[email] échec d'envoi", e);
  }
}

/** Un membre vient de proposer un travail. */
export async function prevenirNouveauTravail(t: {
  id: string;
  titre: string;
  auteur: string;
  auteurId: string;
}) {
  const lien = `${urlSite()}/admin/validation`;
  await envoyer(
    await emailsAdmins(t.auteurId),
    `Nouveau travail à valider : ${t.titre}`,
    gabarit(
      "Nouveau travail à valider",
      [
        `<strong>${echapper(t.auteur)}</strong> vient de proposer « ${echapper(t.titre)} ».`,
        "Il attend ta validation avant d'apparaître dans les archives.",
      ],
      { texte: "Ouvrir la file de validation", lien },
    ),
    `${t.auteur} vient de proposer « ${t.titre} ». À valider : ${lien}`,
  );
}

/**
 * L'auteur a modifié un travail. Pour ne pas inonder les admins, un seul email
 * par travail et par heure (on regarde le journal).
 */
export async function prevenirModification(t: {
  id: string;
  auteurId: string;
  quoi: string;
}) {
  const db = clientService();
  const depuis = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db
    .from("journal")
    .select("id", { count: "exact", head: true })
    .eq("travail_id", t.id)
    .in("action", [
      "travail_modifie",
      "fichier_ajoute",
      "fichier_remplace",
      "version_restauree",
      "fichier_supprime",
      "fichier_restaure",
    ])
    .gte("cree_le", depuis);
  if ((count ?? 0) > 1) return; // une modification récente a déjà déclenché un email

  const { data: travail } = await db
    .from("travaux")
    .select("titre, auteur_nom, statut")
    .eq("id", t.id)
    .maybeSingle();
  if (!travail) return;
  const lien = `${urlSite()}/travaux/${t.id}`;
  await envoyer(
    await emailsAdmins(t.auteurId),
    `Travail modifié : ${travail.titre}`,
    gabarit(
      "Un travail a été modifié",
      [
        `<strong>${echapper(travail.auteur_nom as string)}</strong> a modifié « ${echapper(travail.titre as string)} » : ${echapper(t.quoi)}.`,
        travail.statut === "valide"
          ? "Le travail est déjà publié : la modification est visible tout de suite. Vérifie-la, tu peux revenir à la version précédente d'un fichier."
          : "Les autres modifications de la prochaine heure ne déclencheront pas de nouvel email.",
      ],
      { texte: "Voir le travail", lien },
    ),
    `${travail.auteur_nom} a modifié « ${travail.titre} » (${t.quoi}). ${lien}`,
  );
}

/** L'espace occupé dans Backblaze vient de franchir un palier (8 Go, 10 Go, 25 Go…). */
export async function prevenirStockage(palierGo: number, octets: number) {
  const lien = `${urlSite()}/admin/stockage`;
  const cout = coutMensuel(octets);
  const lignes =
    palierGo < GRATUIT_GO
      ? [
          `Le stockage du site atteint <strong>${formaterGo(octets)}</strong>, sur ${GRATUIT_GO} Go gratuits chez Backblaze.`,
          "Au-delà, Backblaze facture quelques centaines de francs par mois. Vérifie qu'une carte est bien enregistrée dans Backblaze (Billing) : sans carte, les envois seront bloqués à 10 Go.",
        ]
      : [
          `Le stockage du site vient de dépasser <strong>${palierGo} Go</strong> (${formaterGo(octets)} utilisés).`,
          `Coût estimé : ${cout.usd.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $ par mois (${formaterFcfa(cout.fcfa)}).`,
          "Tu peux voir quels travaux prennent le plus de place dans l'espace admin.",
        ];
  await envoyer(
    await emailsAdmins(),
    `Stockage : ${palierGo < GRATUIT_GO ? `${formaterGo(octets)} sur ${GRATUIT_GO} Go gratuits` : `plus de ${palierGo} Go`}`,
    gabarit("Stockage Backblaze", lignes, {
      texte: "Voir le tableau du stockage",
      lien,
    }),
    `${lignes.map((l) => l.replace(/<[^>]+>/g, "")).join(" ")} ${lien}`,
  );
}

/** Quelqu'un a écrit via le formulaire de contact. */
export async function prevenirMessageContact(m: {
  nom: string;
  email: string;
  objet: string;
  message: string;
}) {
  const lien = `${urlSite()}/admin/messages`;
  const extrait = m.message.length > 600 ? `${m.message.slice(0, 600)}…` : m.message;
  await envoyer(
    await emailsAdmins(),
    `Nouveau message : ${m.objet}`,
    gabarit(
      "Nouveau message depuis la page Contact",
      [
        `<strong>${echapper(m.nom)}</strong> (${echapper(m.email)}) a écrit :`,
        `<em>${echapper(m.objet)}</em>`,
        echapper(extrait).replace(/\n/g, "<br>"),
        "Pour répondre, écris directement à son adresse e-mail.",
      ],
      { texte: "Voir les messages", lien },
    ),
    `${m.nom} (${m.email}) a écrit : ${m.objet}\n\n${extrait}\n\n${lien}`,
  );
}
