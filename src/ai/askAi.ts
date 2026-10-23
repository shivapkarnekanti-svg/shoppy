import { services, startAppCheck, USE_EMULATORS } from '../firebase'

/** The one place the model is named. Free on the Gemini Developer API (no billing needed). */
export const AI_MODEL = 'gemini-3.5-flash-lite'

/** Sends the request to Gemini through Firebase AI Logic and returns the raw reply text. */
export async function askAi(request: string): Promise<string> {
  if (USE_EMULATORS) {
    await new Promise((r) => setTimeout(r, 300))
    return '2 milk\n1 kg rice\nbananas'
  }
  startAppCheck()
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai')
  const ai = getAI(services().app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    model: AI_MODEL,
    generationConfig: { maxOutputTokens: 600 },
  })
  return (await model.generateContent(request)).response.text()
}
