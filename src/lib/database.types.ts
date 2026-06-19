export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      blocks: {
        Row: { blocked_id: string; blocker_id: string; created_at: string }
        Insert: { blocked_id: string; blocker_id: string; created_at?: string }
        Update: { blocked_id?: string; blocker_id?: string; created_at?: string }
        Relationships: []
      }
      matches: {
        Row: { created_at: string; id: string; user_a: string; user_b: string }
        Insert: { created_at?: string; id?: string; user_a: string; user_b: string }
        Update: { created_at?: string; id?: string; user_a?: string; user_b?: string }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          match_id: string
          read_at: string | null
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          match_id: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          match_id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: []
      }
      model_coeffs: {
        Row: {
          bias: number; id: number; n_samples: number; trained_at: string | null
          w_age: number; w_desir: number; w_dist: number; w_recip: number
        }
        Insert: {
          bias?: number; id?: number; n_samples?: number; trained_at?: string | null
          w_age?: number; w_desir?: number; w_dist?: number; w_recip?: number
        }
        Update: {
          bias?: number; id?: number; n_samples?: number; trained_at?: string | null
          w_age?: number; w_desir?: number; w_dist?: number; w_recip?: number
        }
        Relationships: []
      }
      photos: {
        Row: { created_at: string; id: string; position: number; profile_id: string; url: string }
        Insert: { created_at?: string; id?: string; position?: number; profile_id: string; url: string }
        Update: { created_at?: string; id?: string; position?: number; profile_id?: string; url?: string }
        Relationships: []
      }
      profiles: {
        Row: {
          bio: string
          birthdate: string | null
          created_at: string
          desirability: number
          gender: string | null
          id: string
          interested_in: string[]
          is_bot: boolean
          job: string | null
          last_active: string
          latitude: number | null
          longitude: number | null
          max_age: number
          max_distance_km: number
          min_age: number
          name: string
          onboarding_completed: boolean
          updated_at: string
        }
        Insert: {
          bio?: string
          birthdate?: string | null
          created_at?: string
          desirability?: number
          gender?: string | null
          id: string
          interested_in?: string[]
          is_bot?: boolean
          job?: string | null
          last_active?: string
          latitude?: number | null
          longitude?: number | null
          max_age?: number
          max_distance_km?: number
          min_age?: number
          name?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Update: {
          bio?: string
          birthdate?: string | null
          created_at?: string
          desirability?: number
          gender?: string | null
          id?: string
          interested_in?: string[]
          is_bot?: boolean
          job?: string | null
          last_active?: string
          latitude?: number | null
          longitude?: number | null
          max_age?: number
          max_distance_km?: number
          min_age?: number
          name?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      recommendations: {
        Row: { computed_at: string; recommended_id: string; score: number; user_id: string }
        Insert: { computed_at?: string; recommended_id: string; score: number; user_id: string }
        Update: { computed_at?: string; recommended_id?: string; score?: number; user_id?: string }
        Relationships: []
      }
      swipes: {
        Row: { created_at: string; direction: string; id: string; swipee_id: string; swiper_id: string }
        Insert: { created_at?: string; direction: string; id?: string; swipee_id: string; swiper_id: string }
        Update: { created_at?: string; direction?: string; id?: string; swipee_id?: string; swiper_id?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      distance_km: {
        Args: { lat1: number; lat2: number; lon1: number; lon2: number }
        Returns: number
      }
      get_deck: {
        Args: { max_results?: number }
        Returns: {
          bio: string
          birthdate: string
          gender: string
          id: string
          job: string
          latitude: number
          longitude: number
          name: string
          photos: string[]
        }[]
      }
      get_matches: {
        Args: Record<string, never>
        Returns: {
          bio: string
          birthdate: string
          job: string
          last_message: string
          last_message_at: string
          last_message_from_me: boolean
          match_id: string
          matched_at: string
          name: string
          photos: string[]
          profile_id: string
        }[]
      }
      refresh_recommendations: { Args: Record<string, never>; Returns: undefined }
      train_match_model: { Args: { epochs?: number; lr?: number }; Returns: undefined }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
