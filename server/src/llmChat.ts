import Anthropic from '@anthropic-ai/sdk'
import { GoogleGenerativeAI } from '@google/generative-ai'
import type { Part } from '@google/generative-ai'
import OpenAI from 'openai'
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'

export function isAzureConfigured(): boolean {
  const key = process.env.AZURE_OPENAI_API_KEY?.trim()
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT?.trim()
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME?.trim()
  return Boolean(key && endpoint && deployment)
}

function createAzureClient(): OpenAI | null {
  if (!isAzureConfigured()) return null
  const apiKey = process.env.AZURE_OPENAI_API_KEY!.trim()
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT!.trim().replace(/\/$/, '')
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME!.trim()
  const apiVersion =
    process.env.AZURE_OPENAI_API_VERSION?.trim() || '2024-02-15-preview'

  return new OpenAI({
    apiKey,
    baseURL: `${endpoint}/openai/deployments/${deployment}`,
    defaultQuery: { 'api-version': apiVersion },
    defaultHeaders: { 'api-key': apiKey },
  })
}

function createOpenAiClient(): OpenAI | null {
  const apiKey =
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.CURSOR_API_KEY?.trim()
  if (!apiKey) return null
  const baseURL =
    process.env.OPENAI_BASE_URL?.trim() ||
    process.env.CURSOR_OPENAI_BASE_URL?.trim()
  return new OpenAI({
    apiKey,
    baseURL: baseURL || undefined,
  })
}

export function getGeminiApiKey(): string | null {
  return (
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    null
  )
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey())
}

export function isAnthropicConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim())
}

export type LlmProviderKind =
  | 'azure-openai'
  | 'openai'
  | 'anthropic'
  | 'gemini'

/**
 * AI_PROVIDER=gemini | anthropic | claude | openai | azure | auto (default auto).
 * auto: Azure → OpenAI → Anthropic (Claude) → Gemini.
 */
export function resolveLlmProvider(): LlmProviderKind | null {
  const forced = process.env.AI_PROVIDER?.trim().toLowerCase()
  if (forced === 'gemini') {
    return isGeminiConfigured() ? 'gemini' : null
  }
  if (forced === 'anthropic' || forced === 'claude') {
    return isAnthropicConfigured() ? 'anthropic' : null
  }
  if (forced === 'openai' || forced === 'azure') {
    if (isAzureConfigured()) return 'azure-openai'
    if (createOpenAiClient()) return 'openai'
    return null
  }
  if (isAzureConfigured()) return 'azure-openai'
  if (process.env.OPENAI_API_KEY?.trim() || process.env.CURSOR_API_KEY?.trim()) {
    return 'openai'
  }
  if (isAnthropicConfigured()) return 'anthropic'
  if (isGeminiConfigured()) return 'gemini'
  return null
}

export function isLlmConfigured(): boolean {
  return resolveLlmProvider() !== null
}

/** Matn / JSON vazifalar uchun model identifikatori */
export function getChatModelName(): string {
  const p = resolveLlmProvider()
  if (p === 'gemini') {
    return process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-pro-preview'
  }
  if (p === 'anthropic') {
    return (
      process.env.ANTHROPIC_MODEL?.trim() ||
      'claude-haiku-4-5'
    )
  }
  if (p === 'azure-openai') {
    return process.env.AZURE_OPENAI_DEPLOYMENT_NAME!.trim()
  }
  return process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'
}

/** Skrinshot + vision */
export function getVisionModelName(): string {
  const p = resolveLlmProvider()
  if (p === 'gemini') {
    return (
      process.env.GEMINI_VISION_MODEL?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      'gemini-3.1-pro-preview'
    )
  }
  if (p === 'anthropic') {
    return (
      process.env.ANTHROPIC_VISION_MODEL?.trim() ||
      process.env.ANTHROPIC_MODEL?.trim() ||
      'claude-haiku-4-5'
    )
  }
  const explicit = process.env.OPENAI_VISION_MODEL?.trim()
  if (explicit) return explicit
  if (isAzureConfigured()) {
    const v = process.env.AZURE_OPENAI_VISION_DEPLOYMENT?.trim()
    return v || getChatModelName()
  }
  return 'gpt-4o'
}

function normalizeClaudeMediaType(
  raw: string,
): 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' {
  const x = raw.toLowerCase()
  if (x === 'image/jpg' || x === 'image/jpeg') return 'image/jpeg'
  if (x === 'image/png') return 'image/png'
  if (x === 'image/gif') return 'image/gif'
  if (x === 'image/webp') return 'image/webp'
  return 'image/png'
}

function messagesToAnthropicContent(
  messages: ChatCompletionMessageParam[],
  jsonMode: boolean,
): { system: string; blocks: Anthropic.ContentBlockParam[] } {
  const systemChunks: string[] = []
  if (jsonMode) {
    systemChunks.push(
      'Respond with valid JSON only. No markdown code fences, no text before or after the JSON object.',
    )
  }
  const blocks: Anthropic.ContentBlockParam[] = []

  for (const m of messages) {
    if (m.role === 'system') {
      systemChunks.push(
        typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      )
      continue
    }
    if (m.role === 'assistant') {
      const t =
        typeof m.content === 'string'
          ? m.content
          : JSON.stringify(m.content)
      blocks.push({ type: 'text', text: `\n[assistant_previous]:\n${t}\n` })
      continue
    }
    if (m.role === 'user') {
      const c = m.content
      if (typeof c === 'string') {
        blocks.push({ type: 'text', text: c })
      } else if (Array.isArray(c)) {
        for (const item of c) {
          if (item.type === 'text') blocks.push({ type: 'text', text: item.text })
          if (item.type === 'image_url' && item.image_url?.url) {
            const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i.exec(
              item.image_url.url,
            )
            if (match) {
              blocks.push({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: normalizeClaudeMediaType(match[1]),
                  data: match[2],
                },
              })
            }
          }
        }
      }
    }
  }

  return { system: systemChunks.join('\n\n').trim(), blocks }
}

