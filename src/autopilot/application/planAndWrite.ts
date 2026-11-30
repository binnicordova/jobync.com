import {
    type HybridInferenceService,
    hybridInference,
    type InferenceSource,
} from "@/ai";
import {toText, toTextList} from "@/career/domain/text";
import type {CandidateProfile} from "@/models/user";
import {type SearchPlan, toSearchPlan} from "../domain/searchPlan";
import {
    buildCoverLetterPrompts,
    buildSearchPlanPrompts,
    COVER_LETTER_SCHEMA,
    type CoverLetterInput,
    SEARCH_PLAN_SCHEMA,
} from "../prompts/autopilotPrompts";

/**
 * Without a model, the profile's own skills are the search terms: a posting
 * titled "React Native Engineer" still matches the skill "React Native".
 */
export const fallbackSearchPlan = (profile: CandidateProfile): SearchPlan => ({
    roles: profile.coreSkills.slice(0, 6),
    skills: profile.coreSkills.slice(0, 12),
    locations: profile.location ? [profile.location] : [],
    remoteOk: true,
});

/** Use case: what should the autopilot look for? Device first. */
export const buildSearchPlan = async (
    profile: CandidateProfile,
    ai: HybridInferenceService = hybridInference
): Promise<{plan: SearchPlan; source: InferenceSource | null}> => {
    try {
        const prompts = buildSearchPlanPrompts(profile);
        const generation = await ai.run(
            {
                task: "search-plan",
                schema: SEARCH_PLAN_SCHEMA,
                cloud: prompts.cloud,
                onDevice: prompts.onDevice,
                temperature: 0.2,
                maxOutputTokens: 400,
            },
            toSearchPlan
        );
        if (generation.value.roles.length > 0) {
            return {plan: generation.value, source: generation.source};
        }
    } catch (error) {
        console.warn("[Autopilot] search plan fell back to skills", error);
    }
    return {plan: fallbackSearchPlan(profile), source: null};
};

export type CoverLetterText = {
    readonly intro: string;
    readonly bodyParagraphs: readonly string[];
    readonly closing: string;
};

export const coverLetterAsText = (letter: CoverLetterText): string =>
    [letter.intro, ...letter.bodyParagraphs, letter.closing]
        .filter(Boolean)
        .join("\n\n");

/**
 * Use case: the cover letter, written on the device when the model is there.
 * One page from the profile and one posting fits a ~4k-token window; the
 * cloud writes it only on devices without a local model.
 */
export const draftCoverLetter = async (
    input: CoverLetterInput,
    signal?: AbortSignal,
    ai: HybridInferenceService = hybridInference
): Promise<{letter: CoverLetterText; source: InferenceSource}> => {
    const prompts = buildCoverLetterPrompts(input);
    const generation = await ai.run(
        {
            task: "cover-letter",
            schema: COVER_LETTER_SCHEMA,
            cloud: prompts.cloud,
            onDevice: prompts.onDevice,
            temperature: 0.4,
            maxOutputTokens: 700,
            signal,
        },
        (value) => {
            const raw = value as Record<string, unknown>;
            return {
                intro: toText(raw.intro),
                bodyParagraphs: toTextList(raw.bodyParagraphs, 3),
                closing: toText(raw.closing),
            };
        }
    );
    return {letter: generation.value, source: generation.source};
};
