"use client";

import { useState } from "react";

export type Point = { date: string; octets: number };

const GO = 1_000_000_000;
const L = 720;
const H = 220;
const M = { haut: 16, droite: 16, bas: 28, gauche: 52 };

function graduation(max: number) {
  // pas « rond » : 1, 2, 5 × 10^n, environ 4 graduations
  const brut = max / 4;
  const p = 10 ** Math.floor(Math.log10(brut || 1));
  const pas = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= brut) ?? p * 10;
  return { pas, haut: Math.ceil(max / pas) * pas || pas };
}

const libGo = (go: number) =>
  go === 0
    ? "0"
    : go >= 1
      ? `${go.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Go`
      : `${Math.round(go * 1000).toLocaleString("fr-FR")} Mo`;

const libDate = (d: string, long = false) =>
  new Date(d).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: long ? "long" : "short",
    ...(long ? { year: "numeric" } : {}),
  });

/** Espace occupé au fil des jours (une mesure par jour), avec la limite gratuite. */
export function GraphiqueStockage({
  points,
  gratuitGo,
}: {
  points: Point[];
  gratuitGo: number;
}) {
  const [survol, setSurvol] = useState<number | null>(null);
  if (points.length < 2)
    return (
      <p className="py-10 text-center text-sm text-neutral-500">
        Le graphique apparaîtra après quelques jours de mesures (une par nuit).
      </p>
    );

  const valeurs = points.map((p) => p.octets / GO);
  const maxDonnees = Math.max(...valeurs);
  // La limite gratuite n'est tracée que si elle reste lisible à côté des données
  const avecLimite = maxDonnees >= gratuitGo * 0.3;
  const { pas, haut } = graduation(
    Math.max(maxDonnees, avecLimite ? gratuitGo : 0) * 1.08,
  );
  const lx = L - M.gauche - M.droite;
  const ly = H - M.haut - M.bas;
  const x = (i: number) => M.gauche + (i / (points.length - 1)) * lx;
  const y = (go: number) => M.haut + ly - (go / haut) * ly;
  const ligne = valeurs
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join("");
  const aire = `${ligne}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const graduations = Array.from(
    { length: Math.round(haut / pas) + 1 },
    (_, k) => k * pas,
  );
  const reperes = [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${L} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Espace occupé, de ${libGo(valeurs[0])} à ${libGo(valeurs.at(-1)!)}`}
        onMouseLeave={() => setSurvol(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * L;
          const i = Math.round(((px - M.gauche) / lx) * (points.length - 1));
          setSurvol(Math.max(0, Math.min(points.length - 1, i)));
        }}
      >
        {graduations.map((g) => (
          <g key={g}>
            <line
              x1={M.gauche}
              x2={L - M.droite}
              y1={y(g)}
              y2={y(g)}
              stroke="#ececec"
            />
            <text
              x={M.gauche - 8}
              y={y(g) + 4}
              textAnchor="end"
              fontSize="11"
              fill="#737373"
            >
              {libGo(g)}
            </text>
          </g>
        ))}
        {reperes.map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            textAnchor={
              i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
            }
            fontSize="11"
            fill="#737373"
          >
            {libDate(points[i].date)}
          </text>
        ))}
        {avecLimite && (
          <g>
            <line
              x1={M.gauche}
              x2={L - M.droite}
              y1={y(gratuitGo)}
              y2={y(gratuitGo)}
              stroke="#a3a3a3"
              strokeDasharray="4 4"
            />
            <text
              x={L - M.droite}
              y={y(gratuitGo) - 6}
              textAnchor="end"
              fontSize="11"
              fill="#525252"
            >
              {gratuitGo} Go gratuits
            </text>
          </g>
        )}
        <path d={aire} fill="#171717" fillOpacity="0.06" />
        <path
          d={ligne}
          fill="none"
          stroke="#171717"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {survol !== null && (
          <g>
            <line
              x1={x(survol)}
              x2={x(survol)}
              y1={M.haut}
              y2={y(0)}
              stroke="#d4d4d4"
            />
            <circle
              cx={x(survol)}
              cy={y(valeurs[survol])}
              r="4.5"
              fill="#171717"
              stroke="#fff"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
      {survol !== null && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap bg-neutral-900 px-2.5 py-1.5 text-xs text-white"
          style={{ left: `${(x(survol) / L) * 100}%` }}
        >
          {libDate(points[survol].date, true)} · {libGo(valeurs[survol])}
        </div>
      )}
    </div>
  );
}
