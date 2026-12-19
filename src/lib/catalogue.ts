import { fold } from '@/lib/text'
import type { Exercise } from '@/types/training'

/**
 * The coach's exercise catalogue (website: ExerciseCatalogPage, the training editor's suggestions): every plan draws its
 * exercises from it, so a video, image or muscle split set here reaches every plan that uses the exercise.
 */

/** The catalogue in alphabetical (Turkish) order, narrowed to the names that hold the search, accents ignored. */
export function filterCatalogue(exercises: readonly Exercise[], query: string): Exercise[] {
  const needle = fold(query.trim())
  return exercises
    .filter((exercise) => needle === '' || fold(exercise.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'))
}

/**
 * Catalogue names to offer under the plan editor's name field: those that start with what was typed first, then those
 * that contain it. Nothing for an empty field or once the name is exactly a catalogue name.
 */
export function catalogueMatches(exercises: readonly Exercise[], typed: string, limit = 6): Exercise[] {
  const needle = fold(typed.trim())
  if (needle === '' || exercises.some((exercise) => fold(exercise.name) === needle)) return []
  const hits = exercises.filter((exercise) => fold(exercise.name).includes(needle))
  const starts = (exercise: Exercise) => (fold(exercise.name).startsWith(needle) ? 0 : 1)
  return hits.sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name, 'tr-TR')).slice(0, limit)
}
