// Generated from the applied local PostgreSQL migrations. Run npm run db:types to regenerate.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      expense_shares: {
        Row: {
          trip_id: string
          expense_id: string
          member_id: string
          amount_minor: number
          is_committed: boolean
          override_by_member_id: string | null
          override_reason: string | null
          created_at: string
        }
        Insert: {
          trip_id: string
          expense_id: string
          member_id: string
          amount_minor: number
          is_committed?: boolean
          override_by_member_id?: string | null
          override_reason?: string | null
          created_at?: string
        }
        Update: {
          trip_id?: string
          expense_id?: string
          member_id?: string
          amount_minor?: number
          is_committed?: boolean
          override_by_member_id?: string | null
          override_reason?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shares_expense_same_trip"
            columns: ["trip_id","expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "shares_member_same_trip"
            columns: ["trip_id","member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "shares_override_same_trip"
            columns: ["trip_id","override_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
        ]
      }
      expenses: {
        Row: {
          id: string
          trip_id: string
          title: string
          amount_minor: number
          category: Database['public']['Enums']['expense_category']
          occurred_at: string
          payer_member_id: string
          created_by_member_id: string
          split_type: Database['public']['Enums']['expense_split']
          is_fixed: boolean
          stop_id: string | null
          leg_id: string | null
          version: number
          created_at: string
          updated_at: string
          notes: string | null
          voided_at: string | null
          voided_by_member_id: string | null
        }
        Insert: {
          id?: string
          trip_id: string
          title: string
          amount_minor: number
          category: Database['public']['Enums']['expense_category']
          occurred_at: string
          payer_member_id: string
          created_by_member_id: string
          split_type: Database['public']['Enums']['expense_split']
          is_fixed?: boolean
          stop_id?: string | null
          leg_id?: string | null
          version?: number
          created_at?: string
          updated_at?: string
          notes?: string | null
          voided_at?: string | null
          voided_by_member_id?: string | null
        }
        Update: {
          id?: string
          trip_id?: string
          title?: string
          amount_minor?: number
          category?: Database['public']['Enums']['expense_category']
          occurred_at?: string
          payer_member_id?: string
          created_by_member_id?: string
          split_type?: Database['public']['Enums']['expense_split']
          is_fixed?: boolean
          stop_id?: string | null
          leg_id?: string | null
          version?: number
          created_at?: string
          updated_at?: string
          notes?: string | null
          voided_at?: string | null
          voided_by_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_creator_same_trip"
            columns: ["trip_id","created_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "expenses_leg_same_trip"
            columns: ["trip_id","leg_id"]
            isOneToOne: false
            referencedRelation: "route_legs"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "expenses_payer_same_trip"
            columns: ["trip_id","payer_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "expenses_stop_same_trip"
            columns: ["trip_id","stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "expenses_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_void_actor_same_trip"
            columns: ["trip_id","voided_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          display_name: string
          avatar_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name: string
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string
          avatar_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      route_legs: {
        Row: {
          id: string
          trip_id: string
          from_stop_id: string
          to_stop_id: string
          mode: Database['public']['Enums']['transport_mode']
          distance_meters: number | null
          duration_minutes: number | null
          estimate_source: string | null
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          trip_id: string
          from_stop_id: string
          to_stop_id: string
          mode: Database['public']['Enums']['transport_mode']
          distance_meters?: number | null
          duration_minutes?: number | null
          estimate_source?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          trip_id?: string
          from_stop_id?: string
          to_stop_id?: string
          mode?: Database['public']['Enums']['transport_mode']
          distance_meters?: number | null
          duration_minutes?: number | null
          estimate_source?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legs_from_same_trip"
            columns: ["trip_id","from_stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "legs_to_same_trip"
            columns: ["trip_id","to_stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "route_legs_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      route_stops: {
        Row: {
          id: string
          trip_id: string
          position: number | null
          place_name: string
          latitude: number | null
          longitude: number | null
          arrival_at: string | null
          departure_at: string | null
          stay_minutes: number | null
          notes: string | null
          archived_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          trip_id: string
          position?: number | null
          place_name: string
          latitude?: number | null
          longitude?: number | null
          arrival_at?: string | null
          departure_at?: string | null
          stay_minutes?: number | null
          notes?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          trip_id?: string
          position?: number | null
          place_name?: string
          latitude?: number | null
          longitude?: number | null
          arrival_at?: string | null
          departure_at?: string | null
          stay_minutes?: number | null
          notes?: string | null
          archived_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_stops_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      stop_attendance: {
        Row: {
          trip_id: string
          stop_id: string
          member_id: string
          preference: string
          version: number
        }
        Insert: {
          trip_id: string
          stop_id: string
          member_id: string
          preference: string
          version?: number
        }
        Update: {
          trip_id?: string
          stop_id?: string
          member_id?: string
          preference?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "stop_attendance_trip_id_member_id_fkey"
            columns: ["trip_id","member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "stop_attendance_trip_id_stop_id_fkey"
            columns: ["trip_id","stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["trip_id","id"]
          },
        ]
      }
      trip_invites: {
        Row: {
          id: string
          trip_id: string
          created_by_member_id: string
          token_hash: string
          code_hash: string | null
          created_at: string
          expires_at: string
          revoked_at: string | null
          max_uses: number | null
          use_count: number
        }
        Insert: {
          id?: string
          trip_id: string
          created_by_member_id: string
          token_hash: string
          code_hash?: string | null
          created_at?: string
          expires_at: string
          revoked_at?: string | null
          max_uses?: number | null
          use_count?: number
        }
        Update: {
          id?: string
          trip_id?: string
          created_by_member_id?: string
          token_hash?: string
          code_hash?: string | null
          created_at?: string
          expires_at?: string
          revoked_at?: string | null
          max_uses?: number | null
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "invites_creator_same_trip"
            columns: ["trip_id","created_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "trip_invites_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_members: {
        Row: {
          id: string
          trip_id: string
          user_id: string
          role: Database['public']['Enums']['trip_role']
          status: Database['public']['Enums']['membership_status']
          joined_at: string
          effective_from: string
          effective_until: string | null
          effective_adjusted_by_member_id: string | null
          effective_adjustment_reason: string | null
          version: number
          updated_at: string
          demo_name: string | null
        }
        Insert: {
          id?: string
          trip_id: string
          user_id: string
          role?: Database['public']['Enums']['trip_role']
          status?: Database['public']['Enums']['membership_status']
          joined_at?: string
          effective_from?: string
          effective_until?: string | null
          effective_adjusted_by_member_id?: string | null
          effective_adjustment_reason?: string | null
          version?: number
          updated_at?: string
          demo_name?: string | null
        }
        Update: {
          id?: string
          trip_id?: string
          user_id?: string
          role?: Database['public']['Enums']['trip_role']
          status?: Database['public']['Enums']['membership_status']
          joined_at?: string
          effective_from?: string
          effective_until?: string | null
          effective_adjusted_by_member_id?: string | null
          effective_adjustment_reason?: string | null
          version?: number
          updated_at?: string
          demo_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_adjusted_by_same_trip"
            columns: ["trip_id","effective_adjusted_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
          {
            foreignKeyName: "trip_members_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_reports: {
        Row: {
          trip_id: string
          snapshot: Json
        }
        Insert: {
          trip_id: string
          snapshot: Json
        }
        Update: {
          trip_id?: string
          snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "trip_reports_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          id: string
          name: string
          created_by: string
          start_date: string
          end_date: string
          currency: Database['public']['Enums']['trip_currency']
          timezone: string
          budget_minor: number | null
          status: Database['public']['Enums']['trip_status']
          closed_at: string | null
          closed_by_member_id: string | null
          is_demo: boolean
          version: number
          route_version: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          created_by: string
          start_date: string
          end_date: string
          currency: Database['public']['Enums']['trip_currency']
          timezone: string
          budget_minor?: number | null
          status?: Database['public']['Enums']['trip_status']
          closed_at?: string | null
          closed_by_member_id?: string | null
          is_demo?: boolean
          version?: number
          route_version?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          created_by?: string
          start_date?: string
          end_date?: string
          currency?: Database['public']['Enums']['trip_currency']
          timezone?: string
          budget_minor?: number | null
          status?: Database['public']['Enums']['trip_status']
          closed_at?: string | null
          closed_by_member_id?: string | null
          is_demo?: boolean
          version?: number
          route_version?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_closed_by_same_trip"
            columns: ["id","closed_by_member_id"]
            isOneToOne: false
            referencedRelation: "trip_members"
            referencedColumns: ["trip_id","id"]
          },
        ]
      }
    }
    Views: Record<never, never>
    Functions: {
      close_trip_finances: {
        Args: { p_trip: string | null; p_request: string | null }
        Returns: string
      }
      create_trip: {
        Args: { p_request: string | null; p_details: Json | null }
        Returns: string
      }
      create_trip_invite: {
        Args: { p_trip: string | null; p_request: string | null; p_hours: number | null; p_max_uses: number | null }
        Returns: Json
      }
      ensure_profile: {
        Args: Record<never, never>
        Returns: Database['public']['Tables']['profiles']['Row']
      }
      list_trip_invites: {
        Args: { p_trip: string | null }
        Returns: Json
      }
      open_evaluator_demo: {
        Args: { p_request: string | null; p_fresh: boolean | null }
        Returns: string
      }
      read_trip_activity: {
        Args: { p_trip: string | null }
        Returns: Json
      }
      read_trip_financials: {
        Args: { p_trip: string | null }
        Returns: Json
      }
      read_trip_ledger: {
        Args: { p_trip: string | null; p_filter: Json | null }
        Returns: Json
      }
      read_trip_route: {
        Args: { p_trip: string | null }
        Returns: Json
      }
      redeem_trip_invite: {
        Args: { p_credential: string | null }
        Returns: Json
      }
      revoke_trip_invite: {
        Args: { p_trip: string | null; p_invite: string | null }
        Returns: boolean
      }
      save_trip_route: {
        Args: { p_trip: string | null; p_version: number | null; p_request: string | null; p_plan: Json | null }
        Returns: number
      }
      set_stop_attendance: {
        Args: { p_trip: string | null; p_stop: string | null; p_member: string | null; p_version: number | null; p_preference: string | null }
        Returns: number
      }
      update_trip: {
        Args: { p_trip: string | null; p_version: number | null; p_details: Json | null }
        Returns: number
      }
      update_trip_participation: {
        Args: { p_trip: string | null; p_member: string | null; p_version: number | null; p_start: string | null; p_end: string | null; p_reason: string | null }
        Returns: number
      }
      write_trip_expense: {
        Args: { p_trip: string | null; p_request: string | null; p_expense: string | null; p_version: number | null; p_change: Json | null }
        Returns: Json
      }
    }
    Enums: {
      expense_category: "stay" | "food" | "transport" | "activities" | "shopping" | "other"
      expense_split: "equal" | "exact"
      membership_status: "active" | "inactive" | "left"
      transport_mode: "car_cab" | "bus" | "train" | "flight" | "bike_two_wheeler" | "walking"
      trip_currency: "AED" | "AUD" | "CAD" | "CHF" | "CNY" | "EUR" | "GBP" | "HKD" | "IDR" | "INR" | "JPY" | "KRW" | "KWD" | "NZD" | "SGD" | "THB" | "USD" | "VND"
      trip_role: "admin" | "member"
      trip_status: "open" | "closed"
    }
    CompositeTypes: Record<never, never>
  }
}
