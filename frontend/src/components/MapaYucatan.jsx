import { MUNICIPIOS_GEO } from '../data/municipios.js';
import { YUC_PATH, YUC_VIEW } from '../data/yucatan.js';
import { BGS, C, FGS, LEVELS } from '../theme.js';

// Ajustes de etiqueta para municipios pequeños o muy juntos.
const LABEL = {
  kanasin: { dx: 30, dy: 14 },
  cansahcab: { dx: 0, dy: -4 },
  progreso: { dx: 0, dy: -6 },
  hunucma: { dx: -6, dy: 0 },
  uman: { dx: -8, dy: 6 },
  merida: { dx: 4, dy: -6 },
};

// Mapa coroplético: los 21 municipios del piloto con sus límites reales,
// coloreados por nivel de riesgo, sobre el contorno del estado.
export default function MapaYucatan({ muns, selected, onPick }) {
  const byId = Object.fromEntries(muns.map((m) => [m.id, m]));
  const ids = Object.keys(MUNICIPIOS_GEO).filter((id) => byId[id]);
  return (
    <svg
      viewBox={`0 0 ${YUC_VIEW.width} ${YUC_VIEW.height}`}
      role="group"
      aria-label="Mapa de Yucatán con el riesgo de brote de los 21 municipios del piloto"
      style={{ width: '100%', height: 'auto', maxHeight: 'min(680px, calc(100vh - 240px))', minHeight: 'min(360px, 60vw)', display: 'block', background: '#EAF2F4', borderRadius: 8 }}
    >
      <defs>
        <pattern id="sin-iot" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="rgba(23,33,31,0.30)" strokeWidth="2.4" />
        </pattern>
      </defs>
      <path d={YUC_PATH} fill="#F7F8F7" stroke="#9FB3AF" strokeWidth="2" strokeLinejoin="round" />
      <text x="24" y="40" fontSize="22" fill="#6C8A93" fontStyle="italic">Golfo de México</text>
      {ids.map((id) => {
        const m = byId[id];
        const g = MUNICIPIOS_GEO[id];
        return (
          <path
            key={id}
            d={g.d}
            fillRule="evenodd"
            fill={BGS[m.l]}
            stroke="#FFFFFF"
            strokeWidth={1.6}
            strokeLinejoin="round"
            role="button"
            tabIndex={0}
            aria-label={`${m.name}: riesgo ${LEVELS[m.l]}, ${m.pH}% de probabilidad de brote${m.iot ? '' : ', sin ovitrampas IoT'}`}
            onClick={() => onPick(id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(id)}
            style={{ cursor: 'pointer', outline: 'none' }}
          >
            <title>{`${m.name} · ${m.pH}% · riesgo ${LEVELS[m.l]}${m.iot ? '' : ' · sin ovitrampas IoT'}`}</title>
          </path>
        );
      })}
      {/* Municipios sin ovitrampas IoT: rayado diagonal encima del relleno */}
      {ids.filter((id) => !byId[id].iot).map((id) => (
        <path key={`iot-${id}`} d={MUNICIPIOS_GEO[id].d} fillRule="evenodd" fill="url(#sin-iot)" pointerEvents="none" />
      ))}
      {/* Borde punteado en todos los municipios del piloto */}
      {ids.filter((id) => id !== selected).map((id) => (
        <path key={`b-${id}`} d={MUNICIPIOS_GEO[id].d} fill="none" stroke="rgba(23,33,31,0.55)" strokeWidth="2" strokeDasharray="6 5" strokeLinejoin="round" pointerEvents="none" />
      ))}
      {/* Municipio seleccionado: contorno sólido encima de todo */}
      {MUNICIPIOS_GEO[selected] && byId[selected] && (
        <path d={MUNICIPIOS_GEO[selected].d} fill="none" stroke={C.teal} strokeWidth={4.5} strokeLinejoin="round" pointerEvents="none" />
      )}
      {ids.map((id) => {
        const m = byId[id];
        const g = MUNICIPIOS_GEO[id];
        const off = LABEL[id] || { dx: 0, dy: 0 };
        const x = g.cx + off.dx;
        const y = g.cy + off.dy;
        const dark = FGS[m.l] === '#FFFFFF';
        return (
          <text
            key={`t-${id}`}
            x={x}
            y={y}
            textAnchor="middle"
            fontSize="15"
            fontWeight={id === selected ? 700 : 600}
            fill={dark ? '#FFFFFF' : C.ink}
            paintOrder="stroke"
            stroke={dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)'}
            strokeWidth="4"
            strokeLinejoin="round"
            pointerEvents="none"
          >
            <tspan x={x} dy="-0.2em">{m.name}</tspan>
            <tspan x={x} dy="1.15em">{m.pH}%</tspan>
          </text>
        );
      })}
      <text x={YUC_VIEW.width - 16} y={YUC_VIEW.height - 14} textAnchor="end" fontSize="14" fill="#6C8A93">
        Límites municipales: © colaboradores de OpenStreetMap (ODbL)
      </text>
    </svg>
  );
}
