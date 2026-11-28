/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database-client";
import type { ExerciseLibrary, BlockCategory } from "@/domain/efc-training";
import type {
  ExerciseLibraryRepositoryPort,
  SaveExerciseLibraryInput,
} from "@/application/efc-training/ports/exercise-library-repository-port";

// ─── Row shape ────────────────────────────────────────────────────────────────

interface ExerciseLibraryRow {
  id: string;
  name: string;
  category: string;
  subtype: string;
  description: string | null;
  created_at: string;
}

// ─── Mapper ───────────────────────────────────────────────────────────────────

function toExerciseLibrary(r: ExerciseLibraryRow): ExerciseLibrary {
  return {
    id: r.id,
    name: r.name,
    category: r.category as BlockCategory,
    subtype: r.subtype,
    description: r.description,
    createdAt: r.created_at,
  };
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class SupabaseExerciseLibraryRepository
  implements ExerciseLibraryRepositoryPort
{
  private table() {
    return (this.db as any).from("exercise_library");
  }

  constructor(private readonly db: SupabaseDatabaseClient) {}

  async findAll(): Promise<ExerciseLibrary[]> {
    const { data, error } = await this.table()
      .select("*")
      .order("category")
      .order("name");
    if (error) throw error;
    return ((data as ExerciseLibraryRow[]) ?? []).map(toExerciseLibrary);
  }

  async findByCategory(category: BlockCategory): Promise<ExerciseLibrary[]> {
    const { data, error } = await this.table()
      .select("*")
      .eq("category", category)
      .order("name");
    if (error) throw error;
    return ((data as ExerciseLibraryRow[]) ?? []).map(toExerciseLibrary);
  }

  async findById(id: string): Promise<ExerciseLibrary | null> {
    const { data, error } = await this.table()
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toExerciseLibrary(data as ExerciseLibraryRow) : null;
  }

  async search(query: string): Promise<ExerciseLibrary[]> {
    const { data, error } = await this.table()
      .select("*")
      .ilike("name", `%${query}%`)
      .order("category")
      .order("name")
      .limit(50);
    if (error) throw error;
    return ((data as ExerciseLibraryRow[]) ?? []).map(toExerciseLibrary);
  }

  async save(input: SaveExerciseLibraryInput): Promise<ExerciseLibrary> {
    const { data, error } = await this.table()
      .insert({
        name: input.name,
        category: input.category,
        subtype: input.subtype,
        description: input.description,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toExerciseLibrary(data as ExerciseLibraryRow);
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.table().delete().eq("id", id);
    if (error) throw error;
  }
}
