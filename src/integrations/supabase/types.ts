export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      api_keys: {
        Row: {
          access_mode: string
          bytes_uploaded: number
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          upload_count: number
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          bytes_uploaded?: number
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
          upload_count?: number
        }
        Update: {
          access_mode?: string
          bytes_uploaded?: number
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          upload_count?: number
        }
        Relationships: []
      }
      api_uploads: {
        Row: {
          api_key_id: string | null
          cid: string
          created_at: string
          file_name: string | null
          id: string
          kind: string
          size_bytes: number | null
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          cid: string
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: string
          size_bytes?: number | null
        }
        Update: {
          api_key_id?: string | null
          cid?: string
          created_at?: string
          file_name?: string | null
          id?: string
          kind?: string
          size_bytes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "api_uploads_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      hme_identities: {
        Row: {
          created_at: string
          miner_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          miner_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          miner_id?: string
          user_id?: string
        }
        Relationships: []
      }
      hme_sso_links: {
        Row: {
          email: string
          expires_at: string
          id: string
          miner_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          expires_at: string
          id?: string
          miner_id: string
          user_id: string
        }
        Update: {
          email?: string
          expires_at?: string
          id?: string
          miner_id?: string
          user_id?: string
        }
        Relationships: []
      }
      hme_sso_nonces: {
        Row: {
          expires_at: string
          nonce: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          nonce: string
        }
        Update: {
          expires_at?: string
          nonce?: string
        }
        Relationships: []
      }
      hme_sso_states: {
        Row: {
          expires_at: string
          state_hash: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          state_hash: string
        }
        Update: {
          expires_at?: string
          state_hash?: string
        }
        Relationships: []
      }
      pin_health: {
        Row: {
          checked_at: string
          cid: string
          node_detail: string | null
          node_ok: boolean | null
          pinata_detail: string | null
          pinata_ok: boolean | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          cid: string
          node_detail?: string | null
          node_ok?: boolean | null
          pinata_detail?: string | null
          pinata_ok?: boolean | null
        }
        Update: {
          checked_at?: string
          cid?: string
          node_detail?: string | null
          node_ok?: boolean | null
          pinata_detail?: string | null
          pinata_ok?: boolean | null
        }
        Relationships: []
      }
      pinata_mirror: {
        Row: {
          attempts: number
          cid: string
          last_attempt_at: string | null
          last_error: string | null
          last_seen_on_pinata: string | null
          mime: string | null
          name: string
          on_node: boolean
          on_pinata: boolean
          pinata_created_at: string | null
          size: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cid: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_seen_on_pinata?: string | null
          mime?: string | null
          name?: string
          on_node?: boolean
          on_pinata?: boolean
          pinata_created_at?: string | null
          size?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          cid?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_seen_on_pinata?: string | null
          mime?: string | null
          name?: string
          on_node?: boolean
          on_pinata?: boolean
          pinata_created_at?: string | null
          size?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      pinata_sync_runs: {
        Row: {
          error: string | null
          failed: number
          finished_at: string | null
          flagged_removed: number
          id: string
          newly_copied: number
          node_count: number | null
          pinata_count: number | null
          started_at: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          failed?: number
          finished_at?: string | null
          flagged_removed?: number
          id?: string
          newly_copied?: number
          node_count?: number | null
          pinata_count?: number | null
          started_at?: string
          trigger?: string
        }
        Update: {
          error?: string | null
          failed?: number
          finished_at?: string | null
          flagged_removed?: number
          id?: string
          newly_copied?: number
          node_count?: number | null
          pinata_count?: number | null
          started_at?: string
          trigger?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_api_upload_usage: {
        Args: { _bytes: number; _key_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
