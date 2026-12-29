/**
 * Placa vertical del jugador (1080×1920, para mandar o subir a historias): un resumen de su
 * informe en una sola imagen. Se arma sola con lo que ya está cargado; en el panel se eligen
 * las métricas y se puede escribir una conclusión más corta.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CalendarDays, Coins, Download, FileText, Footprints, Loader2, RotateCcw, Ruler, Timer, X } from 'lucide-react';
import type { PlayerCardSettings, PlayerInforme, ScoutReport } from '../utils/scoutGenerator';
import { informePlayer, sheetOf, updateScoutInforme } from '../utils/scoutGenerator';
import { exportCardJpg } from '../utils/scoutGeneratorExport';
import { getCountryCode } from '../utils/countryFlags';
import {
  ALL_TILES, BREAKDOWN, CATALOG, allMetricsOf, blocksAreDefensive, comparisonFor, fmt,
  isPct, labelOf, mainStats, niceCase, pluralOf, prettyValue, splitNationalities, tileLabel,
} from './Informe';
import type { Stats } from './Informe';
import { ComparePicker } from './ComparePicker';
import { Rich } from './Editable';

const CARD_H = 1920;
const MAX_METRICS = 8;
/** Tamaño del texto: se usa el más grande que entre en la placa. */
const TEXT_MAX = 30;
const TEXT_MIN = 21;
const GAP_MAX = 26;
const GAP_MIN = 15;

type Kind = 'G' | 'D' | 'M' | 'F';
/** Con qué métricas arranca según el puesto: van las primeras 8 que tengan datos. */
const BARS: Record<Kind, string[]> = {
  G: ['saves', 'savedShotsFromInsideTheBox', 'goalsPrevented', 'accuratePasses', 'accurateLongBalls', 'ballRecovery', 'clearances', 'touches'],
  D: ['aerialDuelsWon', 'groundDuelsWon', 'interceptions', 'tackles', 'clearances', 'ballRecovery', 'accuratePasses', 'accurateLongBalls', 'outfielderBlocks', 'totalDuelsWon', 'accurateOppositionHalfPasses', 'accurateFinalThirdPasses', 'touches'],
  M: ['accuratePasses', 'keyPasses', 'accurateLongBalls', 'successfulDribbles', 'totalDuelsWon', 'ballRecovery', 'interceptions', 'tackles', 'totalShots', 'accurateFinalThirdPasses', 'touches'],
  F: ['totalShots', 'shotsOnTarget', 'successfulDribbles', 'keyPasses', 'accurateCrosses', 'totalDuelsWon', 'wasFouled', 'ballRecovery', 'accuratePasses', 'accurateFinalThirdPasses', 'touches'],
};
const DATA: Record<Kind, string[]> = {
  G: ['appearances', 'cleanSheet', 'saves', 'goalsConceded', 'accuratePassesPercentage', 'accurateLongBallsPercentage', 'yellowCards', 'redCards'],
  D: ['appearances', 'goals', 'aerialDuelsWonPercentage', 'groundDuelsWonPercentage', 'totalDuelsWonPercentage', 'accuratePassesPercentage', 'accurateLongBallsPercentage', 'yellowCards', 'redCards'],
  M: ['appearances', 'goals', 'assists', 'bigChancesCreated', 'accuratePassesPercentage', 'accurateLongBallsPercentage', 'totalDuelsWonPercentage', 'yellowCards', 'redCards'],
  F: ['appearances', 'goals', 'assists', 'bigChancesCreated', 'totalShots', 'successfulDribblesPercentage', 'accuratePassesPercentage', 'totalDuelsWonPercentage', 'yellowCards'],
};
/** Lo que solo tiene sentido como total o porcentaje de la temporada. */
const DATA_EXTRA = {
  group: 'Temporada y porcentajes',
  keys: ['appearances', 'cleanSheet', 'saves', 'goalsConceded', 'accuratePassesPercentage', 'accurateLongBallsPercentage', 'accurateCrossesPercentage', 'successfulDribblesPercentage', 'totalDuelsWonPercentage', 'groundDuelsWonPercentage', 'aerialDuelsWonPercentage', 'tacklesWonPercentage', 'goalConversionPercentage'],
};

