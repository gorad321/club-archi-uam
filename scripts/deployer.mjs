/**
 * Mise en ligne sur Vercel, en une commande :  npm run deployer
 * (une seule fois avant : npx vercel login)
 *
 * 1. crée/relie le projet Vercel « clubarchi-uam » (adresse clubarchi-uam.vercel.app)
 * 2. copie les variables de .env.local vers Vercel (production), sans les afficher
 *    - NEXT_PUBLIC_SITE_URL est remplacée par l'adresse en ligne
 *    - CRON_SECRET (tâche de nuit) est créé automatiquement s'il manque
 * 3. autorise l'adresse en ligne dans Backblaze (CORS) pour les envois de fichiers
 * 4. construit et publie le site
 * Les valeurs passent par l'entrée standard des commandes Vercel : elles n'apparaissent
 * ni à l'écran, ni dans l'historique.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const PROJET = "clubarchi-uam";
const URL_SITE = `https://${PROJET}.vercel.app`;
const NON_COPIEES = new Set([
  "NEXT_PUBLIC_SITE_URL",
  "B2_ADMIN_KEY_ID",
  "B2_ADMIN_APPLICATION_KEY",
  "B2_CORS_ORIGINS",
]);

function vercel(args, { entree, silencieux = false } = {}) {
  const r = spawnSync("npx", ["--yes", "vercel@latest", ...args], {
    input: entree,
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: [entree === undefined ? "inherit" : "pipe", "pipe", "pipe"],
  });
  if (!silencieux && r.status !== 0) {
    process.stderr.write(r.stderr || r.stdout || "");
  }
  return r;
}

function etape(n, texte) {
  console.log(`\n[${n}/4] ${texte}`);
}

// --- Lecture de .env.local (sans rien afficher) --------------------------
if (!existsSync(".env.local")) {
  console.error("✗ .env.local introuvable : lance cette commande dans le dossier du projet.");
  process.exit(1);
}
const variables = {};
for (const ligne of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (!m) continue;
  let v = m[2];
  if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
  if (v) variables[m[1]] = v;
}
for (const obligatoire of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "B2_KEY_ID",
  "B2_APPLICATION_KEY",
  "B2_BUCKET",
  "B2_REGION",
  "B2_ENDPOINT",
]) {
  if (!variables[obligatoire]) {
    console.error(`✗ ${obligatoire} manque dans .env.local`);
    process.exit(1);
  }
}

// --- Connexion -----------------------------------------------------------
const qui = vercel(["whoami"], { entree: "", silencieux: true });
if (qui.status !== 0) {
  console.error("✗ Tu n'es pas connecté à Vercel. Lance d'abord :  npx vercel login");
  process.exit(1);
}
console.log(`Connecté à Vercel : ${qui.stdout.trim().split(/\r?\n/).pop()}`);

// --- 1. Projet -----------------------------------------------------------
etape(1, `Projet Vercel « ${PROJET} »`);
vercel(["project", "add", PROJET], { entree: "", silencieux: true }); // déjà créé : sans effet
const lien = vercel(["link", "--yes", "--project", PROJET], { entree: "" });
if (lien.status !== 0) {
  console.error("✗ Impossible de relier le dossier au projet Vercel.");
  process.exit(1);
}
console.log("✓ Dossier relié au projet");

// --- 2. Variables ----------------------------------------------------------
etape(2, "Variables d'environnement (valeurs non affichées)");
const aEnvoyer = Object.entries(variables).filter(([k]) => !NON_COPIEES.has(k));
aEnvoyer.push(["NEXT_PUBLIC_SITE_URL", URL_SITE]);
if (!variables.CRON_SECRET)
  aEnvoyer.push(["CRON_SECRET", randomBytes(32).toString("hex")]);
let erreurs = 0;
for (const [nom, valeur] of aEnvoyer) {
  const r = vercel(
    ["env", "add", nom, "--environment", "production", "--force", "--yes"],
    { entree: valeur, silencieux: true },
  );
  if (r.status === 0) console.log(`  ✓ ${nom}`);
  else {
    erreurs++;
    console.log(`  ✗ ${nom} : ${(r.stderr || r.stdout).trim().split(/\r?\n/).pop()}`);
  }
}
if (erreurs) {
  console.error("✗ Certaines variables n'ont pas pu être envoyées : arrêt.");
  process.exit(1);
}

// --- 3. Backblaze ----------------------------------------------------------
etape(3, "Autorisation de l'adresse en ligne dans Backblaze (CORS)");
const cors = spawnSync(
  process.execPath,
  ["--env-file=.env.local", "scripts/configurer-cors.mjs"],
  {
    stdio: "inherit",
    env: { ...process.env, B2_CORS_ORIGINS: URL_SITE },
  },
);
if (cors.status !== 0)
  console.log("⚠ CORS non appliqué : les envois de fichiers échoueront en ligne tant que ce n'est pas réglé.");

// --- 4. Publication ----------------------------------------------------------
etape(4, "Construction et publication (2 à 4 minutes)");
const deploiement = spawnSync(
  "npx",
  ["--yes", "vercel@latest", "deploy", "--prod", "--yes"],
  { stdio: "inherit", shell: process.platform === "win32" },
);
if (deploiement.status !== 0) {
  console.error("✗ La publication a échoué (voir les messages ci-dessus).");
  process.exit(1);
}
console.log(`\n✓ Site en ligne : ${URL_SITE}`);
