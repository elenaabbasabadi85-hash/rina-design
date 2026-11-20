/**
 * The phone's Back gesture / the browser's Back button inside the 3D space (feedback 1, Azar 1405).
 *
 * Entering the space pushes `#space`, so Back used to leave the whole space at once — and with it
 * the music stopped dead. Visitors use Back to close what they are looking at (the brief's
 * portfolio, a zoomed photo, a dialog), so Back now closes the topmost thing first and only
 * leaves the space when nothing is open (the music then fades out, see audio.ts).
 */
export type BackTarget = 'zoom' | 'form' | 'summary' | 'projectView' | 'projects' | 'folder' | 'lookUp' | 'portfolio' | null;

export interface BackState {
  zoom: unknown;
  formOpen: boolean;
  summaryOpen: boolean;
  viewProject: string | null;
  projectsOpen: boolean;
  lookUp: boolean;
  view: string;
  folderOpen: boolean;
}

/** What Back closes now, topmost first; null = nothing is open, Back leaves the space */
export function backTarget(s: BackState): BackTarget {
  if (s.zoom) return 'zoom';
  if (s.formOpen) return 'form';
  if (s.summaryOpen) return 'summary';
  if (s.viewProject) return 'projectView';
  if (s.projectsOpen) return 'projects';
  if (s.folderOpen) return 'folder';
  if (s.lookUp) return 'lookUp';
  if (s.view === 'portfolio') return 'portfolio';
  return null;
}
