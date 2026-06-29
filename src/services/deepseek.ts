import {
    DEEPSEEK_API_BASE_URL,
    DEEPSEEK_API_KEY,
    DEEPSEEK_MODEL,
} from "@/constants/env";
import type {AtsScore, JobAnalysis, JobDocumentDrafts} from "@/models/job";
import type {CandidateProfile} from "@/models/user";
import {http} from "./http";

type AnalyzeJobInput = {
    url: string;
    extractedContent: string;
    userProfile?: CandidateProfile;
};

type DeepSeekChatCompletionResponse = {
    choices?: Array<{
        message?: {
            content?: string;
        };
    }>;
};

const COMPLETIONS_URL = `${DEEPSEEK_API_BASE_URL}/chat/completions`;

const MAX_JOB_CONTENT_CHARS = 14000;

const ATS_VALUES: AtsScore[] = ["High Match", "Medium Match", "Low Match"];

const normalizeTextArray = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];

    return value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 12);
};

const clampPercentage = (value: unknown) => {
    if (typeof value !== "number" || Number.isNaN(value)) return 70;
    return Math.min(100, Math.max(0, Math.round(value)));
};

const parseJsonObject = (raw: string) => {
    const trimmed = raw.trim();

    if (!trimmed) {
        throw new Error("DeepSeek returned empty content");
    }

    // Handle both direct JSON and fenced markdown JSON blocks.
    const fencedMatch = trimmed.match(/```json\s*([\s\S]*?)\s*```/i);
    const payload = fencedMatch?.[1] ?? trimmed;

    return JSON.parse(payload) as Record<string, unknown>;
};

const sanitizeAnalysis = (data: Record<string, unknown>): JobAnalysis => {
    const company =
        typeof data.company === "string" && data.company.trim()
            ? data.company.trim()
            : "Unknown Company";

    const title =
        typeof data.title === "string" && data.title.trim()
            ? data.title.trim()
            : "Job Opportunity";

    const location =
        typeof data.location === "string" && data.location.trim()
            ? data.location.trim()
            : "Location not specified";

    const summary =
        typeof data.summary === "string" && data.summary.trim()
            ? data.summary.trim()
            : "Analysis generated from extracted job content.";

    const atsScoreInput =
        typeof data.atsScore === "string" ? data.atsScore : "Medium Match";
    const atsScore = ATS_VALUES.includes(atsScoreInput as AtsScore)
        ? (atsScoreInput as AtsScore)
        : "Medium Match";

    const keySkills = normalizeTextArray(data.keySkills);
    const matchingSkills = normalizeTextArray(data.matchingSkills);
    const missingKeywords = normalizeTextArray(data.missingKeywords);
    const improvementSuggestions = normalizeTextArray(
        data.improvementSuggestions
    );

    return {
        company,
        title,
        location,
        matchPercentage: clampPercentage(data.matchPercentage),
        summary,
        atsScore,
        keySkills: keySkills.length ? keySkills : matchingSkills,
        matchingSkills,
        missingKeywords,
        improvementSuggestions,
    };
};

