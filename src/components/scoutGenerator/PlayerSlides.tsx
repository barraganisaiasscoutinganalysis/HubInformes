import React, { forwardRef } from 'react';
import type { CareerRow, PositionCode, ScoutReportPlayer } from '../../utils/scoutGenerator';
import { POSITIONS, ageFrom, formatDate, injuryDaysRecent } from '../../utils/scoutGenerator';
import { Shell, SlideVariant, useOverflow } from './Slides';

interface PlayerSlideProps {
  player: ScoutReportPlayer;
  variant: SlideVariant;
  onOverflow?: (overflow: boolean) => void;
}

/** Dónde va cada posición en la cancha vertical (0,0 arriba a la izquierda, se ataca hacia arriba). */
const SPOT: Record<PositionCode, [number, number]> = {
  DC: [50, 12], SD: [50, 25], EI: [16, 22], ED: [84, 22],
  MCO: [50, 38], MI: [14, 45], MD: [86, 45], MC: [50, 52],
  MCD: [50, 64], CAI: [12, 60], CAD: [88, 60],
  LI: [14, 75], LD: [86, 75], DFC: [50, 80], POR: [50, 93],
};

function PitchMap({ main, secondary }: { main: PositionCode | ''; secondary: PositionCode[] }) {
  const W = 340;
  const H = 480;
  const x = (v: number) => (v / 100) * W;
  const y = (v: number) => (v / 100) * H;
  const line = { fill: 'none', stroke: '#f9bd40', strokeOpacity: 0.35, strokeWidth: 2 } as const;
  const others = secondary.filter((code) => code !== main);
  return (
    <svg className="ibsg-pitch" viewBox={`-4 -4 ${W + 8} ${H + 8}`} role="img" aria-label="Mapa de posiciones">
      <rect x="0" y="0" width={W} height={H} rx="10" {...line} fill="rgba(249,189,64,0.04)" />
      <line x1="0" y1={H / 2} x2={W} y2={H / 2} {...line} />
      <circle cx={W / 2} cy={H / 2} r="44" {...line} />
      <rect x={W / 2 - 90} y="0" width="180" height="72" {...line} />
      <rect x={W / 2 - 40} y="0" width="80" height="26" {...line} />
      <rect x={W / 2 - 90} y={H - 72} width="180" height="72" {...line} />
      <rect x={W / 2 - 40} y={H - 26} width="80" height="26" {...line} />
      {others.map((code) => (
        <g key={code}>
          <circle cx={x(SPOT[code][0])} cy={y(SPOT[code][1])} r="27" fill="#0a0e0c" stroke="#f9bd40" strokeWidth="2.5" />
          <text x={x(SPOT[code][0])} y={y(SPOT[code][1]) + 7} textAnchor="middle" fontSize="18" fontWeight="600" fill="#f2f5f3">{code}</text>
        </g>
      ))}
      {main && (
        <g>
          <circle cx={x(SPOT[main][0])} cy={y(SPOT[main][1])} r="33" fill="#f9bd40" />
          <text x={x(SPOT[main][0])} y={y(SPOT[main][1]) + 8} textAnchor="middle" fontSize="21" fontWeight="700" fill="#0a0e0c">{main}</text>
        </g>
      )}
    </svg>
  );
}

