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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          target_id: string | null
          target_table: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          cancellation_reason: string | null
          city: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          event_type: string
          fee: number
          fts: unknown
          id: string
          is_virtual: boolean
          location: string | null
          organiser: string
          specialty: string
          spots_remaining: number | null
          start_date: string
          status: string
          title: string
          total_spots: number | null
        }
        Insert: {
          cancellation_reason?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type: string
          fee?: number
          fts?: unknown
          id?: string
          is_virtual?: boolean
          location?: string | null
          organiser: string
          specialty: string
          spots_remaining?: number | null
          start_date: string
          status?: string
          title: string
          total_spots?: number | null
        }
        Update: {
          cancellation_reason?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          event_type?: string
          fee?: number
          fts?: unknown
          id?: string
          is_virtual?: boolean
          location?: string | null
          organiser?: string
          specialty?: string
          spots_remaining?: number | null
          start_date?: string
          status?: string
          title?: string
          total_spots?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_saves: {
        Row: {
          created_at: string
          doctor_id: string
          id: string
          journal_id: string
        }
        Insert: {
          created_at?: string
          doctor_id: string
          id?: string
          journal_id: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          id?: string
          journal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_saves_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_saves_journal_id_fkey"
            columns: ["journal_id"]
            isOneToOne: false
            referencedRelation: "journals"
            referencedColumns: ["id"]
          },
        ]
      }
      journals: {
        Row: {
          abstract: string
          author_id: string
          created_at: string
          fts: unknown
          id: string
          is_peer_reviewed: boolean
          pdf_path: string | null
          read_count: number
          specialty: string
          status: string
          title: string
        }
        Insert: {
          abstract: string
          author_id: string
          created_at?: string
          fts?: unknown
          id?: string
          is_peer_reviewed?: boolean
          pdf_path?: string | null
          read_count?: number
          specialty: string
          status?: string
          title: string
        }
        Update: {
          abstract?: string
          author_id?: string
          created_at?: string
          fts?: unknown
          id?: string
          is_peer_reviewed?: boolean
          pdf_path?: string | null
          read_count?: number
          specialty?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "journals_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          body: string
          created_at: string
          doctor_id: string
          id: string
          is_read: boolean
          title: string
          type: string
        }
        Insert: {
          action_url?: string | null
          body: string
          created_at?: string
          doctor_id: string
          id?: string
          is_read?: boolean
          title: string
          type: string
        }
        Update: {
          action_url?: string | null
          body?: string
          created_at?: string
          doctor_id?: string
          id?: string
          is_read?: boolean
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_disputes: {
        Row: {
          created_at: string
          description: string
          doctor_id: string
          id: string
          registration_id: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          transaction_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          doctor_id: string
          id?: string
          registration_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          transaction_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          doctor_id?: string
          id?: string
          registration_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_disputes_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_disputes_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_disputes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_disputes_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          city: string | null
          created_at: string
          email: string
          full_name: string
          hospital: string | null
          id: string
          mdcn_number: string | null
          notification_preferences: Json
          profile_views: number
          role: string
          specialty: string | null
          state: string | null
          verification_note: string | null
          verification_status: string
          years_experience: number | null
        }
        Insert: {
          city?: string | null
          created_at?: string
          email: string
          full_name: string
          hospital?: string | null
          id: string
          mdcn_number?: string | null
          notification_preferences?: Json
          profile_views?: number
          role?: string
          specialty?: string | null
          state?: string | null
          verification_note?: string | null
          verification_status?: string
          years_experience?: number | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string
          full_name?: string
          hospital?: string | null
          id?: string
          mdcn_number?: string | null
          notification_preferences?: Json
          profile_views?: number
          role?: string
          specialty?: string | null
          state?: string | null
          verification_note?: string | null
          verification_status?: string
          years_experience?: number | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          id: string
          identifier: string
          request_count: number
          window_start: string
        }
        Insert: {
          id?: string
          identifier: string
          request_count?: number
          window_start?: string
        }
        Update: {
          id?: string
          identifier?: string
          request_count?: number
          window_start?: string
        }
        Relationships: []
      }
      registrations: {
        Row: {
          amount_paid: number | null
          created_at: string
          doctor_id: string
          event_id: string
          id: string
          payment_reference: string | null
          payment_status: string
          refund_reason: string | null
          refund_status: string | null
          refunded_at: string | null
        }
        Insert: {
          amount_paid?: number | null
          created_at?: string
          doctor_id: string
          event_id: string
          id?: string
          payment_reference?: string | null
          payment_status?: string
          refund_reason?: string | null
          refund_status?: string | null
          refunded_at?: string | null
        }
        Update: {
          amount_paid?: number | null
          created_at?: string
          doctor_id?: string
          event_id?: string
          id?: string
          payment_reference?: string | null
          payment_status?: string
          refund_reason?: string | null
          refund_status?: string | null
          refunded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registrations_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      signed_url_cache: {
        Row: {
          created_at: string
          doctor_id: string | null
          expires_at: string
          id: string
          journal_id: string | null
          signed_url: string
        }
        Insert: {
          created_at?: string
          doctor_id?: string | null
          expires_at: string
          id?: string
          journal_id?: string | null
          signed_url: string
        }
        Update: {
          created_at?: string
          doctor_id?: string | null
          expires_at?: string
          id?: string
          journal_id?: string | null
          signed_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "signed_url_cache_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signed_url_cache_journal_id_fkey"
            columns: ["journal_id"]
            isOneToOne: false
            referencedRelation: "journals"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          doctor_id: string
          id: string
          paystack_reference: string | null
          related_id: string | null
          status: string
          transaction_type: string
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          doctor_id: string
          id?: string
          paystack_reference?: string | null
          related_id?: string | null
          status?: string
          transaction_type: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          doctor_id?: string
          id?: string
          paystack_reference?: string | null
          related_id?: string | null
          status?: string
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_queue: {
        Row: {
          city: string | null
          doctor_id: string
          full_name: string
          hospital: string | null
          id: string
          mdcn_number: string
          note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
        }
        Insert: {
          city?: string | null
          doctor_id: string
          full_name: string
          hospital?: string | null
          id?: string
          mdcn_number: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
        }
        Update: {
          city?: string | null
          doctor_id?: string
          full_name?: string
          hospital?: string | null
          id?: string
          mdcn_number?: string
          note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_queue_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_queue_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      decrement_spots: { Args: { p_event_id: string }; Returns: boolean }
      get_unread_count: { Args: { p_doctor_id: string }; Returns: number }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_organiser: { Args: { _user_id: string }; Returns: boolean }
      is_verified: { Args: { _user_id: string }; Returns: boolean }
      mark_all_notifications_read: {
        Args: { p_doctor_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