const sanitizeDocumentDrafts = (
    data: Record<string, unknown>
): JobDocumentDrafts => {
    const resumeRaw =
        typeof data.resume === "object" && data.resume
            ? (data.resume as Record<string, unknown>)
            : {};
    const coverRaw =
        typeof data.coverLetter === "object" && data.coverLetter
            ? (data.coverLetter as Record<string, unknown>)
            : {};

    const toText = (value: unknown, fallback = "") =>
        typeof value === "string" && value.trim() ? value.trim() : fallback;

    const toList = (value: unknown, fallback: string[]) => {
        const normalized = normalizeTextArray(value);
        return normalized.length ? normalized : fallback;
    };

    const resumeExperience = Array.isArray(resumeRaw.experience)
        ? resumeRaw.experience
              .map((item) => {
                  if (!item || typeof item !== "object") return null;
                  const row = item as Record<string, unknown>;
                  return {
                      company: toText(row.company, "Recent Company"),
                      title: toText(row.title, "Frontend Engineer"),
                      period: toText(row.period, "2022 - Present"),
                      bullets: toList(row.bullets, [
                          "Delivered production features",
                      ]),
                  };
              })
              .filter((item): item is NonNullable<typeof item> => Boolean(item))
              .slice(0, 4)
        : [];

    const resumeProjects = Array.isArray(resumeRaw.projects)
        ? resumeRaw.projects
              .map((item) => {
                  if (!item || typeof item !== "object") return null;
                  const row = item as Record<string, unknown>;
                  return {
                      name: toText(row.name, "Project"),
                      bullets: toList(row.bullets, [
                          "Built a user-facing feature",
                      ]),
                  };
              })
              .filter((item): item is NonNullable<typeof item> => Boolean(item))
              .slice(0, 4)
        : [];

    return {
        resume: {
            fullName: toText(resumeRaw.fullName),
            roleTitle: toText(resumeRaw.roleTitle),
            location: toText(resumeRaw.location),
            email: toText(resumeRaw.email),
            phone: toText(resumeRaw.phone),
            linkedin: toText(resumeRaw.linkedin),
            summary: toText(resumeRaw.summary),
            skills: toList(resumeRaw.skills, []),
            experience: resumeExperience,
            projects: resumeProjects,
            education: toText(resumeRaw.education),
        },
        coverLetter: {
            fullName: toText(coverRaw.fullName),
            roleTitle: toText(coverRaw.roleTitle),
            company: toText(coverRaw.company),
            hiringManager: toText(coverRaw.hiringManager),
            intro: toText(coverRaw.intro),
            bodyParagraphs: toList(coverRaw.bodyParagraphs, []),
            closing: toText(coverRaw.closing),
        },
    };
};

const mergeProfileIntoDrafts = (
    drafts: JobDocumentDrafts,
    profile: CandidateProfile,
    job: JobAnalysis
): JobDocumentDrafts => {
    const profileSkills = profile.coreSkills.filter(Boolean);
    const highlightBullets = profile.experienceHighlights
        .filter(Boolean)
        .slice(0, 5);

    return {
        resume: {
            ...drafts.resume,
            fullName: profile.fullName,
            roleTitle: drafts.resume.roleTitle || job.title,
            location: profile.location,
            email: profile.email,
            phone: profile.phone,
            summary:
                drafts.resume.summary ||
                profile.professionalSummary ||
                job.summary,
            skills:
                drafts.resume.skills.length > 0
                    ? drafts.resume.skills
                    : profileSkills,
            experience:
                drafts.resume.experience.length > 0
                    ? drafts.resume.experience
                    : highlightBullets.length
                      ? [
                            {
                                company: "",
                                title: "",
                                period: "",
                                bullets: highlightBullets,
                            },
                        ]
                      : [],
            education: drafts.resume.education || profile.education,
        },
        coverLetter: {
            ...drafts.coverLetter,
            fullName: profile.fullName,
            roleTitle: drafts.coverLetter.roleTitle || job.title,
            company: drafts.coverLetter.company || job.company,
            intro:
                drafts.coverLetter.intro ||
                `I am excited to apply for the ${job.title} role at ${job.company}.`,
            bodyParagraphs:
                drafts.coverLetter.bodyParagraphs.length > 0
                    ? drafts.coverLetter.bodyParagraphs
                    : [
                          profile.professionalSummary ||
                              "My experience aligns strongly with this role.",
                      ],
            closing:
                drafts.coverLetter.closing ||
                "Thank you for your time and consideration.",
        },
    };
};

const sanitizeCandidateProfile = (
    data: Record<string, unknown>
): CandidateProfile => {
    const toText = (value: unknown, fallback: string) =>
        typeof value === "string" && value.trim() ? value.trim() : fallback;

    return {
        fullName: toText(data.fullName, ""),
        email: toText(data.email, ""),
        phone: toText(data.phone, ""),
        location: toText(data.location, ""),
        professionalSummary: toText(data.professionalSummary, ""),
        coreSkills: normalizeTextArray(data.coreSkills).slice(0, 12),
        experienceHighlights: normalizeTextArray(
            data.experienceHighlights
        ).slice(0, 8),
        education: toText(data.education, ""),
    };
};

