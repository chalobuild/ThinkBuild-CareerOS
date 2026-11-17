import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../utils/errors';
import { OllamaProvider } from './ollama';
import type { AIProvider } from './provider';

function createProvider(): AIProvider {
  switch (env.AI_PROVIDER) {
    case 'ollama':
    default:
      return new OllamaProvider();
  }
}

const provider = createProvider();

export const aiUnavailable = () =>
  new AppError(503, 'The AI assistant is offline right now. Everything else in CareerOS still works.', 'AI_UNAVAILABLE');

async function ensure() {
  if (!(await provider.isAvailable())) throw aiUnavailable();
}

const clip = (s: string, n = 6000) => (s.length > n ? s.slice(0, n) : s);

async function jsonCall<T extends z.ZodTypeAny>(system: string, user: string, schema: T): Promise<z.infer<T>> {
  await ensure();
  try {
    const raw = await provider.chat(
      [
        { role: 'system', content: `${system}\nRespond with valid JSON only, no prose and no markdown fences.` },
        { role: 'user', content: clip(user) },
      ],
      { json: true },
    );
    return schema.parse(JSON.parse(raw));
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError(502, 'The AI returned an unusable answer. Please try again.', 'AI_BAD_RESPONSE');
  }
}

const strList = z.array(z.string()).default([]);

export const aiService = {
  name: provider.name,
  isAvailable: () => provider.isAvailable(),

  analyzeResume: (resumeText: string, targetRole?: string) =>
    jsonCall(
      'You are an expert technical recruiter reviewing a student resume. Return {"score":0-100,"summary":string,"strengths":string[],"weaknesses":string[],"suggestions":string[]}.',
      `Target role: ${targetRole ?? 'not specified'}\n\nRESUME:\n${resumeText}`,
      z.object({ score: z.number().min(0).max(100), summary: z.string(), strengths: strList, weaknesses: strList, suggestions: strList }),
    ),

  matchJob: (resumeText: string, jobDescription: string) =>
    jsonCall(
      'Compare the resume with the job description. Return {"matchScore":0-100,"matchedSkills":string[],"missingSkills":string[],"advice":string}.',
      `JOB DESCRIPTION:\n${clip(jobDescription, 3000)}\n\nRESUME:\n${clip(resumeText, 3000)}`,
      z.object({ matchScore: z.number().min(0).max(100), matchedSkills: strList, missingSkills: strList, advice: z.string() }),
    ),

  skillGap: (currentSkills: string[], targetRole: string) =>
    jsonCall(
      'Identify skill gaps. Return {"missingSkills":string[],"learningPlan":[{"skill":string,"why":string,"resources":string[]}]}.',
      `Current skills: ${currentSkills.join(', ') || 'none listed'}\nTarget role: ${targetRole}`,
      z.object({
        missingSkills: strList,
        learningPlan: z.array(z.object({ skill: z.string(), why: z.string(), resources: strList })).default([]),
      }),
    ),

  careerGuidance: (profile: { skills: string[]; interests?: string; department?: string; cgpa?: number | null }) =>
    jsonCall(
      'You are a career counsellor for Indian engineering and management students. Return {"paths":[{"title":string,"fit":string,"nextSteps":string[]}]} with 3 paths.',
      JSON.stringify(profile),
      z.object({ paths: z.array(z.object({ title: z.string(), fit: z.string(), nextSteps: strList })).default([]) }),
    ),

  interviewPrep: (role: string, level: string, skills: string[]) =>
    jsonCall(
      'Generate interview preparation material. Return {"questions":[{"question":string,"type":"technical"|"behavioral"|"hr","hint":string}]} with 8 questions.',
      `Role: ${role}\nLevel: ${level}\nSkills: ${skills.join(', ')}`,
      z.object({
        questions: z.array(z.object({ question: z.string(), type: z.string(), hint: z.string() })).default([]),
      }),
    ),

  jobRecommendations: (skills: string[], jobs: { id: string; title: string; companyName: string; skillsRequired: string[] }[]) =>
    jsonCall(
      'Rank the jobs for the candidate. Return {"ranked":[{"id":string,"reason":string}]} ordered best first, max 5.',
      `Candidate skills: ${skills.join(', ')}\nJobs: ${JSON.stringify(jobs)}`,
      z.object({ ranked: z.array(z.object({ id: z.string(), reason: z.string() })).default([]) }),
    ),

  async assistant(history: { role: 'user' | 'assistant'; content: string }[], context: string) {
    await ensure();
    try {
      return await provider.chat([
        {
          role: 'system',
          content: `You are CareerOS Assistant, a concise and practical career coach for college students. Use this student context when helpful:\n${clip(context, 1500)}`,
        },
        ...history.slice(-10),
      ]);
    } catch {
      throw aiUnavailable();
    }
  },
};
