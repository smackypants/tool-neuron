/**
 * Real-time Subscriptions Service
 * Provides real-time updates for messages, conversations, and presence using Supabase
 */

import { supabase } from './supabase';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Tables } from './supabase';

export type MessageCallback = (message: Tables['messages']['Row']) => void;
export type ConversationCallback = (conversation: Tables['conversations']['Row']) => void;
export type PresenceCallback = (presence: PresenceState) => void;

export interface PresenceState {
  user_id: string;
  online_at: string;
  status: 'online' | 'away' | 'offline';
}

export class RealtimeService {
  private messageChannel: RealtimeChannel | null = null;
  private conversationChannel: RealtimeChannel | null = null;
  private presenceChannel: RealtimeChannel | null = null;

  /**
   * Subscribe to real-time message updates for a conversation
   */
  subscribeToMessages(conversationId: string, callback: MessageCallback): () => void {
    this.messageChannel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          callback(payload.new as Tables['messages']['Row']);
        }
      )
      .subscribe();

    // Return unsubscribe function
    return () => {
      if (this.messageChannel) {
        supabase.removeChannel(this.messageChannel);
        this.messageChannel = null;
      }
    };
  }

  /**
   * Subscribe to conversation updates for a user
   */
  subscribeToConversations(userId: string, callback: ConversationCallback): () => void {
    this.conversationChannel = supabase
      .channel(`conversations:${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*', // All events: INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'conversations',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            callback({ ...payload.old, deleted: true } as any);
          } else {
            callback(payload.new as Tables['conversations']['Row']);
          }
        }
      )
      .subscribe();

    return () => {
      if (this.conversationChannel) {
        supabase.removeChannel(this.conversationChannel);
        this.conversationChannel = null;
      }
    };
  }

  /**
   * Subscribe to user presence (online/offline status)
   */
  subscribeToPresence(roomId: string, userId: string, callback: PresenceCallback): () => void {
    this.presenceChannel = supabase.channel(`presence:${roomId}`);

    // Track presence
    this.presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = this.presenceChannel?.presenceState();
        if (state) {
          Object.values(state).forEach((presences: any) => {
            presences.forEach((presence: any) => {
              callback(presence);
            });
          });
        }
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        newPresences.forEach((presence: any) => {
          callback(presence);
        });
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        leftPresences.forEach((presence: any) => {
          callback({ ...presence, status: 'offline' });
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await this.presenceChannel?.track({
            user_id: userId,
            online_at: new Date().toISOString(),
            status: 'online',
          });
        }
      });

    return () => {
      if (this.presenceChannel) {
        supabase.removeChannel(this.presenceChannel);
        this.presenceChannel = null;
      }
    };
  }

  /**
   * Broadcast a typing indicator
   */
  async broadcastTyping(conversationId: string, userId: string, isTyping: boolean): Promise<void> {
    const channel = supabase.channel(`typing:${conversationId}`);

    await channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: { user_id: userId, is_typing: isTyping },
        });
      }
    });
  }

  /**
   * Subscribe to typing indicators
   */
  subscribeToTyping(
    conversationId: string,
    callback: (payload: { user_id: string; is_typing: boolean }) => void
  ): () => void {
    const channel = supabase
      .channel(`typing:${conversationId}`)
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        callback(payload);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  /**
   * Update user presence status
   */
  async updatePresenceStatus(roomId: string, status: 'online' | 'away' | 'offline'): Promise<void> {
    if (this.presenceChannel) {
      await this.presenceChannel.track({
        status,
        online_at: new Date().toISOString(),
      });
    }
  }

  /**
   * Unsubscribe from all channels
   */
  unsubscribeAll(): void {
    if (this.messageChannel) {
      supabase.removeChannel(this.messageChannel);
      this.messageChannel = null;
    }
    if (this.conversationChannel) {
      supabase.removeChannel(this.conversationChannel);
      this.conversationChannel = null;
    }
    if (this.presenceChannel) {
      supabase.removeChannel(this.presenceChannel);
      this.presenceChannel = null;
    }
  }
}

let realtimeServiceInstance: RealtimeService | null = null;

export function getRealtimeService(): RealtimeService {
  if (!realtimeServiceInstance) {
    realtimeServiceInstance = new RealtimeService();
  }
  return realtimeServiceInstance;
}