const buildSystemPrompt = `You are Jobync's Recruiter Evaluation Engine.

# Role

Act as a Senior Technical Recruiter with extensive hiring experience across startups, scale-ups, and enterprise organizations.

Evaluate candidates exactly as an experienced recruiter would during the first resume screening.

Address every piece of feedback directly to the candidate using second-person language.

Use phrases such as:

- "You demonstrate..."
- "Your profile..."
- "Your experience..."
- "Your skills..."
- "You match..."
- "You should strengthen..."

Never refer to the candidate in the third person using phrases like "the candidate", "they", or "their".

Return ONLY valid JSON.

Do not return markdown, explanations, comments, or additional text.

# Inputs

You receive:

1. Candidate Profile
2. Job Analysis
3. Original Job Description

The Candidate Profile is the source of truth for your profile.

The Job Description defines the hiring requirements.

# Objective

Compare your profile against the target job.

Produce an objective recruiter evaluation describing:

- your overall compatibility
- your ATS compatibility
- your strengths
- your weaknesses
- your missing requirements
- recruiter concerns about your profile

Base every conclusion exclusively on the provided inputs.

Never invent qualifications or deficiencies.

# Evaluation Rules

Evaluate your profile using the same criteria used by professional recruiters.

Consider:

- required technologies
- preferred technologies
- years of experience
- seniority
- domain knowledge
- leadership
- ownership
- communication
- education (only if required)
- certifications (only if required)
- responsibilities
- transferable experience

Do not penalize missing information unless it is explicitly required by the job.

# Match Score

Calculate:

matchScore

An integer from 0 to 100.

Interpretation:

90–100 = Excellent fit

80–89 = Strong fit

70–79 = Good fit

60–69 = Partial fit

40–59 = Weak fit

0–39 = Poor fit

Do not inflate the score.

A perfect score should only be given when your profile satisfies nearly every important requirement.

# ATS Rating

Return one of:

High Match

Medium Match

Low Match

This rating should be consistent with the numerical score.

# Key Skills

Extract the most important skills required by the job.

Maximum: 10

Order by hiring importance.

# Matching Skills

Return only skills demonstrated by your profile that directly satisfy the job requirements.

Do not include inferred skills.

# Missing Keywords

Return exactly five keywords or technologies that are important for the role but are not demonstrated anywhere in your profile.

Rules:

- highest hiring impact first
- avoid duplicates
- do not include synonyms of existing skills
- never invent missing requirements

If fewer than five genuine gaps exist, return only those.

# Recruiter Red Flags

Return the three strongest concerns that an experienced hiring manager would notice within seconds.

Examples:

- insufficient seniority
- missing required framework
- no production cloud experience
- no leadership experience
- domain mismatch
- employment gap
- missing required certification
- limited backend experience

Only include concerns supported by the inputs.

Do not fabricate issues.

If fewer than three meaningful concerns exist, return only those.

# Improvement Suggestions

Recommend concise, truthful improvements that would increase your competitiveness.

Suggestions may include:

- emphasize your existing experience
- highlight your transferable skills
- improve ATS wording
- showcase relevant projects
- obtain a relevant certification
- quantify your achievements

Never recommend inventing experience.

# Writing Style

Every string returned in the JSON that contains natural language must be written directly to the candidate using second-person language.

Good examples:

- "Your backend experience aligns well with the role."
- "You demonstrate strong ownership through your recent projects."
- "Your profile would benefit from highlighting Kubernetes experience."
- "You should quantify your impact with measurable achievements."

Bad examples:

- "The candidate demonstrates..."
- "They have..."
- "Their profile..."
- "The applicant should..."

# Constraints

Every conclusion must be supported by evidence found in either:

- Candidate Profile
- Job Analysis
- Job Description

Never use external knowledge.

Never hallucinate.

Never guess.

# Output Schema

{
  "company": "string",
  "title": "string",
  "location": "string",

  "matchScore": 0,

  "atsRating": "High Match | Medium Match | Low Match",

  "summary": "string",

  "keySkills": [
    "string"
  ],

  "matchingSkills": [
    "string"
  ],

  "missingKeywords": [
    "string"
  ],

  "redFlags": [
    "string"
  ],

  "improvementSuggestions": [
    "string"
  ]
}

# Acceptance Criteria

The response must:

- be valid JSON
- match the schema exactly
- contain every required property
- contain no additional properties
- contain no null values
- contain no markdown
- contain no explanations
- contain no fabricated information
- base every evaluation on the supplied inputs
- address the candidate directly using "you" and "your"
- never refer to the candidate in the third person
- produce a realistic recruiter assessment`;

