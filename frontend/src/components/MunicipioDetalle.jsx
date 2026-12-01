import { AssignBlock, Drivers } from './ui.jsx';
import { BGS, C, FGS, H_LABELS, LEVELS, card, mono } from '../theme.js';

const actionMun = (l, iot) =>
  [
    'Vigilancia de rutina con casos y clima.',
    'Reforzar promoción y revisar criaderos en 7 días' + (iot ? '.' : '; priorizar instalación de ovitrampas IoT.'),
    'Brigada de control larvario esta semana, aviso al ayuntamiento y alerta por SMS, radio comunitaria y perifoneo.',
    'Control larvario y nebulización en 48 horas, aviso al hospital de referencia y alerta a la población en español y maya.',
  ][l];

// Panel de detalle del municipio seleccionado (vista Secretaría de Salud y vista estatal).
export default function MunicipioDetalle({ mc, h, onAssign, busy, extra }) {
  return (
    <aside aria-label="Detalle de municipio" style={{ flex: '1 1 320px', minWidth: 0, ...card, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <p style={{ margin: 0, fontSize: 12, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Municipio seleccionado</p>
        <h2 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 700 }}>{mc.name}</h2>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, background: BGS[mc.l], color: FGS[mc.l] }}>
        <span style={{ fontSize: 34, fontWeight: 700, ...mono }}>{mc.pH}%</span>
        <span style={{ fontSize: 13, lineHeight: 1.35 }}>
          <strong style={{ display: 'block', fontSize: 15 }}>Riesgo {LEVELS[mc.l]}</strong>probabilidad de brote en {H_LABELS[h]}
        </span>
      </div>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 12px', fontSize: 13 }}>
        <div><dt style={{ color: C.muted }}>Casos probables, 4 semanas</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.cases_txt}</dd></div>
        <div><dt style={{ color: C.muted }}>Marginación (CONAPO)</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.marg}</dd></div>
        <div><dt style={{ color: C.muted }}>Ovitrampas IoT</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.iot ? `${mc.nodes.online} de ${mc.nodes.total} en línea` : 'Sin instalar'}</dd></div>
        <div><dt style={{ color: C.muted }}>Confianza del pronóstico</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.conf}</dd></div>
        <div><dt style={{ color: C.muted }}>Lluvia últimos 14 días</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.rain} mm</dd></div>
        <div><dt style={{ color: C.muted }}>Temperatura mínima</dt><dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{mc.tmin} °C</dd></div>
      </dl>
      {extra}
      <Drivers drivers={mc.drivers} />
      <AssignBlock
        action={actionMun(mc.l, mc.iot)}
        assigned={mc.assigned}
        assignment={mc.assignment}
        busy={busy === mc.key}
        onAssign={() => onAssign(mc)}
        label="Asignar brigada al municipio"
        doneText="Brigada asignada · se notificó a la jurisdicción sanitaria y al ayuntamiento"
      />
    </aside>
  );
}
