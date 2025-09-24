# LibreChat Agents - OpenRouter Enhanced Fork

This is an enhanced fork of [@librechat/agents](https://github.com/danny-avila/agents) that adds advanced OpenRouter support for the [LibreChat-OpenRouter integration project](https://github.com/biostochastics/LibreChat).

## 🎯 Purpose

This fork enables full OpenRouter functionality in LibreChat's Agent system, specifically:
- **Auto-Router™ Model Detection**: Real-time detection and display of which model Auto-Router selected
- **Zero Data Retention (ZDR)**: Privacy-focused mode that ensures conversations aren't stored
- **Proper LangChain Integration**: Seamless integration with LibreChat's agent architecture

## 🚀 Key Enhancements

### 1. Auto-Router Model Detection
Our enhanced `ChatOpenRouter` class intercepts OpenRouter's streaming responses to detect which model the Auto-Router selected, then sends this information back to the UI for display.

```typescript
// Automatically detects model when using openrouter/auto
const instance = new ChatOpenRouter({
  model: 'openrouter/auto',
  autoRouter: true,  // Enable auto-router detection
});
```

### 2. Zero Data Retention (ZDR) Support
Adds proper header support for OpenRouter's ZDR feature:

```typescript
// Enable ZDR for privacy
const instance = new ChatOpenRouter({
  zdr: true,  // Adds X-OpenRouter-ZDR: true header
});
```

### 3. Stream Interception
Our implementation intercepts the fetch stream to detect the actual model used without disrupting the message flow:

```typescript
// Intercepts streaming responses to detect model
async completionWithRetry(request: any, options?: any): Promise<any> {
  // ... intercepts and processes stream to detect model
}
```

## 📁 Modified Files

- **`src/llm/openrouter/index.ts`**: Complete rewrite with auto-router detection and ZDR support
- **`src/index.ts`**: Added ChatOpenRouter export for LibreChat integration
- **`package.json`**: Updated version to `2.4.80-openrouter.1`

## 🔧 Installation

### For Development (npm link)
```bash
# Clone this fork
git clone https://github.com/yourusername/librechat-agents-openrouter.git
cd librechat-agents-openrouter

# Install dependencies and build
npm install
npm run build

# Create global link
npm link

# In your LibreChat directory
cd /path/to/LibreChat
npm link @librechat/agents
```

### For Production
```bash
# In your LibreChat directory, install from GitHub
npm install github:yourusername/librechat-agents-openrouter#main
```

## 🏗️ Architecture

This fork works in conjunction with LibreChat's dual OpenRouter implementation:

```mermaid
graph TD
    A[User Message] --> B{Chat Type}
    B -->|Direct Chat| C[OpenRouterClient]
    B -->|Agent Chat| D[ChatOpenRouter]

    C --> E[OpenRouter API]
    D --> F[@langchain/openai]
    F --> E

    E -->|Response| G[Model Detection]
    G -->|Direct| H[Parse Response]
    G -->|Agent| I[Stream Interception]

    H --> J[Display Model]
    I --> J
```

## 🔄 Integration with LibreChat-OpenRouter

This fork is designed to work with the [LibreChat-OpenRouter](https://github.com/biostochastics/LibreChat) fork, which implements:

1. **Native OpenRouter Provider**: Direct chat implementation
2. **Agent Integration**: Uses this forked package for agent support
3. **Unified Model Detection**: Both paths support auto-router model display
4. **Complete ZDR Support**: Privacy features work across all chat types

## 🧪 Testing

Run the included test to verify the enhancements:

```bash
# In LibreChat directory
node test-forked-agents.js
```

Expected output:
```
✅ ChatOpenRouter found in @librechat/agents
✅ autoRouter property exists
✅ zdr property exists
✅ Our custom completionWithRetry implementation is present
```

## 📝 Key Changes from Original

### ChatOpenRouter Class
```typescript
export class ChatOpenRouter extends ChatOpenAI {
  private autoRouter: boolean;
  private zdr: boolean;
  private actualModelUsed: string | null = null;
  private _modelIndicatorSent = false;
  private _rawModelDetected: string | null = null;

  constructor(_fields: Partial<ChatOpenRouterCallOptions>) {
    // ... handles autoRouter and zdr flags
  }

  async completionWithRetry(request: any, options?: any): Promise<any> {
    // ... intercepts stream for model detection
  }
}
```

### Model Detection
The implementation watches for OpenRouter's model information in the SSE stream:
```javascript
if (line.startsWith('data: ') && line.includes('"model":')) {
  const data = JSON.parse(line.substring(6));
  if (data.model && data.model !== 'openrouter/auto') {
    this.actualModelUsed = data.model;
    // Send model indicator to UI
  }
}
```

## 🤝 Contributing

This fork is part of the LibreChat-OpenRouter project. Contributions should:
1. Maintain compatibility with LibreChat's architecture
2. Preserve existing @librechat/agents functionality
3. Focus on OpenRouter-specific enhancements

## 📜 License

This fork maintains the original MIT license from @librechat/agents.

## 🙏 Credits

- Original [@librechat/agents](https://github.com/danny-avila/agents) by [Danny Avila](https://github.com/danny-avila)
- OpenRouter enhancements for [LibreChat-OpenRouter](https://github.com/biostochastics/LibreChat) integration

## 🔗 Related Projects

- [LibreChat](https://github.com/danny-avila/LibreChat) - Original LibreChat project
- [LibreChat-OpenRouter](https://github.com/biostochastics/LibreChat) - Enhanced fork with native OpenRouter support
- [OpenRouter](https://openrouter.ai) - Unified API for multiple LLM providers

---

*This fork enables the full potential of OpenRouter within LibreChat's agent system, bringing auto-router intelligence and privacy features to AI conversations.*