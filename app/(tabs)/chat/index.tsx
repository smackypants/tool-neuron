import { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text } from 'react-native';
import { Send } from 'lucide-react-native';
import { useAppStore } from '@/lib/store';
import { colors, spacing } from '@/lib/theme';
import { getInferenceEngine } from '@/lib/inference';
import { supabase } from '@/lib/supabase';

export default function ChatScreen() {
  const theme = useAppStore((state) => state.theme);
  const themeColors = colors[theme];
  const ollamaUrl = useAppStore((state) => state.ollamaUrl);
  const activeConversationId = useAppStore((state) => state.activeConversationId);
  const activeModelId = useAppStore((state) => state.activeModelId);
  const messages = useAppStore((state) => state.messages);
  const setMessages = useAppStore((state) => state.setMessages);
  const addMessage = useAppStore((state) => state.addMessage);
  const userId = useAppStore((state) => state.userId);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [modelList, setModelList] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const inferenceEngine = getInferenceEngine(ollamaUrl);

  useEffect(() => {
    const loadModels = async () => {
      try {
        const models = await inferenceEngine.listModels();
        setModelList(models);
        if (models.length > 0 && !selectedModel) {
          setSelectedModel(models[0]);
        }
      } catch (error) {
        console.error('Error loading models:', error);
      }
    };

    loadModels();
  }, [ollamaUrl]);

  useEffect(() => {
    if (activeConversationId && userId) {
      loadConversationMessages();
    }
  }, [activeConversationId]);

  const loadConversationMessages = async () => {
    if (!activeConversationId || !userId) return;

    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', activeConversationId)
        .order('timestamp', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !selectedModel || !activeConversationId) return;

    const userMessage = input.trim();
    setInput('');
    setLoading(true);
    setStreamingText('');

    try {
      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .insert({
          conversation_id: activeConversationId,
          role: 'user',
          content: userMessage,
        })
        .select()
        .single();

      if (messageError) throw messageError;
      if (messageData) addMessage(messageData);

      const conversationMessages = messages.filter(
        (m) => m.conversation_id === activeConversationId
      );
      const systemPrompt =
        conversationMessages.find((m) => m.role === 'system')?.content || 'You are a helpful AI assistant.';

      const assistantMessageContent = await inferenceEngine.generate(
        selectedModel,
        userMessage,
        systemPrompt,
        { temperature: 0.7 },
        (chunk) => {
          setStreamingText((prev) => prev + chunk.token);
        }
      );

      const { data: assistantData, error: assistantError } = await supabase
        .from('messages')
        .insert({
          conversation_id: activeConversationId,
          role: 'assistant',
          content: assistantMessageContent,
        })
        .select()
        .single();

      if (assistantError) throw assistantError;
      if (assistantData) addMessage(assistantData);

      setStreamingText('');
    } catch (error) {
      console.error('Error sending message:', error);
      setStreamingText('');
    } finally {
      setLoading(false);
    }
  };

  const filteredMessages = messages.filter((m) => m.conversation_id === activeConversationId);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeColors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: themeColors.text }]}>AI Chat</Text>
          {selectedModel && (
            <Text style={[styles.modelLabel, { color: themeColors.textSecondary }]}>{selectedModel}</Text>
          )}
        </View>

        <FlatList
          ref={flatListRef}
          data={filteredMessages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item }) => (
            <View
              style={[
                styles.messageBubble,
                {
                  alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                  backgroundColor: item.role === 'user' ? themeColors.primary : themeColors.surface,
                },
              ]}>
              <Text
                style={[
                  styles.messageText,
                  { color: item.role === 'user' ? '#fff' : themeColors.text },
                ]}>
                {item.content}
              </Text>
            </View>
          )}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        {streamingText && (
          <View style={[styles.streamingBubble, { backgroundColor: themeColors.surface }]}>
            <Text style={[styles.messageText, { color: themeColors.text }]}>{streamingText}</Text>
          </View>
        )}

        <View style={[styles.inputContainer, { backgroundColor: themeColors.surface }]}>
          <TextInput
            style={[
              styles.input,
              {
                color: themeColors.text,
                borderColor: themeColors.border,
                backgroundColor: themeColors.background,
              },
            ]}
            placeholder="Message..."
            placeholderTextColor={themeColors.textTertiary}
            value={input}
            onChangeText={setInput}
            multiline
            editable={!loading}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              { backgroundColor: themeColors.primary, opacity: loading ? 0.5 : 1 },
            ]}
            onPress={handleSend}
            disabled={loading || !input.trim()}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Send color="#fff" size={20} strokeWidth={2} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  modelLabel: {
    fontSize: 12,
    marginTop: spacing.xs,
  },
  messagesList: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  messageBubble: {
    maxWidth: '85%',
    padding: spacing.md,
    borderRadius: 12,
    marginVertical: spacing.xs,
  },
  streamingBubble: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  inputContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    maxHeight: 100,
    fontSize: 14,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
