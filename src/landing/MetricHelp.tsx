import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Qué mide cada métrica, explicado para alguien que no las conoce. Se ve al pasar el mouse
 * por la métrica (en el celular, al tocarla). Una métrica sin texto acá queda sin globito.
 */
const HELP: Record<string, string> = {
  // Partidos
  rating: 'Nota del 1 al 10 que Sofascore le pone en cada partido según todo lo que hizo. Lo normal es andar entre 6,5 y 7; un promedio de más de 7 es muy bueno.',
  appearances: 'Partidos en los que jugó, de titular o entrando desde el banco.',
  minutesPlayed: 'Minutos que estuvo en la cancha. Cuantos más tiene, más confiables son sus números.',
  __minutes: 'Minutos que estuvo en la cancha. Cuantos más tiene, más confiables son sus números.',

  // Defensa
  tackles: 'Veces que fue a sacarle la pelota a un rival que la tenía dominada.',
  tacklesWon: 'Entradas en las que, además de frenar al rival, su equipo se quedó con la pelota.',
  tacklesWonPercentage: 'De cada 100 entradas que hizo, en cuántas su equipo se quedó con la pelota.',
  interceptions: 'Pases del rival que cortó por leer la jugada antes de que llegaran a destino.',
  clearances: 'Veces que alejó la pelota de una zona de peligro cerca de su arco, sin buscar a un compañero.',
  ballRecovery: 'Veces que recuperó una pelota suelta, que no tenía ningún equipo.',
  possessionWonAttThird: 'Pelotas que recuperó en el último tercio, cerca del arco rival. Muestra cuánto y qué tan arriba presiona.',
  defensiveContributions: 'Suma de entradas, intercepciones, despejes y remates rivales que bloqueó.',
  // En las tablas con varias ligas no significa siempre lo mismo (ver blocksAreDefensive en Informe.tsx)
  blockedShots: 'Remates que se bloquearon antes de llegar al arco. Según la liga, son los que bloqueó el jugador o los que le bloquearon a él.',
  ownBlockedShots: 'Remates suyos que bloqueó un rival antes de que llegaran al arco.',
  outfielderBlocks: 'Remates del rival que frenó poniendo el cuerpo antes de que llegaran al arco.',
  dribbledPast: 'Veces que un rival lo pasó con un regate.',
  errorLeadToShot: 'Errores suyos que terminaron en un remate del rival.',
  errorLeadToGoal: 'Errores suyos que terminaron en un gol del rival.',
  ownGoals: 'Goles que hizo en su propio arco.',

  // Arqueros
  saves: 'Remates al arco que atajó.',
  goalsPrevented: 'Goles que evitó frente a los que se esperaban por la calidad de los remates que recibió. Un número positivo es que atajó más de lo normal.',
  cleanSheet: 'Partidos en los que su equipo no recibió goles.',
  goalsConceded: 'Goles que recibió su equipo con él en la cancha.',
  savedShotsFromInsideTheBox: 'Atajadas a remates hechos desde adentro del área, los más difíciles.',

  // Duelos
  totalDuels: 'Veces que disputó la pelota mano a mano con un rival, por arriba o por abajo.',
  totalDuelsWon: 'Disputas mano a mano con un rival que ganó, por arriba y por abajo.',
  totalDuelsWonPercentage: 'De cada 100 disputas mano a mano, cuántas ganó. Más de 50 es que gana más de las que pierde.',
  duelLost: 'Disputas mano a mano con un rival que perdió.',
  groundDuels: 'Disputas mano a mano por abajo, con la pelota en el piso.',
  groundDuelsWon: 'Disputas mano a mano por abajo, con la pelota en el piso, que ganó.',
  groundDuelsWonPercentage: 'De cada 100 disputas por abajo, cuántas ganó.',
  aerialDuels: 'Veces que saltó a disputar una pelota aérea con un rival.',
  aerialDuelsWon: 'Pelotas aéreas que ganó disputándolas con un rival.',
  aerialDuelsWonPercentage: 'De cada 100 pelotas aéreas que disputó, cuántas ganó.',
  aerialLost: 'Pelotas aéreas que perdió disputándolas con un rival.',

  // Pases
  totalPasses: 'Todos los pases que intentó, hayan llegado o no.',
  accuratePasses: 'Pases que llegaron a un compañero.',
  accuratePassesPercentage: 'De cada 100 pases que dio, cuántos llegaron a un compañero.',
  accurateOwnHalfPasses: 'Pases que llegaron a un compañero en su propio campo. Habla de su participación en la salida.',
  accurateOppositionHalfPasses: 'Pases que llegaron a un compañero en campo rival.',
  totalOppositionHalfPasses: 'Pases que intentó en campo rival, hayan llegado o no.',
  accurateFinalThirdPasses: 'Pases que llegaron a un compañero en el último tercio, la zona más cercana al arco rival.',
  totalLongBalls: 'Pases largos que intentó, hayan llegado o no.',
  accurateLongBalls: 'Pases largos que llegaron a un compañero.',
  accurateLongBallsPercentage: 'De cada 100 pases largos, cuántos llegaron a un compañero.',
  accurateChippedPasses: 'Pases por elevación que llegaron a un compañero.',
  totalCross: 'Centros al área que intentó, hayan llegado o no.',
  accurateCrosses: 'Centros al área que llegaron a un compañero.',
  accurateCrossesPercentage: 'De cada 100 centros, cuántos llegaron a un compañero.',
  keyPasses: 'Pases que dejaron a un compañero en posición de rematar.',
  totalAttemptAssist: 'Pases que terminaron en un remate de un compañero.',
  bigChancesCreated: 'Pases que dejaron a un compañero en una situación muy clara de gol.',
  assists: 'Pases que terminaron en gol de un compañero.',
  expectedAssists: 'Asistencias que se esperaban por la calidad de los pases que dio, los hayan convertido o no. Si es más alta que sus asistencias, a sus compañeros les faltó definir.',
  passToAssist: 'Pases al compañero que después dio la asistencia: el anteúltimo pase del gol.',
  touches: 'Veces que tocó la pelota. Muestra cuánto participa del juego.',

  // Con la pelota
  totalContest: 'Veces que encaró a un rival para pasarlo con la pelota.',
  successfulDribbles: 'Veces que encaró a un rival y lo pasó sin perder la pelota.',
  successfulDribblesPercentage: 'De cada 100 veces que encaró a un rival, en cuántas lo pasó.',
  possessionLost: 'Veces que perdió la pelota por cualquier motivo: un pase errado, un mal control o un regate fallido. Los que más arriesgan suelen perder más.',
  dispossessed: 'Veces que un rival le sacó la pelota de los pies sin que estuviera intentando un regate.',
  unsuccessfulTouches: 'Veces que perdió la pelota por controlarla mal.',
  ballCarriesCount: 'Veces que avanzó o se movió con la pelota en los pies.',
  progressiveBallCarriesCount: 'Veces que llevó la pelota en los pies hacia el arco rival y ganó metros importantes.',
  totalBallCarriesDistance: 'Metros que recorrió con la pelota en los pies.',
  totalProgressiveBallCarriesDistance: 'Metros que recorrió con la pelota en los pies en conducciones hacia el arco rival.',
  totalProgression: 'Metros que hizo avanzar a su equipo llevando la pelota.',

  // Ataque
  goals: 'Goles que hizo.',
  expectedGoals: 'Goles que se esperaban por la calidad de los remates que tuvo. Si hizo más goles que su xG, definió mejor de lo normal.',
  totalShots: 'Todos sus remates: al arco, desviados y bloqueados.',
  shotsOnTarget: 'Remates que iban al arco: fueron gol o los tuvo que atajar el arquero.',
  shotsFromInsideTheBox: 'Remates que hizo desde adentro del área, donde es más fácil convertir.',
  bigChancesMissed: 'Situaciones muy claras de gol que no convirtió.',
  goalConversionPercentage: 'De cada 100 remates, cuántos fueron gol.',
  headedGoals: 'Goles que hizo de cabeza.',
  touchesInOppBox: 'Veces que tocó la pelota adentro del área rival.',
  penaltyGoals: 'Goles que hizo de penal.',
  penaltiesTaken: 'Penales que pateó.',
  attackingActions: 'Suma de las acciones de ataque que le salieron bien.',
  wasFouled: 'Faltas que le hicieron. Suele ser alto en los que encaran mucho.',
  offsides: 'Veces que quedó en posición adelantada.',

  // Físico y disciplina
  kilometersCovered: 'Distancia que recorrió en la cancha, con y sin la pelota.',
  numberOfSprints: 'Veces que corrió a máxima intensidad.',
  topSpeed: 'La velocidad más alta que alcanzó en un partido.',
  fouls: 'Faltas que cometió.',
  yellowCards: 'Tarjetas amarillas que recibió.',
  redCards: 'Tarjetas rojas que recibió.',
};

