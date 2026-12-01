import { COLONIAS_GEO, MER_KM, MER_VIEW } from '../data/colonias.js';
import { BGS, C, FGS, LEVELS } from '../theme.js';

// Ajustes de etiqueta para zonas pequeñas o muy juntas.
const LABEL = {};

// Parte nombres largos en dos renglones.
function lines(name) {
  if (name.length <= 12) return [name];
  const w = name.split(' ');
  const mid = Math.ceil(w.length / 2);
  return [w.slice(0, mid).join(' '), w.slice(mid).join(' ')];
}

// Mapa de Mérida: las 20 colonias vigiladas como zonas aproximadas, coloreadas por nivel de riesgo.
export default function MapaMerida({ cols, selected, onPick, layers = {} }) {
  const byId = Object.fromEntries(cols.map((c) => [c.id, c]));
  const ids = Object.keys(COLONIAS_GEO).filter((id) => byId[id]);
  const W = MER_VIEW.width;
  const H = MER_VIEW.height;
  const bar = 2 * MER_KM; // 2 km
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label="Mapa de Mérida con el riesgo de brote de las 20 colonias vigiladas"
      style={{ width: '100%', height: 'auto', maxHeight: 680, display: 'block', background: '#F1F4F2', borderRadius: 8 }}
    >
      {ids.map((id) => {
        const c = byId[id];
        return (
          <path
            key={id}
            d={COLONIAS_GEO[id].d}
            fill={BGS[c.l]}
            stroke="#FFFFFF"
            strokeWidth={2}
            strokeLinejoin="round"
            role="button"
            tabIndex={0}
            aria-label={`${c.name}: riesgo ${LEVELS[c.l]}, ${c.pH}% de probabilidad de brote`}
            onClick={() => onPick(id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(id)}
            style={{ cursor: 'pointer', outline: 'none' }}
          >
            <title>{`${c.name} · ${c.pH}% · riesgo ${LEVELS[c.l]}`}</title>
          </path>
        );
      })}
      {/* Borde punteado en todas las zonas */}
      {ids.filter((id) => id !== selected).map((id) => (
        <path key={`b-${id}`} d={COLONIAS_GEO[id].d} fill="none" stroke="rgba(23,33,31,0.55)" strokeWidth="2" strokeDasharray="6 5" strokeLinejoin="round" pointerEvents="none" />
      ))}
      {COLONIAS_GEO[selected] && byId[selected] && (
        <path d={COLONIAS_GEO[selected].d} fill="none" stroke={C.teal} strokeWidth={4.5} strokeLinejoin="round" pointerEvents="none" />
      )}
      {ids.map((id) => {
        const c = byId[id];
        const g = COLONIAS_GEO[id];
        const off = LABEL[id] || { dx: 0, dy: 0 };
        const x = g.cx + off.dx;
        const ls = lines(c.name);
        const extra = [
          layers.ovi && `${c.eggs} huevos/trampa`,
          layers.crd && `${c.crd} criaderos`,
          layers.rain && `${c.rain} mm`,
        ].filter(Boolean);
        const y = g.cy + off.dy - (ls.length - 1 + extra.length) * 8;
        const dark = FGS[c.l] === '#FFFFFF';
        return (
          <text
            key={`t-${id}`}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize="16"
            fontWeight={id === selected ? 700 : 600}
            fill={dark ? '#FFFFFF' : C.ink}
            paintOrder="stroke"
            stroke={dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)'}
            strokeWidth="4"
            strokeLinejoin="round"
            pointerEvents="none"
          >
            {ls.map((t, i) => (
              <tspan key={i} x={x} dy={i === 0 ? '-0.2em' : '1.1em'}>{t}</tspan>
            ))}
            <tspan x={x} dy="1.15em">{c.pH}%</tspan>
            {extra.map((t, i) => (
              <tspan key={`e${i}`} x={x} dy="1.15em" fontSize="13" fontWeight="500">{t}</tspan>
            ))}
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
      <text x={W - 16} y={H - 14} textAnchor="end" fontSize="14" fill="#6C8A93">
        Zonas aproximadas alrededor de cada colonia, no son límites oficiales
      </text>
    </svg>
  );
}
