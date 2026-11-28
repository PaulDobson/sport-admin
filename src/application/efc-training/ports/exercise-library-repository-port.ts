import type { ExerciseLibrary, BlockCategory } from "@/domain/efc-training";

// ─── Input types ──────────────────────────────────────────────────────────────

export interface SaveExerciseLibraryInput
  extends Omit<ExerciseLibrary, "id" | "createdAt"> {}

// ─── Port ─────────────────────────────────────────────────────────────────────

export interface ExerciseLibraryRepositoryPort {
  findAll(): Promise<ExerciseLibrary[]>;
  findByCategory(category: BlockCategory): Promise<ExerciseLibrary[]>;
  findById(id: string): Promise<ExerciseLibrary | null>;
  search(query: string): Promise<ExerciseLibrary[]>;
  save(input: SaveExerciseLibraryInput): Promise<ExerciseLibrary>;
  delete(id: string): Promise<void>;
}