const nameOf = (key: string) => { const def = ALL_TILES.get(key); return def ? tileLabel(def) : labelOf(key); };
const isRaw = (key: string) => Boolean(ALL_TILES.get(key)?.raw);

function kindOf(informe: PlayerInforme, position?: string): Kind {
  const p = informe.sheet.player;
  const text = [informe.positionLabel, informe.roleLabel, p.position, p.role].filter(Boolean).join(' ').toLowerCase();
  // Los extremos muchas veces figuran como mediocampistas: manda lo que dicen sus etiquetas
  if (/arquero|portero|goalkeeper/.test(text)) return 'G';
  if (/extremo|delanter|punta|wing(?!-?back)|forward|striker/.test(text)) return 'F';
  if (/defen|central|lateral|back/.test(text)) return 'D';
  return (['G', 'D', 'M', 'F'].includes(position || '') ? position : 'M') as Kind;
}

/** Los números de la placa: la misma competencia y los mismos criterios que la sección Juego del informe. */
function cardMetrics(informe: PlayerInforme) {
  const sheet = sheetOf(informe);
  const stats: Stats | undefined = mainStats(sheet);
  const minutes = Number(stats?.statistics.minutesPlayed) || 0;
  if (!stats || !minutes) return null;
  const comparison = comparisonFor(sheet, stats);
  const kind = kindOf(informe, comparison?.position);
  const sourceOf = (key: string) => (key === 'outfielderBlocks' && blocksAreDefensive(stats) ? 'blockedShots' : key);
  const leagueOf = (key: string) => allMetricsOf(comparison).find((m) => m.key === sourceOf(key));
  const has = (key: string) => {
    if (stats.statistics[sourceOf(key)] == null) return false;
    const league = leagueOf(key);
    // La liga no mide ese dato: el 0 no significa nada
    return !(league && !Number(stats.statistics[sourceOf(key)]) && league.per90?.playerValue == null && league.total?.playerValue == null);
  };
  const percentileOf = (key: string) => leagueOf(key)?.per90?.percentile ?? null;
  // De las automáticas, primero las que se pueden comparar con la liga
  const auto = [...BARS[kind]].sort((a, b) => Number(percentileOf(a) == null) - Number(percentileOf(b) == null));
  const bars = (informe.card?.bars ?? auto).filter(has).slice(0, MAX_METRICS).map((key) => ({
    key,
    label: nameOf(key),
    value: fmt((Number(stats.statistics[sourceOf(key)]) * 90) / minutes, key, true),
    percentile: percentileOf(key),
    average: leagueOf(key)?.per90?.average ?? null,
  }));
  const data = (informe.card?.data ?? DATA[kind]).filter(has).slice(0, MAX_METRICS).map((key) => ({
    key, label: nameOf(key), value: fmt(Number(stats.statistics[sourceOf(key)]), key, false),
  }));
  return { stats, minutes, comparison, bars, data, has };
}

/** El tamaño más grande (en px) con el que el nombre entra en un renglón. */
function useFitName(max: number) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.fontSize = `${max}px`;
    if (el.scrollWidth > el.clientWidth) el.style.fontSize = `${Math.floor((max * el.clientWidth) / el.scrollWidth) - 1}px`;
  });
  return ref;
}

const oneBreak = (text?: string) => (text || '').trim().replace(/\n\s*\n+/g, '\n');

const conclusionOf = (report: ScoutReport, informe: PlayerInforme) =>
  informe.observation || (informe.key && report.neto?.find((item) => item.key === informe.key)?.review) || '';

function TextBox({ title, text, className }: { title: string; text: string; className?: string }) {
  return (
    <section className={`pc-box${className ? ` ${className}` : ''}`}>
      <h2>{title}</h2>
      <p><Rich text={oneBreak(text)} /></p>
    </section>
  );
}

