import dynamic from "next/dynamic";

const CoastPbr = dynamic(() => import("./CoastPbr").then((mod) => mod.CoastPbr), { ssr: false });

export function CoastArt() {
  return <CoastPbr />;
}

export function CoastMap() {
  return (
    <svg className="map" viewBox="0 0 360 220" role="img" aria-label="Illustrated Philippine coast">
      <rect width="360" height="220" fill="#0e2a40" />
      <circle cx="300" cy="36" r="14" fill="#f3e6cf" />
      <circle cx="48" cy="28" r="1.4" fill="#f7f1e6" />
      <circle cx="78" cy="46" r="1.1" fill="#f7f1e6" />
      <circle cx="120" cy="22" r="1.2" fill="#f7f1e6" />
      <path d="M0 150 C60 130, 90 170, 150 148 S250 120, 360 150 V220 H0 Z" fill="#1a6f8a" />
      <path d="M0 168 C70 150, 110 186, 180 166 S280 150, 360 172 V220 H0 Z" fill="#7dbaa6" opacity="0.85" />
      <path d="M0 190 C80 176, 140 204, 220 188 S310 176, 360 194 V220 H0 Z" fill="#e6d3b0" />
      <path d="M168 78 c8 18 6 34-2 48 c18-8 28-6 40 4 c-6-22 2-40 16-52 c-20 2-36-2-54 0z" fill="#d7c4a3" />
      <path d="M214 96 c10 8 12 22 4 34 c14-4 24 2 30 12 c-2-20 8-34 20-40 c-18-4-36-8-54-6z" fill="#cbb892" />
      <ellipse cx="70" cy="176" rx="10" ry="6" fill="#f4efe4" />
      <path d="M250 168 l6 10 h-12 z" fill="#e08a74" />
      <circle cx="292" cy="158" r="7" fill="none" stroke="#f7f1e6" strokeWidth="1.5" />
      <path d="M40 186 q8-10 16 0" fill="none" stroke="#e08a74" strokeWidth="2" />
    </svg>
  );
}

export function SeaScene({ restored }: { restored: boolean }) {
  return (
    <div className="scene">
      <CoastPbr restored={restored} />
    </div>
  );
}
