import { rabassadaTrack } from './rabassada.js';

export const TRACKS = [rabassadaTrack];

export function getTrackById(id) {
  return TRACKS.find((track) => track.id === id) || TRACKS[0];
}
