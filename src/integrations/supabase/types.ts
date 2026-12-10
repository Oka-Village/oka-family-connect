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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          created_at: string
          id: string
          referred_user_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          id?: string
          referred_user_id: string
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          id?: string
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_referrals_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          commission_pct: number
          created_at: string
          display_name: string | null
          id: string
          invite_code: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commission_pct?: number
          created_at?: string
          display_name?: string | null
          id?: string
          invite_code?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          commission_pct?: number
          created_at?: string
          display_name?: string | null
          id?: string
          invite_code?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appreciation_letters: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appreciation_letters_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appreciation_letters_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_emails: {
        Row: {
          created_at: string
          email: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          note?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          note?: string | null
        }
        Relationships: []
      }
      bookings: {
        Row: {
          check_in: string
          check_out: string
          created_at: string
          guest_id: string
          host_id: string
          house_id: string
          id: string
          message: string | null
          nights: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          check_in: string
          check_out: string
          created_at?: string
          guest_id: string
          host_id: string
          house_id: string
          id?: string
          message?: string | null
          nights?: never
          status?: string
          updated_at?: string
        }
        Update: {
          check_in?: string
          check_out?: string
          created_at?: string
          guest_id?: string
          host_id?: string
          house_id?: string
          id?: string
          message?: string | null
          nights?: never
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "houses"
            referencedColumns: ["id"]
          },
        ]
      }
      company_equity_cap_table: {
        Row: {
          created_at: string
          id: string
          is_verified: boolean
          percentage: number
          stakeholder_group: string
          units_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_verified?: boolean
          percentage: number
          stakeholder_group: string
          units_count: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_verified?: boolean
          percentage?: number
          stakeholder_group?: string
          units_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      company_expenses: {
        Row: {
          amount_cents: number
          budget_cents: number
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          kind: string
          month_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          budget_cents?: number
          category: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind: string
          month_key: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          budget_cents?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          kind?: string
          month_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_financial_snapshots: {
        Row: {
          closing_cash_cents: number
          contributor_allocated_cents: number
          membership_cash_cents: number
          opening_cash_cents: number
          operating_expenses_cents: number
          period_key: string
          recognized_revenue_cents: number
          referral_allocated_cents: number
          runway_months: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closing_cash_cents?: number
          contributor_allocated_cents?: number
          membership_cash_cents?: number
          opening_cash_cents?: number
          operating_expenses_cents?: number
          period_key: string
          recognized_revenue_cents?: number
          referral_allocated_cents?: number
          runway_months?: number | null
          updated_at?: string
        }
        Update: {
          closing_cash_cents?: number
          contributor_allocated_cents?: number
          membership_cash_cents?: number
          opening_cash_cents?: number
          operating_expenses_cents?: number
          period_key?: string
          recognized_revenue_cents?: number
          referral_allocated_cents?: number
          runway_months?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          note: string | null
          reason: string
          reference_id: string | null
          reference_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          note?: string | null
          reason: string
          reference_id?: string | null
          reference_type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          note?: string | null
          reason?: string
          reference_id?: string | null
          reference_type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reminders: {
        Row: {
          body: string
          created_at: string
          day_number: number
          id: string
          month_day: string
          month_number: number
          month_title: string
          week_number: number
          week_title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          day_number: number
          id?: string
          month_day: string
          month_number: number
          month_title: string
          week_number: number
          week_title: string
        }
        Update: {
          body?: string
          created_at?: string
          day_number?: number
          id?: string
          month_day?: string
          month_number?: number
          month_title?: string
          week_number?: number
          week_title?: string
        }
        Relationships: []
      }
      event_attendance_corrections: {
        Row: {
          created_at: string
          event_id: string
          id: string
          new_attended: boolean
          previous_attended: boolean
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          new_attended: boolean
          previous_attended: boolean
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          new_attended?: boolean
          previous_attended?: boolean
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendance_corrections_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_corrections_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_corrections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_contributions: {
        Row: {
          base_points: number
          converted_amount_cents: number
          created_at: string
          event_id: string
          host_id: string
          id: string
          rules_version: string
          status: string
          total_points: number | null
          updated_at: string
          verified_attendees: number
        }
        ComputedFields: never
        Insert: {
          base_points?: number
          converted_amount_cents?: number
          created_at?: string
          event_id: string
          host_id: string
          id?: string
          rules_version?: string
          status?: string
          total_points?: never
          updated_at?: string
          verified_attendees?: number
        }
        Update: {
          base_points?: number
          converted_amount_cents?: number
          created_at?: string
          event_id?: string
          host_id?: string
          id?: string
          rules_version?: string
          status?: string
          total_points?: never
          updated_at?: string
          verified_attendees?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_contributions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_contributions_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_link_visits: {
        Row: {
          created_at: string
          event_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_link_visits_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_link_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_locations: {
        Row: {
          created_at: string
          event_id: string
          meeting_link: string | null
          meeting_platform: string | null
          updated_at: string
          venue_address: string | null
          video_link: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          meeting_link?: string | null
          meeting_platform?: string | null
          updated_at?: string
          venue_address?: string | null
          video_link?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          meeting_link?: string | null
          meeting_platform?: string | null
          updated_at?: string
          venue_address?: string | null
          video_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_locations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_point_actions: {
        Row: {
          action_type: string
          created_at: string
          event_id: string
          id: string
          points: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          event_id: string
          id?: string
          points: number
          updated_at?: string
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          event_id?: string
          id?: string
          points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_point_actions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_point_actions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_reviews: {
        Row: {
          comment: string
          completed: boolean | null
          created_at: string
          event_id: string
          id: string
          rating: number | null
          self_attended: boolean | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string
          completed?: boolean | null
          created_at?: string
          event_id: string
          id?: string
          rating?: number | null
          self_attended?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string
          completed?: boolean | null
          created_at?: string
          event_id?: string
          id?: string
          rating?: number | null
          self_attended?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_reviews_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvp_start_snapshots: {
        Row: {
          active_at_start: boolean
          event_id: string
          frozen_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_at_start: boolean
          event_id: string
          frozen_at?: string
          id?: string
          user_id: string
        }
        Update: {
          active_at_start?: boolean
          event_id?: string
          frozen_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvp_start_snapshots_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvp_start_snapshots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          attended: boolean
          created_at: string
          event_id: string
          id: string
          participant_confirmed_at: string | null
          status: string
          status_changed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attended?: boolean
          created_at?: string
          event_id: string
          id?: string
          participant_confirmed_at?: string | null
          status?: string
          status_changed_at?: string
          user_id: string
        }
        Update: {
          attended?: boolean
          created_at?: string
          event_id?: string
          id?: string
          participant_confirmed_at?: string | null
          status?: string
          status_changed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_shares: {
        Row: {
          created_at: string
          event_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_shares_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_studio_bookings: {
        Row: {
          created_at: string
          ends_at: string
          event_id: string
          id: string
          starts_at: string
          studio_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          event_id: string
          id?: string
          starts_at: string
          studio_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          event_id?: string
          id?: string
          starts_at?: string
          studio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_studio_bookings_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_studio_bookings_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "virtual_studios"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          event_number: number
          event_type: string
          format: string
          going_count: number
          host_id: string | null
          id: string
          join_slug: string
          photo_owner_id: string | null
          photo_url: string | null
          pod_id: string | null
          series_id: string | null
          session_index: number | null
          starts_at: string
          status: string
          timezone: string | null
          title: string
          unpublished_schedule: Json | null
          updated_at: string
          video_url: string | null
          waitlist_count: number
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_number?: number
          event_type: string
          format: string
          going_count?: number
          host_id?: string | null
          id?: string
          join_slug?: string
          photo_owner_id?: string | null
          photo_url?: string | null
          pod_id?: string | null
          series_id?: string | null
          session_index?: number | null
          starts_at: string
          status?: string
          timezone?: string | null
          title: string
          unpublished_schedule?: Json | null
          updated_at?: string
          video_url?: string | null
          waitlist_count?: number
        }
        Update: {
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          event_number?: number
          event_type?: string
          format?: string
          going_count?: number
          host_id?: string | null
          id?: string
          join_slug?: string
          photo_owner_id?: string | null
          photo_url?: string | null
          pod_id?: string | null
          series_id?: string | null
          session_index?: number | null
          starts_at?: string
          status?: string
          timezone?: string | null
          title?: string
          unpublished_schedule?: Json | null
          updated_at?: string
          video_url?: string | null
          waitlist_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_pod_id_fkey"
            columns: ["pod_id"]
            isOneToOne: false
            referencedRelation: "pods"
            referencedColumns: ["id"]
          },
        ]
      }
      facilitator_applications: {
        Row: {
          acceptance_name: string
          answers: NonNullable<Json>
          created_at: string
          email: string
          id: string
          legal_name: string
          news_opt_in: boolean
          public_name: string | null
          status: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          acceptance_name: string
          answers?: NonNullable<Json>
          created_at?: string
          email: string
          id?: string
          legal_name: string
          news_opt_in?: boolean
          public_name?: string | null
          status?: string
          submitted_by?: string | null
        }
        Update: {
          acceptance_name?: string
          answers?: NonNullable<Json>
          created_at?: string
          email?: string
          id?: string
          legal_name?: string
          news_opt_in?: boolean
          public_name?: string | null
          status?: string
          submitted_by?: string | null
        }
        Relationships: []
      }
      facilitator_monthly_statements: {
        Row: {
          created_at: string
          eligible_event_count: number
          eligible_revenue_cents: number
          facilitator_pool_cents: number
          finalized_at: string | null
          id: string
          period_month: string
          rules_version: string
          status: string
          total_event_points: number
          undistributed_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eligible_event_count?: number
          eligible_revenue_cents?: number
          facilitator_pool_cents?: number
          finalized_at?: string | null
          id?: string
          period_month: string
          rules_version?: string
          status?: string
          total_event_points?: number
          undistributed_cents?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          eligible_event_count?: number
          eligible_revenue_cents?: number
          facilitator_pool_cents?: number
          finalized_at?: string | null
          id?: string
          period_month?: string
          rules_version?: string
          status?: string
          total_event_points?: number
          undistributed_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      facilitator_statement_lines: {
        Row: {
          allocated_cents: number
          facilitator_id: string
          id: string
          ledger_id: string | null
          points: number
          share_of_points: number | null
          statement_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_cents?: number
          facilitator_id: string
          id?: string
          ledger_id?: string | null
          points: number
          share_of_points?: number | null
          statement_id: string
        }
        Update: {
          allocated_cents?: number
          facilitator_id?: string
          id?: string
          ledger_id?: string | null
          points?: number
          share_of_points?: number | null
          statement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facilitator_statement_lines_facilitator_id_fkey"
            columns: ["facilitator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facilitator_statement_lines_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "member_earnings_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facilitator_statement_lines_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: false
            referencedRelation: "facilitator_monthly_statements"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          item_ref: string
          item_type: string
          snapshot: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_ref: string
          item_type: string
          snapshot?: Json | null
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_ref?: string
          item_type?: string
          snapshot?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      houses: {
        Row: {
          created_at: string
          description: string | null
          featured: boolean
          house_rules: string | null
          id: string
          lat: number | null
          lng: number | null
          location_text: string | null
          owner_id: string
          photo_owners: NonNullable<Json>
          photos: string[]
          property_type: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          featured?: boolean
          house_rules?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location_text?: string | null
          owner_id: string
          photo_owners?: NonNullable<Json>
          photos?: string[]
          property_type: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          featured?: boolean
          house_rules?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location_text?: string | null
          owner_id?: string
          photo_owners?: NonNullable<Json>
          photos?: string[]
          property_type?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "houses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_contact_settings: {
        Row: {
          contact_opt_in: boolean
          created_at: string
          phone_digits: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_opt_in?: boolean
          created_at?: string
          phone_digits?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          contact_opt_in?: boolean
          created_at?: string
          phone_digits?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_contact_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_earnings_ledger: {
        Row: {
          amount_cents: number
          created_at: string
          description: string
          id: string
          kind: string
          period_month: string
          reason: string | null
          reference_code: string
          related_id: string | null
          statement_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          description: string
          id?: string
          kind: string
          period_month: string
          reason?: string | null
          reference_code: string
          related_id?: string | null
          statement_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string
          id?: string
          kind?: string
          period_month?: string
          reason?: string | null
          reference_code?: string
          related_id?: string | null
          statement_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_earnings_ledger_statement_id_fkey"
            columns: ["statement_id"]
            isOneToOne: false
            referencedRelation: "facilitator_monthly_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_earnings_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_payout_methods: {
        Row: {
          account_last4: string | null
          bank_name: string | null
          created_at: string
          id: string
          is_active: boolean
          method_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          method_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          method_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_payout_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          payout_method: string
          scheduled_for: string
          status: string
          stripe_payout_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          payout_method?: string
          scheduled_for: string
          status?: string
          stripe_payout_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          payout_method?: string
          scheduled_for?: string
          status?: string
          stripe_payout_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_payouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_suspensions: {
        Row: {
          created_at: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      memberships: {
        Row: {
          active: boolean
          created_at: string
          current_period_end: string | null
          kind: string
          stripe_checkout_session_id: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          current_period_end?: string | null
          kind: string
          stripe_checkout_session_id: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          current_period_end?: string | null
          kind?: string
          stripe_checkout_session_id?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          consent_version: string
          created_at: string
          email: string
          exported_at: string | null
          id: string
          member_id: string | null
          opted_in: boolean
          opted_in_at: string | null
          opted_out_at: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_version: string
          created_at?: string
          email: string
          exported_at?: string | null
          id?: string
          member_id?: string | null
          opted_in: boolean
          opted_in_at?: string | null
          opted_out_at?: string | null
          source: string
          updated_at?: string
        }
        Update: {
          consent_version?: string
          created_at?: string
          email?: string
          exported_at?: string | null
          id?: string
          member_id?: string | null
          opted_in?: boolean
          opted_in_at?: string | null
          opted_out_at?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_subscribers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          attempt_count: number
          channel: string
          created_at: string
          error: string | null
          event_id: string | null
          id: string
          payload: Json | null
          recipient_address: string | null
          recipient_key: string
          recipient_user_id: string | null
          schedule_key: string
          scheduled_for: string | null
          sent_at: string | null
          status: string
          template_key: string
          template_version: number
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          channel: string
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          payload?: Json | null
          recipient_address?: string | null
          recipient_key: string
          recipient_user_id?: string | null
          schedule_key: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          template_key: string
          template_version?: number
          timezone?: string | null
        }
        Update: {
          attempt_count?: number
          channel?: string
          created_at?: string
          error?: string | null
          event_id?: string | null
          id?: string
          payload?: Json | null
          recipient_address?: string | null
          recipient_key?: string
          recipient_user_id?: string | null
          schedule_key?: string
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          template_key?: string
          template_version?: number
          timezone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          email: boolean
          in_app: boolean
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email?: boolean
          in_app?: boolean
          type: string
          user_id: string
        }
        Update: {
          email?: boolean
          in_app?: boolean
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number | null
          created_at: string
          currency: string
          id: string
          metadata: NonNullable<Json>
          purpose: string
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          purpose: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          currency?: string
          id?: string
          metadata?: NonNullable<Json>
          purpose?: string
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_enrollments: {
        Row: {
          commitments: NonNullable<Json>
          created_at: string
          held_until: string | null
          id: string
          payment_id: string | null
          pod_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commitments?: NonNullable<Json>
          created_at?: string
          held_until?: string | null
          id?: string
          payment_id?: string | null
          pod_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          commitments?: NonNullable<Json>
          created_at?: string
          held_until?: string | null
          id?: string
          payment_id?: string | null
          pod_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_enrollments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pod_enrollments_pod_id_fkey"
            columns: ["pod_id"]
            isOneToOne: false
            referencedRelation: "pods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pod_enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pods: {
        Row: {
          capacity_members: number
          created_at: string
          created_by: string
          description: string | null
          format: string
          host_id: string
          id: string
          meet_url: string | null
          photo_url: string | null
          status: string
          timezone: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity_members?: number
          created_at?: string
          created_by: string
          description?: string | null
          format?: string
          host_id: string
          id?: string
          meet_url?: string | null
          photo_url?: string | null
          status?: string
          timezone?: string
          title: string
          updated_at?: string
        }
        Update: {
          capacity_members?: number
          created_at?: string
          created_by?: string
          description?: string | null
          format?: string
          host_id?: string
          id?: string
          meet_url?: string | null
          photo_url?: string | null
          status?: string
          timezone?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pods_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age_range: string | null
          arrival_brought_here: string[]
          arrival_completed_at: string | null
          complimentary_access: boolean
          contact: string | null
          created_at: string
          display_name: string | null
          enjoy_meeting: string[]
          enjoy_together: string[]
          gift_excited_to_give: string | null
          gift_loved_gestures: string | null
          id: string
          intentions: string[]
          interest_tags: string[]
          location: string | null
          member_status: string
          membership_tier: string
          moves_around: boolean
          notification_email: string | null
          onboarded_at: string | null
          photo_url: string | null
          profession: string | null
          profile_completed: boolean
          relationship_status: string | null
          show_on_referral_leaderboard: boolean
          skill_tags: string[]
          stripe_customer_id: string | null
          timezone: string | null
          travel_desired: string[]
          travel_frequent: string[]
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
          profile_is_complete: boolean | null
        }
        ComputedFields: "profile_is_complete"
        Insert: {
          age_range?: string | null
          arrival_brought_here?: string[]
          arrival_completed_at?: string | null
          complimentary_access?: boolean
          contact?: string | null
          created_at?: string
          display_name?: string | null
          enjoy_meeting?: string[]
          enjoy_together?: string[]
          gift_excited_to_give?: string | null
          gift_loved_gestures?: string | null
          id: string
          intentions?: string[]
          interest_tags?: string[]
          location?: string | null
          member_status?: string
          membership_tier?: string
          moves_around?: boolean
          notification_email?: string | null
          onboarded_at?: string | null
          photo_url?: string | null
          profession?: string | null
          profile_completed?: boolean
          relationship_status?: string | null
          show_on_referral_leaderboard?: boolean
          skill_tags?: string[]
          stripe_customer_id?: string | null
          timezone?: string | null
          travel_desired?: string[]
          travel_frequent?: string[]
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Update: {
          age_range?: string | null
          arrival_brought_here?: string[]
          arrival_completed_at?: string | null
          complimentary_access?: boolean
          contact?: string | null
          created_at?: string
          display_name?: string | null
          enjoy_meeting?: string[]
          enjoy_together?: string[]
          gift_excited_to_give?: string | null
          gift_loved_gestures?: string | null
          id?: string
          intentions?: string[]
          interest_tags?: string[]
          location?: string | null
          member_status?: string
          membership_tier?: string
          moves_around?: boolean
          notification_email?: string | null
          onboarded_at?: string | null
          photo_url?: string | null
          profession?: string | null
          profile_completed?: boolean
          relationship_status?: string | null
          show_on_referral_leaderboard?: boolean
          skill_tags?: string[]
          stripe_customer_id?: string | null
          timezone?: string | null
          travel_desired?: string[]
          travel_frequent?: string[]
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reflections: {
        Row: {
          body: string
          created_at: string
          id: string
          member_id: string
          question_text: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          member_id?: string
          question_text: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          member_id?: string
          question_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "reflections_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_session_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          host_id: string
          id: string
          message: string | null
          proposed_at: string
          requester_id: string
          skill_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          host_id: string
          id?: string
          message?: string | null
          proposed_at: string
          requester_id: string
          skill_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          host_id?: string
          id?: string
          message?: string | null
          proposed_at?: string
          requester_id?: string
          skill_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_session_requests_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_session_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_session_requests_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          duration_minutes: number | null
          format: string
          id: string
          owner_id: string
          photo_url: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          format: string
          id?: string
          owner_id: string
          photo_url?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          format?: string
          id?: string
          owner_id?: string
          photo_url?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_reconciliation_runs: {
        Row: {
          id: number
          last_run_at: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_run_at?: string
          summary?: NonNullable<Json>
        }
        Update: {
          id?: number
          last_run_at?: string
          summary?: NonNullable<Json>
        }
        Relationships: []
      }
      themes: {
        Row: {
          body: string | null
          created_at: string
          id: string
          image_path: string | null
          kind: string
          period_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          kind: string
          period_key: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          kind?: string
          period_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      virtual_studios: {
        Row: {
          created_at: string
          display_order: number
          facilitator_id: string | null
          guest_link: string
          host_link: string
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order: number
          facilitator_id?: string | null
          guest_link: string
          host_link: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          display_order?: number
          facilitator_id?: string | null
          guest_link?: string
          host_link?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "virtual_studios_facilitator_id_fkey"
            columns: ["facilitator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      credit_balances: {
        Row: {
          balance: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      activate_affiliate: { Args: Record<PropertyKey, never>; Returns: string }
      admin_activity_log: {
        Args: { _before?: string; _limit?: number }
        Returns: {
          action: string
          actor_id: string
          actor_name: string
          detail: string
          occurred_at: string
        }[]
      }
      affiliate_invite_info: {
        Args: { _code: string }
        Returns: {
          inviter_name: string
          inviter_photo: string
        }[]
      }
      affiliate_referral_stats: {
        Args: { _affiliate_id?: string }
        Returns: {
          display_name: string
          earned_cents: number
          joined_at: string
          membership_tier: string
          paid_cents: number
          photo_url: string
          referred_user_id: string
          test_cents: number
        }[]
      }
      apply_referral_refund_deduction: {
        Args: { p_amount_cents?: number; p_payment_id: string }
        Returns: undefined
      }
      assign_event_studio: {
        Args: { p_event_id: string }
        Returns: {
          studio_id: string
          studio_name: string
        }[]
      }
      authorized_public_avatar_paths: {
        Args: { _paths: string[] }
        Returns: string[]
      }
      caller_is_not_suspended: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      caller_manages_event_studio: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      can_read_member_image: {
        Args: { _name: string; _owner: string }
        Returns: boolean
      }
      can_read_public_event_image: { Args: { _name: string }; Returns: boolean }
      can_read_theme_image: {
        Args: { _name: string; _owner: string }
        Returns: boolean
      }
      cancel_rsvp: { Args: { _event_id: string }; Returns: string }
      cancel_series_rsvp: { Args: { _event_id: string }; Returns: string }
      claim_referral: { Args: { _code: string }; Returns: string }
      confirm_my_event_attendance: {
        Args: { _event_id: string }
        Returns: string
      }
      confirm_pod_enrollment: {
        Args: { _enrollment_id: string; _payment_id: string }
        Returns: Json
      }
      ensure_event_host_invite: { Args: { _event_id: string }; Returns: string }
      finalize_event_points_statement: {
        Args: { _period_month: string }
        Returns: {
          created_at: string
          eligible_event_count: number
          eligible_revenue_cents: number
          facilitator_pool_cents: number
          finalized_at: string | null
          id: string
          period_month: string
          rules_version: string
          status: string
          total_event_points: number
          undistributed_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "facilitator_monthly_statements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      freeze_event_rsvp_at_start: {
        Args: { _event_id: string }
        Returns: number
      }
      generate_invite_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_caller_dedicated_studio: {
        Args: Record<PropertyKey, never>
        Returns: {
          studio_id: string
          studio_name: string
        }[]
      }
      get_event_host_studio_link: {
        Args: { p_event_id: string }
        Returns: {
          host_link: string
          studio_name: string
        }[]
      }
      has_event_rsvp: {
        Args: { _event_id: string; _going_only: boolean }
        Returns: boolean
      }
      has_member_payment_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      has_trial_access: { Args: { _user_id: string }; Returns: boolean }
      hold_pod_enrollment: {
        Args: { _commitments: Json; _pod_id: string }
        Returns: Json
      }
      host_contact_info: {
        Args: { _host_id: string }
        Returns: {
          first_name: string
          phone_digits: string
        }[]
      }
      house_booked_ranges: {
        Args: { _house_id: string }
        Returns: {
          check_in: string
          check_out: string
        }[]
      }
      is_event_manager: { Args: { _event_id: string }; Returns: boolean }
      is_full_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      list_directory_members: {
        Args: {
          _badge?: string
          _cursor_created_at?: string
          _cursor_id?: string
          _cursor_rank?: number
          _intention?: string
          _limit?: number
          _location?: string
          _q?: string
        }
        Returns: {
          badges: Json
          created_at: string
          crest_rank: number
          display_name: string
          id: string
          intentions: string[]
          location: string
          photo_url: string
        }[]
      }
      mark_event_rsvps_awaiting_reconfirmation: {
        Args: { _event_id: string }
        Returns: number
      }
      mark_letter_read: {
        Args: { _letter_id: string; _recipient_id: string }
        Returns: string
      }
      member_badges: { Args: { _member_id: string }; Returns: Json }
      member_badges_batch: { Args: { _member_ids: string[] }; Returns: Json }
      my_credit_history: {
        Args: { _before_created?: string; _before_id?: string; _limit?: number }
        Returns: {
          created_at: string
          delta: number
          description: string
          id: string
          note: string
          reason: string
        }[]
      }
      my_credit_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          available: number
          balance: number
          reserved: number
        }[]
      }
      my_earnings_raw: { Args: Record<PropertyKey, never>; Returns: Json }
      open_accounting_paid_member_names: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      open_accounting_pod_payments: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      open_accounting_raw: { Args: { p_start_month: string }; Returns: Json }
      profile_is_complete: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      promote_waitlist: { Args: { _event_id: string }; Returns: undefined }
      public_event_catalog: { Args: Record<PropertyKey, never>; Returns: Json }
      public_event_preview: {
        Args: { _slug: string }
        Returns: {
          capacity: number
          description: string
          ends_at: string
          event_type: string
          format: string
          going_count: number
          host_name: string
          id: string
          is_live: boolean
          live_link: string
          starts_at: string
          timezone: string
          title: string
        }[]
      }
      public_event_preview_v2: {
        Args: { _slug: string }
        Returns: {
          capacity: number
          description: string
          ends_at: string
          event_type: string
          format: string
          going_count: number
          host_name: string
          id: string
          is_live: boolean
          live_link: string
          starts_at: string
          timezone: string
          title: string
          video_url: string
        }[]
      }
      public_houses_catalog: { Args: Record<PropertyKey, never>; Returns: Json }
      public_skills_catalog: { Args: Record<PropertyKey, never>; Returns: Json }
      rebuild_event_point_actions: {
        Args: { _event_id: string }
        Returns: undefined
      }
      record_event_share: { Args: { _event_id: string }; Returns: boolean }
      record_verified_membership: {
        Args: {
          _amount: number
          _customer_id: string
          _kind: string
          _metadata: Json
          _payment_intent: string
          _period_end: string
          _session_id: string
          _subscription_id: string
          _user_id: string
        }
        Returns: undefined
      }
      release_event_studio: { Args: { p_event_id: string }; Returns: undefined }
      remember_event_invite: { Args: { _slug: string }; Returns: string }
      request_booking: {
        Args: {
          _check_in: string
          _check_out: string
          _house_id: string
          _message: string
        }
        Returns: string
      }
      request_skill_session: {
        Args: { _message: string; _proposed_at: string; _skill_id: string }
        Returns: string
      }
      rsvp_event: { Args: { _event_id: string }; Returns: string }
      run_monthly_contribution_conversion: {
        Args: { p_period_month: string }
        Returns: undefined
      }
      schedule_member_payouts: { Args: { p_for?: string }; Returns: number }
      studio_slot_available: {
        Args: { p_ends?: string; p_exclude_event_id?: string; p_starts: string }
        Returns: boolean
      }
      sync_event_contributions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sync_financial_snapshots: {
        Args: { p_start_month: string }
        Returns: undefined
      }
      sync_member_earnings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sync_open_accounting: { Args: { p_as_of?: string }; Returns: undefined }
      update_booking: {
        Args: { _action: string; _booking_id: string }
        Returns: string
      }
      update_pod_details: {
        Args: {
          _description: string
          _encounters: Json
          _meet_url: string
          _pod_id: string
          _timezone: string
          _title: string
        }
        Returns: string
      }
      update_skill_session: {
        Args: { _action: string; _request_id: string }
        Returns: string
      }
      upsert_event_review: {
        Args: {
          _comment?: string
          _completed?: boolean
          _event_id: string
          _rating?: number
          _self_attended: boolean
        }
        Returns: {
          comment: string
          completed: boolean | null
          created_at: string
          event_id: string
          id: string
          rating: number | null
          self_attended: boolean | null
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "event_reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      upsert_provisional_event_points_statement: {
        Args: { _eligible_revenue_cents?: number; _period_month: string }
        Returns: {
          created_at: string
          eligible_event_count: number
          eligible_revenue_cents: number
          facilitator_pool_cents: number
          finalized_at: string | null
          id: string
          period_month: string
          rules_version: string
          status: string
          total_event_points: number
          undistributed_cents: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "facilitator_monthly_statements"
          isOneToOne: true
          isSetofReturn: false
        }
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
    Enums: {},
  },
} as const
