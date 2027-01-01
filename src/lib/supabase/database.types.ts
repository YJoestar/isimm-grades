/**
 * Database type definitions synced with migrations 1–3.
 *
 * NOTE: Generated-style definitions are maintained by hand here because this
 * workstation has neither Docker/WSL/local Postgres (for `supabase gen types
 * --local`) nor owner approval to link and introspect the remote project.
 * Once a linked, owner-approved project is available, regenerate with:
 *   npx supabase gen types typescript --linked > src/lib/supabase/database.types.ts
 * and verify the RPC signatures below remain identical.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      programme_families: {
        Row: {
          id: string;
          label_en: string;
          label_fr: string;
          created_at: string;
        };
        Insert: {
          id: string;
          label_en: string;
          label_fr: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          label_en?: string;
          label_fr?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      academic_levels: {
        Row: {
          id: string;
          programme_family_id: string;
          raw_label: string;
          normalized_slug: string | null;
          confirmation_status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          programme_family_id: string;
          raw_label: string;
          normalized_slug?: string | null;
          confirmation_status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          programme_family_id?: string;
          raw_label?: string;
          normalized_slug?: string | null;
          confirmation_status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          locale: string;
          theme: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          locale?: string;
          theme?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          locale?: string;
          theme?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profile_name_claims: {
        Row: {
          id: string;
          user_id: string;
          candidate_id: string;
          claim_status: string;
          created_at: string;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          candidate_id: string;
          claim_status?: string;
          created_at?: string;
          revoked_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          candidate_id?: string;
          claim_status?: string;
          created_at?: string;
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      student_name_candidates: {
        Row: {
          id: string;
          display_name: string;
          normalized_full_name: string;
          programme_family_id: string | null;
          academic_level_id: string | null;
          cohort_context: string | null;
          group_context: string | null;
          candidate_status: string;
          source_row_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          display_name: string;
          normalized_full_name: string;
          programme_family_id?: string | null;
          academic_level_id?: string | null;
          cohort_context?: string | null;
          group_context?: string | null;
          candidate_status?: string;
          source_row_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          normalized_full_name?: string;
          programme_family_id?: string | null;
          academic_level_id?: string | null;
          cohort_context?: string | null;
          group_context?: string | null;
          candidate_status?: string;
          source_row_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      select_name_candidate: {
        Args: { p_candidate_id: string };
        Returns: Array<{
          candidate_id: string;
          claim_status: string;
          selected_at: string;
        }>;
      };
      clear_name_candidate_selection: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      get_my_selected_candidate: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          candidate_id: string;
          display_name: string;
          programme_family_id: string | null;
          level_label: string | null;
          cohort_context: string | null;
          group_context: string | null;
          claim_status: string;
          selected_at: string;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type SelectedCandidateRpcRow = Database['public']['Functions']['get_my_selected_candidate']['Returns'][number];
