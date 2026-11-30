import type {Milestone} from "@/autopilot/application/milestones";
import {NO_CUES} from "../domain/cue";
import {activityOf, cuesOf, trailEventOf} from "./fromAutopilot";
import type {CompanionPorts, Nudge, Sound} from "./ports";
import {react} from "./react";

const fakePorts = (soundOn = true) => {
    const sounds: Sound[] = [];
    const nudges: Nudge[] = [];
    const ports: CompanionPorts = {
        voice: {play: (sound) => sounds.push(sound)},
        haptics: {nudge: (nudge) => nudges.push(nudge)},
        soundOn: () => soundOn,
    };
    return {ports, sounds, nudges};
};

const sent: Milestone = {
    type: "sent",
    id: "a1",
    subject: "Engineer at Acme",
    company: "Acme",
};

describe("fromAutopilot", () => {
    it("reads run phases as what he does", () => {
        expect(activityOf("discovering")).toBe("searching");
        expect(activityOf("reading")).toBe("reading");
        expect(activityOf("done")).toBe("resting");
    });

    it("points at a fit, walks past a pass, growls at a guarded posting", () => {
        const judged = (
            fit: "match" | "pass",
            guardedLines = 0
        ): Milestone => ({
            type: "judged",
            id: "a1",
            subject: "Engineer at Acme",
            company: "Acme",
            fit,
            guardedLines,
        });
        expect(cuesOf(judged("match"))[0].kind).toBe("point");
        expect(cuesOf(judged("pass"))[0].kind).toBe("walk-past");
        expect(cuesOf(judged("match", 2)).map((cue) => cue.kind)).toEqual([
            "growl",
        ]);
    });

    it("fetches a filled form, and stays quiet for a handoff that isn't one", () => {
        const handed = (
            situation: "ready-elsewhere" | "needs-you"
        ): Milestone => ({
            type: "handed-over",
            id: "a1",
            subject: "Engineer at Acme",
            company: "Acme",
            situation,
        });
        expect(cuesOf(handed("ready-elsewhere"))[0]).toMatchObject({
            kind: "fetch",
            subjectId: "a1",
        });
        expect(cuesOf(handed("needs-you"))).toEqual([]);
    });

    it("logs the same milestones as trail events, by company", () => {
        expect(
            trailEventOf({
                type: "judged",
                id: "a1",
                subject: "Engineer at Acme",
                company: "Acme",
                fit: "stretch",
                guardedLines: 1,
            })
        ).toEqual({
            kind: "read",
            company: "Acme",
            outcome: "pointed",
            guarded: true,
        });
        expect(trailEventOf(sent)).toEqual({kind: "sent", company: "Acme"});
        expect(
            trailEventOf({
                type: "handed-over",
                id: "a1",
                subject: "Engineer at Acme",
                company: "Acme",
                situation: "ready-elsewhere",
            })
        ).toEqual({kind: "brought", company: "Acme"});
        // A rehearsal sent nothing: no line in his story.
        expect(
            trailEventOf({
                type: "handed-over",
                id: "a1",
                subject: "Engineer at Acme",
                company: "Acme",
                situation: "rehearsed",
            })
        ).toBeNull();
        expect(trailEventOf({type: "failed"})).toBeNull();
        expect(trailEventOf({type: "failed", id: "a1"})).toEqual({
            kind: "lost",
        });
        expect(trailEventOf({type: "code-requested", id: "a1"})).toBeNull();
    });
});

describe("react", () => {
    it("bays and buzzes once on a send", () => {
        const {ports, sounds, nudges} = fakePorts();
        react(NO_CUES, cuesOf(sent), ports, 0);
        expect(sounds).toEqual(["bay"]);
        expect(nudges).toEqual(["success"]);
    });

    it("wags silently when sends come close together", () => {
        const {ports, sounds} = fakePorts();
        const after = react(NO_CUES, cuesOf(sent), ports, 0);
        react(after, cuesOf(sent), ports, 5000);
        expect(sounds).toEqual(["bay"]);
    });

    it("keeps quiet when sound is off, but still nudges", () => {
        const {ports, sounds, nudges} = fakePorts(false);
        react(NO_CUES, [{kind: "beg"}], ports, 0);
        expect(sounds).toEqual([]);
        expect(nudges).toEqual(["warning"]);
    });

    it("makes nothing for a cue dropped under a stronger one", () => {
        const {ports, sounds, nudges} = fakePorts();
        const begging = react(NO_CUES, [{kind: "beg"}], ports, 0);
        react(begging, [{kind: "point"}], ports, 100);
        expect(sounds).toEqual(["whine"]);
        expect(nudges).toEqual(["warning"]);
    });
});
