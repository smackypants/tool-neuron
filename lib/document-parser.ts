import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';

export interface ParsedDocument {
  filename: string;
  type: string;
  size: number;
  content: string;
  metadata: Record<string, any>;
}

export class DocumentParser {
  /**
   * Pick a document using Expo's document picker
   */
  static async pickDocument(): Promise<DocumentPicker.DocumentPickerResult> {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'application/pdf', 'text/*'],
        copyToCacheDirectory: true,
      });
      return result;
    } catch (error) {
      console.error('Error picking document:', error);
      throw error;
    }
  }

  /**
   * Parse a document based on its MIME type
   */
  static async parseDocument(uri: string, mimeType: string, name: string): Promise<ParsedDocument> {
    try {
      let content = '';
      const fileInfo = await FileSystem.getInfoAsync(uri);
      const size = fileInfo.exists && 'size' in fileInfo ? fileInfo.size : 0;

      // Handle different file types
      if (mimeType === 'text/plain' || mimeType.startsWith('text/')) {
        content = await this.parseTextFile(uri);
      } else if (mimeType === 'application/pdf') {
        content = await this.parsePDFFile(uri);
      } else {
        // Try to read as text anyway
        try {
          content = await this.parseTextFile(uri);
        } catch {
          throw new Error(`Unsupported file type: ${mimeType}`);
        }
      }

      return {
        filename: name,
        type: mimeType,
        size,
        content,
        metadata: {
          parsedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      console.error('Error parsing document:', error);
      throw error;
    }
  }

  /**
   * Parse a plain text file
   */
  private static async parseTextFile(uri: string): Promise<string> {
    try {
      const content = await FileSystem.readAsStringAsync(uri);
      return content;
    } catch (error) {
      console.error('Error parsing text file:', error);
      throw error;
    }
  }

  /**
   * Parse a PDF file (basic implementation)
   * Note: For production, consider using react-native-pdf or similar
   */
  private static async parsePDFFile(uri: string): Promise<string> {
    try {
      // For now, we'll need to implement basic PDF text extraction
      // This is a placeholder - in production, you'd use a proper PDF library
      // Option 1: Use react-native-pdf-lib (already installed)
      // Option 2: Send to a service for parsing
      // Option 3: Use a web-based PDF.js implementation

      // Temporary: Read as binary and extract text where possible
      const content = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // This is a very basic implementation - replace with proper PDF parsing
      return `[PDF Content - Base64 length: ${content.length}]\nNote: Full PDF parsing not yet implemented. Install and configure react-native-pdf-lib for production use.`;
    } catch (error) {
      console.error('Error parsing PDF file:', error);
      throw error;
    }
  }

  /**
   * Validate if a file type is supported
   */
  static isSupportedType(mimeType: string): boolean {
    const supported = [
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/json',
      'application/pdf',
    ];
    return supported.includes(mimeType) || mimeType.startsWith('text/');
  }

  /**
   * Extract text from various sources
   */
  static async extractTextFromSource(
    source: 'file' | 'text' | 'conversation',
    data: any
  ): Promise<string> {
    switch (source) {
      case 'text':
        return data as string;
      case 'conversation':
        // Extract text from conversation messages
        return data
          .map((msg: any) => `${msg.role}: ${msg.content}`)
          .join('\n\n');
      case 'file':
        // Already parsed
        return data;
      default:
        throw new Error(`Unsupported source: ${source}`);
    }
  }
}
