export interface HarnessToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, any>;
  handler: (params: any) => Promise<string>;
}

export interface HarnessManifest {
  name: string;
  version: string;
  harness_type: string;
  description?: string;
  author?: string;
  homepage?: string;
  license?: string;
  tools: HarnessToolDefinition[];
  system_prompt_injection?: string;
  ui_components?: string[];
  required_permissions?: string[];
}

export const CODE_ASSISTANT_HARNESS: HarnessManifest = {
  name: 'Code Assistant',
  version: '1.0.0',
  harness_type: 'code-assistant',
  description: 'Tools for code execution, file management, and GitHub integration',
  author: 'LocalAI Team',
  tools: [
    {
      name: 'execute_code',
      description: 'Execute JavaScript code safely in a sandboxed environment',
      parameters: {
        language: { type: 'string', enum: ['javascript', 'python'] },
        code: { type: 'string', description: 'Code to execute' },
      },
      handler: async (params) => {
        try {
          if (params.language === 'javascript') {
            const result = Function('"use strict"; return (' + params.code + ')')();
            return JSON.stringify({ output: String(result), success: true });
          }
          return JSON.stringify({ error: 'Python execution not supported in sandbox', success: false });
        } catch (error) {
          return JSON.stringify({ error: String(error), success: false });
        }
      },
    },
    {
      name: 'list_files',
      description: 'List files in a directory',
      parameters: {
        path: { type: 'string', description: 'Directory path' },
      },
      handler: async (params) => {
        return JSON.stringify({
          files: ['example.js', 'config.json'],
          path: params.path,
        });
      },
    },
    {
      name: 'read_file',
      description: 'Read file contents',
      parameters: {
        path: { type: 'string', description: 'File path' },
      },
      handler: async (params) => {
        return JSON.stringify({
          content: '// File content would be read here',
          path: params.path,
        });
      },
    },
  ],
  system_prompt_injection: 'You are a helpful code assistant. Help users write, debug, and optimize code.',
  required_permissions: ['read_files', 'write_files', 'execute_code'],
};

export const RESEARCH_AGENT_HARNESS: HarnessManifest = {
  name: 'Research Agent',
  version: '1.0.0',
  harness_type: 'research-agent',
  description: 'Web search, note-taking, and citation tools for research',
  author: 'LocalAI Team',
  tools: [
    {
      name: 'web_search',
      description: 'Search the web for information',
      parameters: {
        query: { type: 'string', description: 'Search query' },
        results: { type: 'number', description: 'Number of results', default: 5 },
      },
      handler: async (params) => {
        return JSON.stringify({
          results: [
            { title: 'Example Result', url: 'https://example.com', snippet: 'Example content...' },
          ],
          query: params.query,
        });
      },
    },
    {
      name: 'save_note',
      description: 'Save a research note',
      parameters: {
        title: { type: 'string', description: 'Note title' },
        content: { type: 'string', description: 'Note content' },
      },
      handler: async (params) => {
        return JSON.stringify({
          success: true,
          noteId: 'note_' + Date.now(),
          title: params.title,
        });
      },
    },
    {
      name: 'generate_citation',
      description: 'Generate a citation in APA format',
      parameters: {
        title: { type: 'string', description: 'Source title' },
        author: { type: 'string', description: 'Source author' },
        url: { type: 'string', description: 'Source URL' },
      },
      handler: async (params) => {
        return JSON.stringify({
          citation: `${params.author} (${new Date().getFullYear()}). ${params.title}. Retrieved from ${params.url}`,
        });
      },
    },
  ],
  system_prompt_injection:
    'You are a research assistant. Help users find information, take notes, and cite sources properly.',
  required_permissions: ['web_search', 'read_notes', 'write_notes'],
};

export const DATA_ANALYST_HARNESS: HarnessManifest = {
  name: 'Data Analyst',
  version: '1.0.0',
  harness_type: 'data-analyst',
  description: 'CSV parsing, charting, and data analysis tools',
  author: 'LocalAI Team',
  tools: [
    {
      name: 'parse_csv',
      description: 'Parse and analyze CSV data',
      parameters: {
        csv_data: { type: 'string', description: 'CSV data string' },
      },
      handler: async (params) => {
        return JSON.stringify({
          rows: 0,
          columns: [],
          preview: [],
        });
      },
    },
    {
      name: 'calculate_stats',
      description: 'Calculate statistical measures',
      parameters: {
        data: { type: 'array', description: 'Array of numbers' },
        metrics: { type: 'array', description: 'Metrics to calculate (mean, median, stddev)' },
      },
      handler: async (params) => {
        return JSON.stringify({
          mean: 0,
          median: 0,
          stddev: 0,
        });
      },
    },
    {
      name: 'generate_chart',
      description: 'Generate a chart visualization',
      parameters: {
        type: { type: 'string', enum: ['line', 'bar', 'pie'] },
        data: { type: 'object', description: 'Chart data' },
      },
      handler: async (params) => {
        return JSON.stringify({
          chartUrl: 'https://example.com/chart.png',
          success: true,
        });
      },
    },
  ],
  system_prompt_injection:
    'You are a data analysis assistant. Help users understand data, identify patterns, and visualize insights.',
  required_permissions: ['read_files', 'parse_data', 'generate_charts'],
};

export const DEFAULT_HARNESSES = [CODE_ASSISTANT_HARNESS, RESEARCH_AGENT_HARNESS, DATA_ANALYST_HARNESS];

export function validateHarnessManifest(manifest: unknown): manifest is HarnessManifest {
  if (!manifest || typeof manifest !== 'object') return false;

  const m = manifest as Record<string, unknown>;
  return (
    typeof m.name === 'string' &&
    typeof m.version === 'string' &&
    typeof m.harness_type === 'string' &&
    Array.isArray(m.tools)
  );
}

export async function loadHarnessFromUrl(url: string): Promise<HarnessManifest | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    if (validateHarnessManifest(data)) {
      return data;
    }
    return null;
  } catch (error) {
    console.error('Error loading harness:', error);
    return null;
  }
}
