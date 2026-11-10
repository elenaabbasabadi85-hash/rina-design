import { createContext, type ReactNode } from 'react';
import { useAtrium, useQuestionStop } from '../../experience/atrium';
import { ROOM } from '../../experience/uiStore';
import { stationRotation } from './stops';

type Station = 'welcome' | 'questions' | 'brief' | 'estimate';

/** False while a station's panels are hidden (other stop, or walking): GlassPanel then ignores the pointer. */
export const StationActive = createContext(true);

const FIXED_STOP: Record<Exclude<Station, 'questions'>, number> = { welcome: 0, brief: 4, estimate: 5 };

/**
 * Atrium: turns a station (built at its classic-room angle) to face the centre from its stop,
 * and shows it only while the client stands there. Classic room: renders the station untouched.
 */
export function StationGroup({ station, children }: { station: Station; children: ReactNode }) {
  if (ROOM === 'classic') return <>{children}</>;
  return <AtriumStation station={station}>{children}</AtriumStation>;
}

function AtriumStation({ station, children }: { station: Station; children: ReactNode }) {
  const questionStop = useQuestionStop();
  const stop = station === 'questions' ? questionStop : FIXED_STOP[station];
  const active = useAtrium((s) => !s.walking && s.shown === stop);
  return (
    <group rotation-y={stationRotation(station, stop)} visible={active}>
      <StationActive.Provider value={active}>{children}</StationActive.Provider>
    </group>
  );
}