export const metricHelp = (key?: string) => (key && Object.hasOwn(HELP, key) ? HELP[key] : undefined);

interface Spot { x: number; top: number; bottom: number }
const WIDTH = 300;

interface Props extends React.HTMLAttributes<HTMLElement> {
  metric?: string;
  /** Título del globito: el nombre de la métrica como se ve en el informe. */
  name: string;
  lowerIsBetter?: boolean;
  /** Renglón extra, por ejemplo qué quiere decir su percentil. */
  note?: string;
  as?: React.ElementType;
  [attr: string]: unknown;
}

/** Envuelve una métrica: con el mouse encima, el foco del teclado o un toque, explica qué es. */
export function MetricHelp({ metric, name, lowerIsBetter, note, as: Tag = 'span', className, children, ...rest }: Props) {
  const text = metricHelp(metric);
  const [spot, setSpot] = useState<Spot | null>(null);
  const el = useRef<Element | null>(null);
  const timer = useRef(0);
  const touch = useRef(false);
  const id = useId();

  const show = (target: Element) => {
    el.current = target;
    const box = target.getBoundingClientRect();
    const half = Math.min(WIDTH, window.innerWidth - 24) / 2;
    const center = box.left + box.width / 2;
    setSpot({ x: Math.max(half + 12, Math.min(window.innerWidth - half - 12, center)), top: box.top, bottom: box.bottom });
  };
  const hide = () => { window.clearTimeout(timer.current); setSpot(null); };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const open = Boolean(spot);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!el.current?.contains(e.target as Node)) hide(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [open]);

  if (!text) return <Tag className={className} {...rest}>{children}</Tag>;

  // Arriba de la métrica; si no entra (o la tapa la barra de arriba), abajo
  const below = spot ? spot.top < 230 && window.innerHeight - spot.bottom > 150 : false;
  return (
    <Tag
      {...rest}
      className={[className, 'has-help', open && 'is-open'].filter(Boolean).join(' ')}
      tabIndex={0}
      aria-describedby={open ? id : undefined}
      onPointerEnter={(e: React.PointerEvent) => {
        if (e.pointerType === 'touch') return;
        const target = e.currentTarget;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => show(target), 160);
      }}
      onPointerLeave={(e: React.PointerEvent) => { if (e.pointerType !== 'touch') hide(); }}
      onPointerDown={(e: React.PointerEvent) => { touch.current = e.pointerType === 'touch'; }}
      onClick={(e: React.MouseEvent) => {
        if (!touch.current) return;
        if (open) hide(); else show(e.currentTarget);
      }}
      onFocus={(e: React.FocusEvent) => { if (e.currentTarget === e.target && e.currentTarget.matches(':focus-visible')) show(e.currentTarget); }}
      onBlur={hide}
    >
      {children}
      {spot && createPortal(
        <div id={id} role="tooltip" className={`lp-help${below ? ' is-below' : ''}`} style={{ left: spot.x, top: below ? spot.bottom + 10 : spot.top - 10 }}>
          <b>{name}</b>
          <p>{text}</p>
          {lowerIsBetter && <p className="lp-help-note">En esta, menos es mejor.</p>}
          {note && <p className="lp-help-note">{note}</p>}
        </div>,
        document.querySelector('.lp') || document.body,
      )}
    </Tag>
  );
}
