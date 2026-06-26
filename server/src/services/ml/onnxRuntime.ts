import { InferenceSession } from "onnxruntime-node";

export type OnnxSession = InferenceSession;

export async function createSession(filePath: string): Promise<OnnxSession> {
  return InferenceSession.create(filePath);
}
