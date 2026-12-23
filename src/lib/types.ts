/** A node of the first version's skill tree, carried over once into the notes. */
export type SkillNode = { id: string; parent_id: string | null; name: string; description: string; status: 'locked' | 'in_progress' | 'done'; sort: number }
