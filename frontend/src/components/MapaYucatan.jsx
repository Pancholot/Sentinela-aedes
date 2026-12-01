import { YUC_PATH, YUC_VIEW, project } from '../data/yucatan.js';
import { BGS, C, LEVELS } from '../theme.js';

// Posición de la etiqueta para que no se encimen los municipios cercanos a Mérida.
const LABEL = {
  merida: { dx: 0, dy: -32, anchor: 'middle' },
  kanasin: { dx: 14, dy: 18, anchor: 'start' },
  uman: { dx: -14, dy: 20, anchor: 'end' },
  hunucma: { dx: -14, dy: 6, anchor: 'end' },
  celestun: { dx: 14, dy: 6, anchor: 'start' },
  progreso: { dx: 0, dy: -18, anchor: 'middle' },
  ticul: { dx: -14, dy: 6, anchor: 'end' },
  oxkutzcab: { dx: -14, dy: 8, anchor: 'end' },
  tekax: { dx: -14, dy: 10, anchor: 'end' },
  peto: { dx: 14, dy: 6, anchor: 'start' },
  tzucacab: { dx: 0, dy: 30, anchor: 'middle' },
};

const radius = (cases) => Math.min(24, 8 + Math.sqrt(Math.max(0, cases)) * 1.3);

// Mapa geográfico de Yucatán: cada municipio es un círculo en su ubicación real,
// coloreado por nivel de riesgo y con tamaño según los casos de las últimas 4 semanas.
export default function MapaYucatan({ muns, selected, onPick }) {
  const ordered = [...muns].sort((a, b) => (a.id === selected) - (b.id === selected));
  return (
    <svg
      viewBox={`0 0 ${YUC_VIEW.width} ${YUC_VIEW.height}`}
      role="group"
      aria-label="Mapa de Yucatán con el riesgo de brote por municipio"
      style={{ width: '100%', height: 'auto', display: 'block', background: '#EAF2F4', borderRadius: 8 }}
    >
      <path d={YUC_PATH} fill="#FFFFFF" stroke="#9FB3AF" strokeWidth="2" strokeLinejoin="round" />
      <text x="24" y="40" fontSize="22" fill="#6C8A93" fontStyle="italic">Golfo de México</text>
      {ordered.map((m) => {
        const [x, y] = project(m.lat, m.lon);
        const r = radius(m.cases4);
        const sel = m.id === selected;
        const lab = LABEL[m.id] || { dx: 0, dy: r + 18, anchor: 'middle' };
        return (
          <g
            key={m.id}
            role="button"
            tabIndex={0}
            aria-label={`${m.name}: riesgo ${LEVELS[m.l]}, ${m.pH}% de probabilidad de brote${m.iot ? '' : ', sin ovitrampas IoT'}`}
            onClick={() => onPick(m.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(m.id)}
            style={{ cursor: 'pointer', outline: 'none' }}
          >
            <title>{`${m.name} · ${m.pH}% · ${LEVELS[m.l]}`}</title>
            {sel && <circle cx={x} cy={y} r={r + 8} fill="none" stroke={C.teal} strokeWidth="4" />}
            <circle
              cx={x}
              cy={y}
              r={r}
              fill={BGS[m.l]}
              stroke={m.l === 0 ? '#7FA08B' : 'rgba(23,33,31,0.55)'}
              strokeWidth={m.iot ? 1.5 : 2.5}
              strokeDasharray={m.iot ? undefined : '5 4'}
            />
            <text
              x={x + lab.dx}
              y={y + lab.dy}
              textAnchor={lab.anchor}
              fontSize="17"
              fontWeight={sel ? 700 : 600}
              fill={C.ink}
              paintOrder="stroke"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinejoin="round"
            >
              {m.name} · {m.pH}%
            </text>
          </g>
        );
      })}
      <text x={YUC_VIEW.width - 16} y={YUC_VIEW.height - 14} textAnchor="end" fontSize="14" fill="#6C8A93">
        Contorno: © colaboradores de OpenStreetMap (ODbL)
      </text>
    </svg>
  );
}