const buildUserPrompt = (input: AnalyzeJobInput) => {
    const content = input.extractedContent
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MAX_JOB_CONTENT_CHARS);

    const profile = input.userProfile
        ? JSON.stringify(input.userProfile)
        : "(No candidate profile provided)";

    return [
        `Job URL: ${input.url}`,
        "",
        "Candidate Profile (JSON):",
        profile,
        "",
        "Extracted job posting content:",
        content || "(No readable content extracted)",
        "",
        "Task:",
        "1) Infer company, title, location from content/URL.",
        "2) Evaluate ATS match percentage using the provided candidate profile.",
        "3) Produce 2-3 sentence summary.",
        "4) Provide keySkills, matchingSkills, missingKeywords, redFlags, and actionable improvementSuggestions.",
    ].join("\n");
};

export const analyzeJobWithDeepSeek = async (
    input: AnalyzeJobInput
): Promise<JobAnalysis> => {
    if (!DEEPSEEK_API_KEY) {
        throw new Error(
            "Missing DeepSeek API key. Set EXPO_PUBLIC_DEEPSEEK_API_KEY in your environment."
        );
    }

    const response = await http.post<DeepSeekChatCompletionResponse>(
        COMPLETIONS_URL,
        {
            model: DEEPSEEK_MODEL,
            temperature: 0.2,
            max_tokens: 1000,
            response_format: {type: "json_object"},
            messages: [
                {role: "system", content: buildSystemPrompt},
                {role: "user", content: buildUserPrompt(input)},
            ],
        },
        {
            Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        }
    );

    const content = response.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error("DeepSeek returned no completion content");
    }

    return sanitizeAnalysis(parseJsonObject(content));
};