async function anthropicComplete(input: {
  messages: ChatCompletionMessageParam[]
  modelName: string
  temperature: number
  maxTokens?: number
  jsonMode: boolean
}): Promise<string | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim()
  if (!key) return null
  const { system, blocks } = messagesToAnthropicContent(
    input.messages,
    input.jsonMode,
  )
  if (blocks.length === 0) return null

  const client = new Anthropic({ apiKey: key })
  const maxOut = Math.min(Math.max(input.maxTokens ?? 8192, 256), 64_000)

  try {
    const msg = await client.messages.create({
      model: input.modelName,
      max_tokens: maxOut,
      temperature: input.temperature,
      ...(system ? { system } : {}),
      messages: [{ role: 'user', content: blocks }],
    })
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim()
    return text || null
  } catch {
    return null
  }
}

function messagesToGeminiParts(messages: ChatCompletionMessageParam[]): {
  system: string
  userParts: Part[]
} {
  const systemChunks: string[] = []
  const userParts: Part[] = []

  for (const m of messages) {
    if (m.role === 'system') {
      systemChunks.push(
        typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
      )
      continue
    }
    if (m.role === 'user') {
      const c = m.content
      if (typeof c === 'string') {
        userParts.push({ text: c })
      } else if (Array.isArray(c)) {
        for (const item of c) {
          if (item.type === 'text') userParts.push({ text: item.text })
          if (item.type === 'image_url' && item.image_url?.url) {
            const url = item.image_url.url
            const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/i.exec(
              url,
            )
            if (match) {
              userParts.push({
                inlineData: { mimeType: match[1], data: match[2] },
              })
            }
          }
        }
      }
      continue
    }
    if (m.role === 'assistant') {
      const t =
        typeof m.content === 'string'
          ? m.content
          : JSON.stringify(m.content)
      userParts.push({ text: `\n[assistant]: ${t}\n` })
    }
  }

  return { system: systemChunks.join('\n\n').trim(), userParts }
}

async function geminiComplete(input: {
  messages: ChatCompletionMessageParam[]
  modelName: string
  temperature: number
  maxOutputTokens?: number
  jsonMode: boolean
}): Promise<string | null> {
  const key = getGeminiApiKey()
  if (!key) return null
  const { system, userParts } = messagesToGeminiParts(input.messages)
  if (userParts.length === 0) return null

  const genAI = new GoogleGenerativeAI(key)
  const run = async (jsonMode: boolean) => {
    const model = genAI.getGenerativeModel({
      model: input.modelName,
      systemInstruction: system || undefined,
      generationConfig: {
        temperature: input.temperature,
        maxOutputTokens: input.maxOutputTokens ?? 8192,
        ...(jsonMode ? { responseMimeType: 'application/json' as const } : {}),
      },
    })
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: userParts }],
    })
    const text = result.response.text()
    return text?.trim() || null
  }

  try {
    return await run(input.jsonMode)
  } catch {
    if (input.jsonMode) {
      try {
        return await run(false)
      } catch {
        return null
      }
    }
    return null
  }
}

export type LlmChatOptions = {
  messages: ChatCompletionMessageParam[]
  model: string
  temperature: number
  max_tokens?: number
  response_format?: { type: 'json_object' }
}

/**
 * OpenAI, Anthropic Claude, yoki Gemini orqali bir xil chat completion (JSON va multimodal).
 */
export async function llmChatCompletion(
  opts: LlmChatOptions,
): Promise<string | null> {
  const provider = resolveLlmProvider()
  if (!provider) return null

  if (provider === 'gemini') {
    return geminiComplete({
      messages: opts.messages,
      modelName: opts.model,
      temperature: opts.temperature,
      maxOutputTokens: opts.max_tokens,
      jsonMode: opts.response_format?.type === 'json_object',
    })
  }

  if (provider === 'anthropic') {
    return anthropicComplete({
      messages: opts.messages,
      modelName: opts.model,
      temperature: opts.temperature,
      maxTokens: opts.max_tokens,
      jsonMode: opts.response_format?.type === 'json_object',
    })
  }

  const client = createAzureClient() ?? createOpenAiClient()
  if (!client) return null

  const base = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature,
    ...(opts.max_tokens != null ? { max_tokens: opts.max_tokens } : {}),
  } as const

  try {
    const res = await client.chat.completions.create({
      ...base,
      ...(opts.response_format
        ? { response_format: opts.response_format }
        : {}),
    })
    return res.choices[0]?.message?.content?.trim() ?? null
  } catch {
    if (opts.response_format) {
      const res = await client.chat.completions.create({ ...base })
      return res.choices[0]?.message?.content?.trim() ?? null
    }
    return null
  }
}
