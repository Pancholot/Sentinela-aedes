import { AVENIDAS, COLONIAS_GEO, MER_KM, MER_VIEW, VIAS_PRINCIPALES } from '../data/colonias.js';
import { BGS, C, FGS, LEVELS } from '../theme.js';

// Desplazamiento de etiquetas donde las colonias quedan muy juntas.
const LABEL = {
  americas: { dx: 0, dy: -16 },
  dzitya: { dx: -14, dy: 18 },
  brisas: { dx: -40, dy: -14 },
  poligono: { dx: 34, dy: 14 },
  zapata: { dx: -34, dy: 10 },
  tecoh: { dx: 22, dy: 12 },
  castilla: { dx: 0, dy: -4 },
};

// Parte nombres largos en dos renglones.
function lines(name) {
  if (name.length <= 12) return [name];
  const w = name.split(' ');
  const mid = Math.ceil(w.length / 2);
  return [w.slice(0, mid).join(' '), w.slice(mid).join(' ')];
}

// Mapa de Mérida: las 20 colonias vigiladas, coloreadas por nivel de riesgo, sobre el Periférico y las
// avenidas principales. Límites reales de OpenStreetMap donde existen; donde OSM no tiene el límite, zona
// aproximada (borde de puntos) formada por las manzanas reales alrededor de un punto real de la colonia.
export default function MapaMerida({ cols, selected, onPick, layers = {} }) {
  const byId = Object.fromEntries(cols.map((c) => [c.id, c]));
  const ids = Object.keys(COLONIAS_GEO).filter((id) => byId[id]);
  const W = MER_VIEW.width;
  const H = MER_VIEW.height;
  const bar = 2 * MER_KM; // 2 km
  const capas = (c) =>
    [layers.ovi && `${c.eggs} huevos/trampa`, layers.crd && `${c.crd} criaderos`, layers.rain && `${c.rain} mm en 14 días`].filter(Boolean);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label="Mapa de Mérida con el riesgo de brote de las 20 colonias vigiladas"
      style={{ width: '100%', height: 'auto', maxHeight: 'min(680px, calc(100vh - 210px))', minHeight: 'min(360px, 84vw)', display: 'block', background: '#F1F4F2', borderRadius: 8 }}
    >
      {/* Vialidades de referencia */}
      <path d={AVENIDAS} fill="none" stroke="#D3DBD8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
      <path d={VIAS_PRINCIPALES} fill="none" stroke="#B9C6C2" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
      {ids.map((id) => {
        const c = byId[id];
        const real = COLONIAS_GEO[id].src === 'osm';
        const extra = capas(c);
        return (
          <path
            key={id}
            d={COLONIAS_GEO[id].d}
            fillRule="evenodd"
            fill={BGS[c.l]}
            stroke="#FFFFFF"
            strokeWidth={1.5}
            strokeLinejoin="round"
            role="button"
            tabIndex={0}
            aria-label={`${c.name}: riesgo ${LEVELS[c.l]}, ${c.pH}% de probabilidad de brote${extra.length ? `, ${extra.join(', ')}` : ''}${real ? '' : ', zona aproximada'}`}
            onClick={() => onPick(id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(id)}
            style={{ cursor: 'pointer', outline: 'none' }}
          >
            <title>{[`${c.name} · ${c.pH}% · riesgo ${LEVELS[c.l]}`, ...extra, real ? 'Límite real (OpenStreetMap)' : 'Zona aproximada'].join('\n')}</title>
          </path>
        );
      })}
      {/* Borde: guiones = límite real de OSM; puntos = zona aproximada */}
      {ids.filter((id) => id !== selected).map((id) => {
        const real = COLONIAS_GEO[id].src === 'osm';
        return (
          <path
            key={`b-${id}`}
            d={COLONIAS_GEO[id].d}
            fill="none"
            stroke="rgba(23,33,31,0.55)"
            strokeWidth={real ? 1.8 : 2.4}
            strokeDasharray={real ? '5 4' : '0.1 4.5'}
            strokeLinecap={real ? 'butt' : 'round'}
            strokeLinejoin="round"
            pointerEvents="none"
          />
        );
      })}
      {COLONIAS_GEO[selected] && byId[selected] && (
        <path d={COLONIAS_GEO[selected].d} fill="none" stroke={C.teal} strokeWidth={4.5} strokeLinejoin="round" pointerEvents="none" />
      )}
      {ids.map((id) => {
        const c = byId[id];
        const g = COLONIAS_GEO[id];
        const off = LABEL[id] || { dx: 0, dy: 0 };
        const x = g.cx + off.dx;
        const ls = lines(c.name);
        const y = g.cy + off.dy - (ls.length - 1) * 7;
        const sel = id === selected;
        return (
          <text
            key={`t-${id}`}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize="14"
            fontWeight={sel ? 700 : 600}
            fill={C.ink}
            paintOrder="stroke"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="4"
            strokeLinejoin="round"
            pointerEvents="none"
          >
            {ls.map((t, i) => (
              <tspan key={i} x={x} dy={i === 0 ? '-0.2em' : '1.05em'}>{t}</tspan>
            ))}
            <tspan x={x} dy="1.1em" fill={FGS[c.l] === '#FFFFFF' ? '#8A2A0A' : C.ink}>{c.pH}%</tspan>
          </text>
        );
      })}
      {/* Norte y escala */}
      <g transform={`translate(${W - 50}, 50)`} fill="#6C8A93" aria-hidden="true">
        <path d="M0,-26 L10,8 L0,2 L-10,8 Z" />
        <text y="30" textAnchor="middle" fontSize="16" fontWeight="700">N</text>
      </g>
      <g transform={`translate(30, ${H - 30})`} aria-hidden="true">
        <rect x="0" y="-6" width={bar} height="6" fill="#6C8A93" />
        <text x={bar / 2} y="-12" textAnchor="middle" fontSize="14" fill="#6C8A93">2 km</text>
      </g>
      <text x={W - 16} y={H - 14} textAnchor="end" fontSize="13" fill="#6C8A93">
        Colonias, Periférico y avenidas: © colaboradores de OpenStreetMap (ODbL)
      </text>
    </svg>
  );
}
