import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Database = {
  public: {
    Tables: {
      conversations: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          model_id: string | null;
          agent_id: string | null;
          system_prompt: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          title: string;
          model_id?: string | null;
          agent_id?: string | null;
          system_prompt?: string | null;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          tool_calls: Record<string, any> | null;
          tool_results: Record<string, any> | null;
          timestamp: string;
        };
        Insert: {
          conversation_id: string;
          role: 'user' | 'assistant' | 'system';
          content: string;
          tool_calls?: Record<string, any> | null;
          tool_results?: Record<string, any> | null;
        };
      };
      models: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          source: 'ollama' | 'huggingface' | 'local';
          model_type: string;
          size_bytes: number | null;
          status: string;
          local_path: string | null;
          remote_url: string | null;
          quantization: string | null;
          context_length: number;
          metadata: Record<string, any>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          name: string;
          source: 'ollama' | 'huggingface' | 'local';
          model_type?: string;
          size_bytes?: number | null;
          status?: string;
          local_path?: string | null;
          remote_url?: string | null;
          quantization?: string | null;
          context_length?: number;
          metadata?: Record<string, any>;
        };
      };
      agents: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          system_prompt: string | null;
          tools_enabled: string[];
          harness_ids: string[];
          config_json: Record<string, any>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          name: string;
          description?: string | null;
          system_prompt?: string | null;
          tools_enabled?: string[];
          harness_ids?: string[];
          config_json?: Record<string, any>;
        };
      };
      extensions: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          harness_type: string;
          repo_url: string | null;
          version: string;
          installed_at: string;
          enabled: boolean;
          manifest_json: Record<string, any>;
          metadata: Record<string, any>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          name: string;
          harness_type: string;
          repo_url?: string | null;
          version: string;
          enabled?: boolean;
          manifest_json: Record<string, any>;
          metadata?: Record<string, any>;
        };
      };
      agent_runs: {
        Row: {
          id: string;
          agent_id: string;
          conversation_id: string | null;
          status: 'running' | 'completed' | 'failed' | 'stopped';
          steps_json: Record<string, any>[];
          final_output: string | null;
          error_message: string | null;
          started_at: string;
          finished_at: string | null;
          total_steps: number;
        };
        Insert: {
          agent_id: string;
          conversation_id?: string | null;
          status?: 'running' | 'completed' | 'failed' | 'stopped';
          steps_json?: Record<string, any>[];
          final_output?: string | null;
          error_message?: string | null;
          total_steps?: number;
        };
      };
    };
  };
};