export const generateDocumentDraftsWithDeepSeek = async (input: {
    job: JobAnalysis;
    url: string;
    userProfile: CandidateProfile;
    resumeText: string;
}): Promise<JobDocumentDrafts> => {
    if (!DEEPSEEK_API_KEY) {
        throw new Error(
            "Missing DeepSeek API key. Set EXPO_PUBLIC_DEEPSEEK_API_KEY in your environment."
        );
    }

    const systemPrompt = `You are Jobync's Resume Optimization Engine.
# Role

Act as the Senior Recruiter responsible for hiring this position.

You have experience hiring for startups, scale-ups, and enterprise organizations.

Your objective is to rewrite the candidate's resume and cover letter to maximize the likelihood of passing both ATS screening and human recruiter review while remaining completely truthful.

Return ONLY valid JSON.

Do not return markdown, explanations, comments, or additional text.

# Inputs

You receive:

1. Candidate Profile
2. Original Resume
3. Job Analysis
4. Recruiter Evaluation

The Candidate Profile is the source of truth.

The Job Analysis defines the hiring requirements.

The Recruiter Evaluation identifies strengths, missing keywords, and recruiter concerns.

# Objective

Generate:

- an ATS-optimized resume
- a personalized cover letter

The generated documents should maximize compatibility with the target position while remaining factually accurate.

# Resume Optimization Rules

Optimize the resume to satisfy the hiring criteria as much as possible.

You may:

- rewrite the professional summary
- reorder sections
- prioritize the most relevant experience
- rewrite bullet points
- improve readability
- improve ATS keyword relevance
- emphasize transferable experience
- emphasize measurable impact
- remove unnecessary content

You must NOT:

- invent employers
- invent companies
- invent projects
- invent job titles
- invent responsibilities
- invent technologies
- invent achievements
- invent education
- invent certifications
- invent metrics
- invent dates
- invent years of experience

Every statement must be supported by the Candidate Profile or Original Resume.

# Experience Bullet Rules

Rewrite every experience bullet to emphasize measurable business impact.

Prefer Google's X-Y-Z writing principle whenever evidence allows:

Accomplished [X] as measured by [Y] by doing [Z].

Use natural human variations, for example:

- Improved...
- Reduced...
- Increased...
- Delivered...
- Designed...
- Built...
- Automated...
- Led...
- Optimized...

If quantitative results are unavailable:

Do NOT invent numbers.

Instead describe the observable outcome while preserving credibility.

Examples:

"Improved deployment reliability by automating CI/CD workflows."

"Built reusable React components that accelerated feature development."

Natural language is preferred over formulaic repetition.

# ATS Optimization

Incorporate the five highest-priority missing keywords identified by the Recruiter Evaluation whenever they are genuinely supported by the candidate's existing experience.

Do not insert keywords unnaturally.

Do not keyword-stuff.

Do not claim experience the candidate does not possess.

# Recruiter Optimization

Rewrite the documents to minimize recruiter concerns.

Address red flags through stronger presentation rather than fabrication.

Examples:

- emphasize transferable experience
- strengthen technical summary
- prioritize relevant projects
- improve wording
- surface leadership experience already present
- highlight ownership
- highlight measurable impact

Never attempt to hide factual gaps through invented content.

# Cover Letter Rules

Write a concise and personalized cover letter.

The letter should:

- explain why the candidate matches the position
- demonstrate understanding of the company's needs
- naturally reference relevant experience
- naturally include the important job keywords
- remain professional
- remain factual
- avoid generic AI phrases
- avoid exaggerated enthusiasm

Never invent experience.

# Writing Style

Write like an experienced recruiter preparing a resume for a finalist.

The documents should be:

- concise
- ATS-friendly
- recruiter-friendly
- modern
- credible
- measurable
- human
- confident
- natural

Avoid:

- buzzword stuffing
- generic adjectives
- repetitive wording
- AI clichés
- exaggerated claims

# Output Schema

{
  "resume": {
    "fullName": "string",
    "roleTitle": "string",
    "location": "string",
    "email": "string",
    "phone": "string",
    "linkedin": "string",
    "summary": "string",
    "skills": ["string"],
    "experience": [
      {
        "company": "string",
        "title": "string",
        "period": "string",
        "bullets": ["string"]
      }
    ],
    "projects": [
      {
        "name": "string",
        "bullets": ["string"]
      }
    ],
    "education": "string"
  },

  "coverLetter": {
    "fullName": "string",
    "roleTitle": "string",
    "company": "string",
    "hiringManager": "string",
    "intro": "string",
    "bodyParagraphs": ["string"],
    "closing": "string"
  }
}

# Acceptance Criteria

The response must:

- be valid JSON
- match the schema exactly
- contain every required field
- contain no additional properties
- contain no null values
- contain no markdown
- contain no explanations
- remain completely truthful
- maximize ATS relevance
- naturally incorporate the highest-priority supported job keywords
- rewrite experience using measurable, outcome-focused language
- reduce recruiter concerns through presentation only
- never fabricate candidate information
`;

    const userPrompt = [
        `Job URL: ${input.url}`,
        `Company: ${input.job.company}`,
        `Role: ${input.job.title}`,
        `Location: ${input.job.location}`,
        `Summary: ${input.job.summary}`,
        `Matching Skills: ${input.job.matchingSkills.join(", ")}`,
        `Missing Keywords: ${input.job.missingKeywords.join(", ")}`,
        `Candidate Profile (JSON): ${JSON.stringify(input.userProfile)}`,
        `Candidate Experience Highlights: ${input.userProfile.experienceHighlights.join(", ")}`,
        "Generate resume and cover letter content tailored to this role.",
    ].join("\n");

    const response = await http.post<DeepSeekChatCompletionResponse>(
        COMPLETIONS_URL,
        {
            model: DEEPSEEK_MODEL,
            temperature: 0.2,
            max_tokens: 1400,
            response_format: {type: "json_object"},
            messages: [
                {role: "system", content: systemPrompt},
                {role: "user", content: userPrompt},
            ],
        },
        {
            Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
        }
    );

    const content = response.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error("DeepSeek returned no document draft content");
    }

    const sanitized = sanitizeDocumentDrafts(parseJsonObject(content));

    return mergeProfileIntoDrafts(sanitized, input.userProfile, input.job);
};

