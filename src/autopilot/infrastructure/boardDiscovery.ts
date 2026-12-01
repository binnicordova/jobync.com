import {GoogleAIBackend, getAI, getGenerativeModel} from "firebase/ai";
import {getFirebaseApp} from "@/ai/infrastructure/firebase/firebaseApp";
import {FIREBASE_AI_CLOUD_MODEL} from "@/constants/env";
import {type BoardRef, findBoardRefs} from "../domain/lead";
import type {SearchPlan} from "../domain/searchPlan";

/**
 * Companies whose boards were checked live on 2026-11-29. They make sure a
 * run always has postings to read, even offline from Google Search.
 */
export const SEED_BOARDS: readonly BoardRef[] = [
    {board: "lever", token: "spotify"},
    {board: "ashby", token: "notion"},
    {board: "ashby", token: "ramp"},
    {board: "ashby", token: "linear"},
    {board: "ashby", token: "supabase"},
    {board: "ashby", token: "replit"},
    {board: "ashby", token: "vanta"},
    {board: "ashby", token: "cursor"},
    {board: "greenhouse", token: "vercel"},
    {board: "greenhouse", token: "discord"},
    {board: "greenhouse", token: "duolingo"},
    {board: "greenhouse", token: "dropbox"},
    {board: "greenhouse", token: "figma"},
    {board: "greenhouse", token: "reddit"},
    {board: "greenhouse", token: "gitlab"},
    {board: "greenhouse", token: "twilio"},
];

/** Port: which company boards to read this run. */
export type BoardDiscoveryPort = (
    plan: SearchPlan,
    signal?: AbortSignal
) => Promise<BoardRef[]>;

const QUESTION = (plan: SearchPlan) =>
    `Find companies that are hiring now for these roles: ${[...plan.roles, ...(plan.step?.roles ?? [])].join(", ")}.${
        plan.locations.length
            ? ` The candidate is in ${plan.locations.join(" / ")}${plan.remoteOk ? " and also open to remote roles" : ""}.`
            : ""
    }
Only companies whose job board is hosted on Greenhouse (boards.greenhouse.io/<company>), Lever (jobs.lever.co/<company>) or Ashby (jobs.ashbyhq.com/<company>).
Answer with one job-board URL per line and nothing else, up to 15 lines.`;

/**
 * Cloud discovery: Gemini with Google Search grounding, through Firebase AI
 * Logic. One call per run, made because the person started a search. The
 * answer is free text; board references are pulled out of it by a pattern,
 * and a made-up company simply has no jobs.
 */
export const groundedBoardDiscovery: BoardDiscoveryPort = async (
    plan,
    signal
) => {
    if (plan.roles.length === 0) return [];
    const ai = getAI(getFirebaseApp(), {backend: new GoogleAIBackend()});
    const model = getGenerativeModel(ai, {
        model: FIREBASE_AI_CLOUD_MODEL,
        tools: [{googleSearch: {}}],
    });
    const result = await model.generateContent(
        {
            contents: [
                {role: "user", parts: [{type: "text", text: QUESTION(plan)}]},
            ],
            generationConfig: {temperature: 0.2, maxOutputTokens: 800},
        },
        {signal}
    );
    return findBoardRefs(result.response.text()).slice(0, 15);
};

/** Grounded results first, then the seed boards, without repeats. */
export const discoverBoards = async (
    plan: SearchPlan,
    signal?: AbortSignal,
    grounded: BoardDiscoveryPort = groundedBoardDiscovery
): Promise<{boards: BoardRef[]; fromSearch: number}> => {
    let found: BoardRef[] = [];
    try {
        found = await grounded(plan, signal);
    } catch (error) {
        console.warn(
            "[Autopilot] grounded discovery failed, using seed boards",
            error
        );
    }
    const seen = new Set<string>();
    const boards = [...found, ...SEED_BOARDS].filter((ref) => {
        const key = `${ref.board}:${ref.token}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    return {boards, fromSearch: found.length};
};