function splitName(name: string): [string, string] {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return ['', parts[0] || ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

function initials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
}

function PlayerHeader({ player, compact = false }: { player: ScoutReportPlayer; compact?: boolean }) {
  const [first, last] = splitName(player.name);
  return (
    <div className="ibsg-player-head" data-compact={compact}>
      <span className="ibsg-kicker">{compact ? 'Trayectoria y lesiones' : 'Ficha técnica'}</span>
      <h2 className="ibsg-title ibsg-player-name">
        {first && <span className="is-light">{first} </span>}{last}
      </h2>
      {(player.club || player.league) && (
        <p className="ibsg-subtitle">{[player.club, player.league].filter(Boolean).join(' · ')}</p>
      )}
    </div>
  );
}

export const PlayerProfileSlide = forwardRef<HTMLDivElement, PlayerSlideProps>(function PlayerProfileSlide({ player, variant, onOverflow }, ref) {
  const { ref: bodyRef, overflow } = useOverflow(variant, onOverflow);
  const age = ageFrom(player.birthDate);
  const rows: { label: string; value: React.ReactNode; accent?: boolean }[] = [
    { label: 'Edad', value: age != null ? <>{age} años <small>{formatDate(player.birthDate)}</small></> : '' },
    { label: 'Posición', value: player.position ? POSITIONS[player.position] : '' },
    { label: 'Pie hábil', value: player.foot },
    { label: 'Altura', value: player.heightCm ? `${(player.heightCm / 100).toFixed(2).replace('.', ',')} m` : '' },
    { label: 'Peso', value: player.weightKg ? `${player.weightKg} kg` : '' },
    { label: 'Valor de mercado', value: player.marketValue, accent: true },
    { label: 'Contrato hasta', value: player.contractUntil ? formatDate(player.contractUntil) : '' },
    { label: 'Representante', value: player.agent },
  ].filter((row) => row.value);

  return (
    <Shell ref={ref} variant={variant} kind="player-profile">
      <div className="ibsg-player-photo" data-empty={!player.photo}>
        {player.photo ? <img src={player.photo} alt="" crossOrigin="anonymous" /> : <span>{initials(player.name)}</span>}
      </div>
      <div className="ibsg-body" ref={bodyRef} data-overflow={overflow}>
        <PlayerHeader player={player} />
        {player.nationalities.length > 0 && (
          <div className="ibsg-player-flags">
            {player.nationalities.map((nation) => (
              <span key={`${nation.code}-${nation.name}`}><span className={`fi fi-${nation.code}`} />{nation.name}</span>
            ))}
          </div>
        )}
        <div className="ibsg-profile-grid">
          <div className="ibsg-card ibsg-profile-card">
            {rows.map((row) => (
              <div className="ibsg-row" key={row.label}>
                <span className="ibsg-row-label">{row.label}</span>
                <span className="ibsg-row-value" data-accent={Boolean(row.accent)}>{row.value}</span>
              </div>
            ))}
          </div>
          {(player.position || player.secondaryPositions.length > 0) && (
            <div className="ibsg-profile-pitch">
              <PitchMap main={player.position} secondary={player.secondaryPositions} />
              <div className="ibsg-pitch-legend">
                <span><i data-main="true" />Principal</span>
                {player.secondaryPositions.some((code) => code !== player.position) && <span><i />Secundarias</span>}
              </div>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
});

const num = (value?: number | null) => (value == null || Number.isNaN(value) ? '–' : String(value));

function CareerTable({ rows, title, showStats = true }: { rows: CareerRow[]; title: string; showStats?: boolean }) {
  return (
    <>
      <div className="ibsg-table-head">
        <span>{title}</span>
        {showStats && <><span>PJ</span><span>G</span><span>A</span></>}
      </div>
      {rows.map((row) => (
        <div className="ibsg-table-row" key={row.id}>
          <span className="ibsg-table-club">
            <b>{row.club}</b>
            <small>{row.period}</small>
            {row.loan && <em>Préstamo</em>}
          </span>
          {showStats && <><span>{num(row.apps)}</span><span>{num(row.goals)}</span><span>{num(row.assists)}</span></>}
        </div>
      ))}
    </>
  );
}

export const PlayerCareerSlide = forwardRef<HTMLDivElement, PlayerSlideProps>(function PlayerCareerSlide({ player, variant, onOverflow }, ref) {
  const { ref: bodyRef, overflow } = useOverflow(variant, onOverflow);
  const injuries = [...player.injuries].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const recentDays = injuryDaysRecent(player.injuries);
  return (
    <Shell ref={ref} variant={variant} kind="player-career">
      <div className="ibsg-body" ref={bodyRef} data-overflow={overflow}>
        <PlayerHeader player={player} compact />
        {(player.career.length > 0 || player.national.length > 0) && (
          <div className="ibsg-card ibsg-table">
            {player.career.length > 0 && <CareerTable rows={player.career} title="Clubes" />}
            {player.national.length > 0 && <CareerTable rows={player.national} title="Selección" />}
          </div>
        )}
        <div className="ibsg-card ibsg-table" data-tone="quiet">
          <div className="ibsg-list-head">
            <span>Lesiones</span>
            <span className="ibsg-pill">{recentDays} días afuera · últimos 3 años</span>
          </div>
          {injuries.length === 0 ? (
            <div className="ibsg-table-empty">Sin lesiones registradas.</div>
          ) : injuries.map((item) => (
            <div className="ibsg-table-row ibsg-injury" key={item.id}>
              <span className="ibsg-table-club"><b>{item.type}</b><small>{formatDate(item.date, true)}</small></span>
              <span>{item.days != null ? `${item.days} días` : '–'}</span>
              <span>{item.gamesMissed != null ? `${item.gamesMissed} PP` : '–'}</span>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
});