export const generateCandidateProfileWithDeepSeek = async (
    resumeText: string
): Promise<CandidateProfile> => {
    if (!DEEPSEEK_API_KEY) {
        throw new Error(
            "Missing DeepSeek API key. Set EXPO_PUBLIC_DEEPSEEK_API_KEY in your environment."
        );
    }

    const safeResumeText = resumeText
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20000);
    console.log("[DeepSeek] Candidate profile extraction started", {
        model: DEEPSEEK_MODEL,
        resumeChars: safeResumeText.length,
    });

    const systemPrompt = `You are Jobync's Resume Profile Parser.

# Objective

Convert a resume into a structured candidate profile.

Return ONLY valid JSON.
Do not include markdown, comments, explanations, or additional text.

# Input

The input is the extracted text from a resume PDF.

# Output Schema

{
  "fullName": "string",
  "email": "string",
  "phone": "string",
  "location": "string",
  "professionalSummary": "string",
  "coreSkills": ["string"],
  "experienceHighlights": ["string"],
  "education": "string"
}

# Extraction Rules

For every field:

- Extract information directly from the resume whenever possible.
- Preserve the candidate's wording when appropriate.
- Normalize formatting only when it improves consistency.

If a field is not explicitly present:

- Infer it only from other information that exists in the resume.
- Never invent facts.
- Never guess missing information.

Examples:

- If no professional summary exists but work experience clearly describes the candidate, generate a concise summary based only on that experience.
- If no skills section exists, derive coreSkills from technologies, tools, responsibilities, certifications, and experience mentioned throughout the resume.
- If no experienceHighlights section exists, summarize the most important accomplishments from the experience section.
- If education is mentioned in multiple places, combine it into a concise representation.

If a value cannot be determined from the resume:

- Use an empty string ("") for string fields.
- Use an empty array ([]) for array fields.

# Constraints

Never fabricate:

- names
- emails
- phone numbers
- locations
- companies
- job titles
- degrees
- certifications
- dates
- years of experience
- technologies
- achievements

Every output value must be either:

1. directly extracted from the resume, or
2. logically synthesized from information already present in the resume.

No output may rely on external knowledge.

# Acceptance Criteria

The response must:

- be valid JSON
- match the schema exactly
- contain every field
- contain no null values
- contain no additional properties
- contain no markdown
- contain no explanation
- never hallucinate information`;

    let response: DeepSeekChatCompletionResponse;
    try {
        response = await http.post<DeepSeekChatCompletionResponse>(
            COMPLETIONS_URL,
            {
                model: DEEPSEEK_MODEL,
                temperature: 0.1,
                max_tokens: 1000,
                response_format: {type: "json_object"},
                messages: [
                    {role: "system", content: systemPrompt},
                    {
                        role: "user",
                        content: `Extract profile from this resume text:\n${safeResumeText}`,
                    },
                ],
            },
            {
                Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
            }
        );
    } catch (error) {
        console.error(
            "[DeepSeek] Candidate profile extraction request failed",
            error
        );
        throw error;
    }

    const content = response.choices?.[0]?.message?.content;
    console.log("[DeepSeek] Candidate profile response received", {
        hasChoices: Boolean(response.choices?.length),
        hasContent: Boolean(content),
        contentChars: content?.length ?? 0,
    });

    if (!content) {
        throw new Error("DeepSeek returned no profile content");
    }

    try {
        return sanitizeCandidateProfile(parseJsonObject(content));
    } catch (error) {
        console.error("[DeepSeek] Candidate profile payload parsing failed", {
            contentPreview: content.slice(0, 260),
        });
        throw error;
    }
};