function PlayerCard({ report, informe, nodeRef, onFit }: {
  report: ScoutReport;
  informe: PlayerInforme;
  nodeRef: React.RefObject<HTMLDivElement | null>;
  /** Alto final: si pasa de 1920, el texto no entró ni en el tamaño mínimo. */
  onFit: (height: number) => void;
}) {
  const p = informePlayer(informe);
  // Con las fuentes ya cargadas se vuelve a medir todo
  const [, setFontsReady] = useState(false);
  const nameRef = useFitName(62);
  const metrics = cardMetrics(informe);
  const role = niceCase(informe.positionLabel || informe.roleLabel || p.role || p.position);
  const flags = splitNationalities(p.nationality).map((name) => ({ name, code: getCountryCode(name) }));
  const age = p.age ? String(p.age).replace(/\s*años?$/i, '') : '';
  const known = (value?: string) => (value && !/^[—-]$/.test(value.trim()) ? value.trim() : '');
  const facts = [
    { icon: Footprints, label: 'Pie hábil', value: known(p.foot) },
    { icon: Ruler, label: 'Altura', value: known(p.height) },
    { icon: CalendarDays, label: 'Edad', value: age && `${age} años` },
    { icon: Timer, label: 'Minutos', value: metrics ? metrics.minutes.toLocaleString('es-AR') : '' },
    { icon: Coins, label: 'Valor', value: known(prettyValue(known(p.marketValue))) },
    { icon: FileText, label: 'Contrato hasta', value: known(p.contractUntil) },
  ].filter((item) => item.value).slice(0, 4);
  const aspects = BREAKDOWN.map(({ field, title }) => ({ title, text: informe.breakdown?.[field]?.trim() || '' })).filter((item) => item.text);
  const conclusion = informe.card?.conclusion || conclusionOf(report, informe);
  const ranked = metrics?.bars.some((m) => m.percentile != null);
  const averaged = metrics?.bars.some((m) => m.average != null);
  const compared = ranked || averaged;

  useEffect(() => {
    let alive = true;
    void document.fonts?.ready.then(() => { if (alive) setFontsReady(true); });
    return () => { alive = false; };
  }, []);

  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    node.style.minHeight = '0';
    let size = TEXT_MAX;
    node.style.setProperty('--pc-gap', `${GAP_MAX}px`);
    node.style.setProperty('--pc-text', `${size}px`);
    while (size > TEXT_MIN && node.offsetHeight > CARD_H) {
      size -= 0.5;
      node.style.setProperty('--pc-text', `${size}px`);
    }
    // Si se pasa por poco, se junta un poco antes de alargar la imagen
    let gap = GAP_MAX;
    node.style.setProperty('--pc-gap', `${gap}px`);
    while (gap > GAP_MIN && node.offsetHeight > CARD_H) {
      gap -= 1;
      node.style.setProperty('--pc-gap', `${gap}px`);
    }
    // Con poco contenido va todo arriba, sin huecos repartidos
    node.toggleAttribute('data-loose', CARD_H - node.offsetHeight > 240);
    node.style.minHeight = `${CARD_H}px`;
    onFit(node.offsetHeight);
  });

  return (
    <div className="pc" ref={nodeRef}>
      <header className="pc-head">
        <div className="pc-photo">{p.photoUrl && <img src={p.photoUrl} alt="" />}</div>
        <div className="pc-band">
          <h1 ref={nameRef}>{p.name}</h1>
          {informe.crest && <img src={informe.crest} alt="" />}
        </div>
        <div className="pc-who">
          {role && <strong>{role}</strong>}
          <span className="pc-club">{p.club}</span>
          {flags.length > 0 && (
            <span className="pc-nats">
              {flags.map(({ name, code }) => <span key={name}>{code !== 'un' && <i className={`fi fi-${code}`} />}{name}</span>)}
            </span>
          )}
        </div>
      </header>

      {facts.length > 0 && (
        <div className="pc-facts" style={{ gridTemplateColumns: `repeat(${facts.length}, 1fr)` }}>
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label}><Icon strokeWidth={1.6} /><b>{value}</b><span>{label}</span></div>
          ))}
        </div>
      )}

      {informe.overview?.trim() && <TextBox title="Primer paneo" text={informe.overview} />}

      {metrics && (metrics.bars.length > 0 || metrics.data.length > 0) && (
        <section className="pc-stats">
          <div className="pc-stats-cols" data-single={!metrics.bars.length || !metrics.data.length || undefined}>
            {metrics.bars.length > 0 && (
              <div className="pc-bars">
                <h2>Cada 90 minutos</h2>
                <ul>
                  {metrics.bars.map((m) => (
                    <li key={m.key}>
                      <span>{m.label}</span><b>{m.value}</b>
                      {compared && (
                        <em>
                          {m.percentile != null && <i><u style={{ width: `${Math.max(m.percentile, 2)}%` }} /></i>}
                          {m.average != null && <small>Prom. {fmt(m.average, m.key, true)}</small>}
                        </em>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {metrics.data.length > 0 && (
              <div className="pc-data">
                <h2>Temporada</h2>
                <ul>{metrics.data.map((m) => <li key={m.key}><span>{m.label}</span><b>{m.value}</b></li>)}</ul>
              </div>
            )}
          </div>
          <p className="pc-source">
            {metrics.stats.competition} {metrics.stats.season.match(/\d{2}\/\d{2}|\d{4}/)?.[0]}
            {compared && metrics.comparison && ` · ${[averaged && 'Prom.', ranked && 'barra'].filter(Boolean).join(' y ')}: frente a los ${pluralOf(metrics.comparison).toLowerCase()} de la liga`}
            {' · Fuente: Sofascore'}
          </p>
        </section>
      )}

      {aspects.length > 0 && (
        <div className="pc-aspects">{aspects.map((item) => <TextBox key={item.title} title={item.title} text={item.text} />)}</div>
      )}

      {conclusion.trim() && <TextBox className="is-final" title="Conclusión" text={conclusion} />}

      <footer className="pc-foot"><img src="/Logoscouting.png" alt="" />{report.context.reportDate && <span>{report.context.reportDate}</span>}</footer>
    </div>
  );
}

function MetricChips({ title, hint, groups, selected, has, onChange, custom, onReset }: {
  title: string;
  hint: string;
  groups: { group: string; keys: string[] }[];
  selected: string[];
  has: (key: string) => boolean;
  onChange: (keys: string[]) => void;
  custom: boolean;
  onReset: () => void;
}) {
  const toggle = (key: string) => {
    if (selected.includes(key)) { onChange(selected.filter((k) => k !== key)); return; }
    if (selected.length >= MAX_METRICS) return;
    onChange([...selected, key]);
  };
  return (
    <details className="pc-picker">
      <summary><b>{title}</b><span>{selected.length} de {MAX_METRICS}</span></summary>
      <p>{hint}{selected.length >= MAX_METRICS && ' Para sumar otra, sacá una.'}</p>
      {groups.map(({ group, keys }) => {
        const available = keys.filter(has);
        return available.length > 0 && (
          <div key={group} className="inf-picker-group">
            <span className="inf-picker-title">{group}</span>
            <div className="inf-picker-chips">
              {available.map((key) => <button key={key} type="button" aria-pressed={selected.includes(key)} disabled={selected.length >= MAX_METRICS && !selected.includes(key)} onClick={() => toggle(key)}>{nameOf(key)}</button>)}
            </div>
          </div>
        );
      })}
      {custom && <button type="button" className="ed-chip" onClick={onReset}><RotateCcw /><span>Volver a las automáticas</span></button>}
    </details>
  );
}

/** Vista previa de la placa y botón para bajarla. */
export function PlayerCardPanel({ report, informe, onClose }: { report: ScoutReport; informe: PlayerInforme; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const node = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(CARD_H);
  const [scale, setScale] = useState(0.4);
  const [busy, setBusy] = useState(false);
  // El panel tapa los avisos de la página: el resultado se muestra acá adentro
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const metrics = cardMetrics(informe);
  const full = conclusionOf(report, informe);
  const [draft, setDraft] = useState(informe.card?.conclusion ?? full);
  useEffect(() => { setDraft(informe.card?.conclusion ?? full); }, [informe.card?.conclusion, full]);

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setScale(Math.min(1, el.clientWidth / 1080));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const save = (change: Partial<PlayerCardSettings>) => {
    const card = Object.fromEntries(Object.entries({ ...informe.card, ...change }).filter(([, value]) => value !== undefined)) as PlayerCardSettings;
    updateScoutInforme(report.id, informe.id, { card: Object.keys(card).length ? card : undefined });
  };
  const saveConclusion = () => {
    const text = draft.trim();
    const next = !text || text === full.trim() ? undefined : text;
    if (!text) setDraft(full);
    if (next !== informe.card?.conclusion) save({ conclusion: next });
  };
  const exportJpg = async () => {
    if (!node.current || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const { name, size } = await exportCardJpg(node.current, informePlayer(informe).name);
      setResult({ ok: true, text: `Se descargó ${name} (${(size / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB)` });
    } catch (err: any) {
      setResult({ ok: false, text: err?.message || 'No se pudo armar la imagen. Probá de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="pc-panel"
      aria-label="Imagen del jugador"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}
    >
      <div className="pc-panel-in">
        <div className="pc-preview" ref={frame}>
          <div style={{ height: height * scale }}>
            <div className="pc-scale" style={{ transform: `scale(${scale})` }}>
              <PlayerCard report={report} informe={informe} nodeRef={node} onFit={setHeight} />
            </div>
          </div>
        </div>
        <div className="pc-side">
          <div className="pc-side-head">
            <h2>Imagen del jugador</h2>
            <button type="button" aria-label="Cerrar" onClick={onClose}><X /></button>
          </div>
          <button type="button" className="pc-download" disabled={busy} onClick={() => void exportJpg()}>
            {busy ? <Loader2 className="lp-spin" /> : <Download />}<span>{busy ? 'Armando la imagen…' : 'Descargar JPG'}</span>
          </button>
          {result && <p className={result.ok ? 'pc-note' : 'pc-warn'} role="status">{result.text}</p>}
          {height > CARD_H && (
            <p className="pc-warn">El texto no entra en el formato de historia (9:16), así que la imagen sale más larga. Para que entre, acortá la conclusión acá abajo.</p>
          )}
          <ComparePicker report={report} informe={informe} />
          <label className="pc-field">
            <b>Conclusión</b>
            <span>Sale de tu Observación. Si la cambiás acá, cambia solo en la imagen.</span>
            <textarea rows={8} value={draft} placeholder="Escribí la conclusión de la imagen" onChange={(e) => setDraft(e.target.value)} onBlur={saveConclusion} />
          </label>
          {informe.card?.conclusion && <button type="button" className="ed-chip" onClick={() => save({ conclusion: undefined })}><RotateCcw /><span>Volver a la Observación</span></button>}
          {metrics ? (
            <>
              <MetricChips
                title="Métricas cada 90 minutos"
                hint="Salen en el orden en que las marcás."
                groups={CATALOG.map((g) => ({ group: g.group, keys: g.items.map((d) => d.key).filter((key) => !isRaw(key)) }))}
                selected={metrics.bars.map((m) => m.key)}
                has={metrics.has}
                custom={Boolean(informe.card?.bars)}
                onChange={(bars) => save({ bars })}
                onReset={() => save({ bars: undefined })}
              />
              <MetricChips
                title="Datos de la temporada"
                hint="Totales y porcentajes, en el orden en que los marcás."
                groups={[DATA_EXTRA, ...CATALOG.map((g) => ({ group: g.group, keys: g.items.map((d) => d.key).filter((key) => !isRaw(key) && !isPct(key)) }))]}
                selected={metrics.data.map((m) => m.key)}
                has={metrics.has}
                custom={Boolean(informe.card?.data)}
                onChange={(data) => save({ data })}
                onReset={() => save({ data: undefined })}
              />
            </>
          ) : <p className="pc-note">Este jugador no tiene números de Sofascore: la imagen sale solo con tus textos.</p>}
          <p className="pc-note">Los demás textos y la foto se cambian en el informe.</p>
        </div>
      </div>
    </dialog>
  );
}
