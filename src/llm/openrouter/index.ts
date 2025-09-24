import type { ChatOpenAICallOptions, OpenAIClient } from '@langchain/openai';
import type {
  AIMessageChunk,
  HumanMessageChunk,
  SystemMessageChunk,
  FunctionMessageChunk,
  ToolMessageChunk,
  ChatMessageChunk,
} from '@langchain/core/messages';
import { ChatOpenAI } from '@/llm/openai';

export interface ChatOpenRouterCallOptions extends ChatOpenAICallOptions {
  include_reasoning?: boolean;
  autoRouter?: boolean;
  zdr?: boolean;
}

export class ChatOpenRouter extends ChatOpenAI {
  private autoRouter: boolean;
  private zdr: boolean;
  private actualModelUsed: string | null = null;
  private _modelIndicatorSent = false;
  private _rawModelDetected: string | null = null;

  constructor(_fields: Partial<ChatOpenRouterCallOptions>) {
    const { include_reasoning, autoRouter, zdr, ...fields } = _fields;

    // Add ZDR header if enabled
    const configuration: any = { ...(fields as any).configuration };
    if (zdr) {
      configuration.clientConfig = configuration.clientConfig || {};
      configuration.clientConfig.defaultHeaders = {
        ...configuration.clientConfig.defaultHeaders,
        'X-OpenRouter-ZDR': 'true',
      };
    }

    super({
      ...fields,
      configuration,
      modelKwargs: {
        include_reasoning,
      },
    });

    this.autoRouter = autoRouter || false;
    this.zdr = zdr || false;
  }

  /**
   * Override completionWithRetry to intercept the raw OpenRouter response
   */
  async completionWithRetry(request: any, options?: any): Promise<any> {
    const logger = console; // Use console for logging in package
    const self = this; // Capture 'this' context

    // If auto-router is enabled and streaming, we need to intercept the response
    if (this.autoRouter && request.stream) {
      // Store original fetch to intercept response
      const originalFetch = (this as any).caller?.fetch || globalThis.fetch;
      let modelDetected = false;

      // Temporarily override fetch to intercept the streaming response
      const interceptedFetch = async (...args: any[]) => {
        const response = await originalFetch(...args);

        // Create a new response that intercepts the stream
        const originalBody = response.body;
        if (originalBody && !modelDetected) {
          const reader = originalBody.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          // Create a new readable stream that processes chunks
          const stream = new ReadableStream({
            async start(controller) {
              try {
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;

                  // Pass through the original chunk
                  controller.enqueue(value);

                  // Decode and look for model info if not detected yet
                  if (!modelDetected) {
                    const text = decoder.decode(value, { stream: true });
                    buffer += text;

                    // Look for model in SSE data
                    const lines = buffer.split('\n');
                    for (const line of lines) {
                      if (line.startsWith('data: ') && line.includes('"model":')) {
                        try {
                          const data = JSON.parse(line.substring(6));
                          if (data.model && data.model !== 'openrouter/auto') {
                            self._rawModelDetected = data.model;
                            self.actualModelUsed = data.model;
                            modelDetected = true;
                            logger.info('[ChatOpenRouter] Auto-router detected model from stream:', data.model);
                            break;
                          }
                        } catch (e) {
                          // Not valid JSON, continue
                        }
                      }
                    }
                    // Keep last incomplete line in buffer
                    buffer = lines[lines.length - 1];
                  }
                }
                controller.close();
              } catch (error) {
                controller.error(error);
              }
            }
          });

          // Return a new response with our intercepted stream
          return new Response(stream, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          });
        }

        return response;
      };

      // Override fetch temporarily
      if ((this as any).caller?.fetch) {
        (this as any).caller.fetch = interceptedFetch;
      } else {
        globalThis.fetch = interceptedFetch;
      }

      try {
        const result = await super.completionWithRetry(request, options);
        return result;
      } finally {
        // Restore original fetch
        if ((this as any).caller?.fetch) {
          (this as any).caller.fetch = originalFetch;
        } else {
          globalThis.fetch = originalFetch;
        }
      }
    }

    // Non-streaming or non-auto-router, proceed normally
    return super.completionWithRetry(request, options);
  }

  static lc_name(): 'LibreChatOpenRouter' {
    return 'LibreChatOpenRouter';
  }

  protected override _convertOpenAIDeltaToBaseMessageChunk(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delta: Record<string, any>,
    rawResponse: OpenAIClient.ChatCompletionChunk,
    defaultRole?:
      | 'function'
      | 'user'
      | 'system'
      | 'developer'
      | 'assistant'
      | 'tool'
  ):
    | AIMessageChunk
    | HumanMessageChunk
    | SystemMessageChunk
    | FunctionMessageChunk
    | ToolMessageChunk
    | ChatMessageChunk {
    const messageChunk = super._convertOpenAIDeltaToBaseMessageChunk(
      delta,
      rawResponse,
      defaultRole
    );
    messageChunk.additional_kwargs.reasoning = delta.reasoning;

    // If auto-router detected a model, send indicator
    if (this.autoRouter && this._rawModelDetected && !this._modelIndicatorSent && delta.content) {
      // Prepend model indicator to the first content chunk
      if (messageChunk.content) {
        messageChunk.content = `\n[OPENROUTER_MODEL:${this._rawModelDetected}]\n${messageChunk.content}`;
        this._modelIndicatorSent = true;
      }
    }

    return messageChunk;
  }
}