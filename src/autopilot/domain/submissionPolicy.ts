import type {Handoff} from "./application";
import type {FillPlan, FormField} from "./formFill";

/**
 * "auto" sends when everything checks out. "rehearse" does all of it except
 * the final click, for demos and test builds where a real employer must not
 * receive anything.
 */
export type SubmitMode = "auto" | "rehearse";

/** What the page scan saw on the application page. */
export type FormScan = {
    readonly hasForm: boolean;
    readonly fields: readonly FormField[];
    /** A visible human-verification widget (a checkbox or a puzzle). */
    readonly challenge: boolean;
    /** A password field or a sign-in page instead of a form. */
    readonly loginWall: boolean;
    readonly hasSubmit: boolean;
};

/** What the fill script reports back. */
export type FillOutcome = {
    readonly filled: readonly string[];
    readonly failed: readonly string[];
};

export type SubmitDecision =
    | {readonly submit: true}
    | {readonly submit: false; readonly handoff: Handoff};

const handoff = (
    reason: Handoff["reason"],
    detail: string
): SubmitDecision => ({
    submit: false,
    handoff: {reason, detail},
});

const labels = (fields: readonly FormField[]) =>
    fields
        .slice(0, 3)
        .map((field) => `"${field.label || field.name}"`)
        .join(", ") +
    (fields.length > 3 ? ` and ${fields.length - 3} more` : "");

/**
 * Before the fill: is this a form the autopilot may fill at all? It never
 * signs in for the user and never touches a human-verification challenge.
 */
/**
 * A question that exists to tell people from bots ("type 'I am a real
 * applicant' backward"). Jobync never answers one, and never remembers an
 * answer to reuse: like a CAPTCHA, it is the person's to answer on the form.
 */
const HUMAN_CHECK =
    /\b(real (applicant|person|human)|not an? (robot|bot)|prove (that )?you('| a)re (a )?(human|person|real)|are you (a )?(human|robot|bot)|anti-?(bot|spam))\b|\b(type|write|spell|enter)\b[^.?!]*\bbackwards?\b/i;

export const isHumanCheck = (field: FormField): boolean =>
    HUMAN_CHECK.test(`${field.label} ${field.name}`);

export const decideBeforeFill = (scan: FormScan): SubmitDecision | null => {
    if (scan.loginWall) {
        return handoff("login", "The employer asks you to sign in to apply.");
    }
    if (!scan.hasForm || !scan.hasSubmit) {
        return handoff("no-form", "No application form on this page.");
    }
    if (scan.challenge) {
        return handoff("captcha", "The form asks you to prove you're human.");
    }
    const check = scan.fields.find(
        (field) => field.required && isHumanCheck(field)
    );
    if (check) {
        return handoff(
            "captcha",
            "The form asks you to prove you're a person. Open it, answer that yourself and send."
        );
    }
    return null;
};

/**
 * Whether asking the person can help with a field that refused Jobync's
 * answer. A choice can: they may pick another option (a school missing from
 * the list). A typed field or a file can't: it refused what the resume says,
 * and the person would type the same thing. Unknown widgets count as choices.
 */
export const isAskable = (field: FormField): boolean =>
    field.kind === "select" ||
    field.kind === "radio" ||
    field.kind === "checkbox" ||
    field.kind === "other";

/** After the fill: send only a form whose every required field is answered. */
export const decideSubmit = (
    mode: SubmitMode,
    plan: FillPlan,
    outcome: FillOutcome,
    fields?: readonly FormField[]
): SubmitDecision => {
    if (plan.unanswered.length > 0) {
        return handoff(
            "questions",
            `Questions only you can answer: ${labels(plan.unanswered)}.`
        );
    }
    const required = new Set(plan.steps.map((step) => step.id));
    const failed = outcome.failed.filter((id) => required.has(id));
    if (failed.length > 0) {
        const failedFields = (fields ?? []).filter((field) =>
            failed.includes(field.id)
        );
        const names =
            failedFields
                .map((field) => `"${field.label || field.name}"`)
                .slice(0, 3)
                .join(", ") ||
            `${failed.length} field${failed.length > 1 ? "s" : ""}`;
        // Nothing to ask: the person opens the filled form and checks it.
        if (
            failedFields.length === failed.length &&
            !failedFields.some(isAskable)
        ) {
            return handoff(
                "finish",
                `${names} didn't take what your resume says. Open the form, check ${failed.length > 1 ? "them" : "it"} and send it yourself.`
            );
        }
        return handoff(
            "questions",
            `${names} didn't take the answer. Check before sending.`
        );
    }
    if (mode === "rehearse") {
        return handoff(
            "rehearsal",
            "Rehearsal build: everything was filled in and it stopped before Send. A normal build sends it."
        );
    }
    return {submit: true};
};

/** Text employers show once an application is received, in the languages Jobync's boards use. */
const CONFIRMATION =
    /thank(s| you) for (applying|your (application|interest))|application (has been |was )?(successfully )?(submitted|received|sent)|we('ve| have) received your application|your application is (in|complete)|successfully applied|submission (was )?received|application submitted|we received your application|thanks for (your )?submission|gracias por (postular|aplicar|tu (postulaci[oó]n|solicitud|inter[eé]s))|(hemos recibido|recibimos) tu (postulaci[oó]n|solicitud|candidatura)|(postulaci[oó]n|solicitud|candidatura) (fue )?(enviada|recibida)|obrigad[oa] por (se candidatar|sua candidatura)|candidatura (enviada|recebida)|merci (pour|de) votre candidature|candidature (bien )?(envoy[ée]e|re[çc]ue)|vielen dank f[üu]r (ihre|deine) bewerbung|bewerbung (wurde )?(erfolgreich )?(gesendet|eingegangen|[üu]bermittelt)/i;

export const isConfirmationPage = (url: string, bodyText: string): boolean =>
    /\/(thanks|thank-you|confirmation|submitted|success)\b/i.test(url) ||
    CONFIRMATION.test(bodyText);

/** What identifies a posting in its own URLs: a job id, or a UUID. */
const postingId = (url: string): string | null => {
    const path = url.split(/[?#]/)[0];
    const segments = path.split("/").filter(Boolean);
    for (const segment of [...segments].reverse()) {
        if (
            /^\d{5,}$/.test(segment) ||
            /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment)
        ) {
            return segment.toLowerCase();
        }
    }
    return null;
};

const canonical = (value: string) =>
    value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

/**
 * Is the page on screen the posting we mean to apply to? Pages redirect
 * (a Greenhouse board to the company's own site) and a slow page can still
 * show the previous one, so the app checks before it touches a form: the
 * posting's id in the address, or its title on the page. Filling the wrong
 * form would send the wrong application.
 */
export const pageMatchesPosting = (
    page: {readonly url: string; readonly title: string},
    posting: {
        readonly applyUrl: string;
        readonly postingUrl: string;
        readonly title: string;
    }
): boolean => {
    const id = postingId(posting.applyUrl) ?? postingId(posting.postingUrl);
    if (id && page.url.toLowerCase().includes(id)) return true;
    const title = canonical(posting.title).slice(0, 40);
    return title.length >= 8 && canonical(page.title).includes(title);
};
