import type {Application} from "./application";
import {recordReply} from "./application";
import {
    applicationFor,
    type ReplyNotification,
    readReplies,
    readReply,
} from "./employerReply";

const DAY = 24 * 60 * 60 * 1000;

const sent = (
    id: string,
    company: string,
    title: string,
    sentAt = 1_000 * DAY
): Application => ({
    id,
    posting: {
        board: "greenhouse",
        company,
        title,
        location: "Remote, US",
        postingUrl: `https://job-boards.greenhouse.io/x/jobs/${id}`,
        applyUrl: `https://job-boards.greenhouse.io/embed/job_app?for=x&token=${id}`,
    },
    status: "sent",
    sentAt,
    updatedAt: sentAt,
});

const mail = (
    title: string,
    text: string,
    postedAt = 1_005 * DAY
): ReplyNotification => ({
    app: "com.google.android.gm",
    title,
    text,
    postedAt,
});

describe("reading an employer's reply", () => {
    it("tells an offer, an interview, a test and a no apart", () => {
        expect(
            readReply(
                "We are delighted to extend you an offer for the Senior Engineer role"
            )
        ).toBe("offer");
        expect(
            readReply("Your offer letter from Databricks is ready to sign")
        ).toBe("offer");
        expect(
            readReply(
                "We'd love to invite you to a 30-minute call with our recruiter. Please share your availability."
            )
        ).toBe("interview");
        expect(
            readReply(
                "Next steps for your application: schedule your interview here calendly.com/acme"
            )
        ).toBe("interview");
        expect(
            readReply(
                "As the next step in your application, please complete this HackerRank coding challenge"
            )
        ).toBe("next-step");
        expect(
            readReply(
                "Thank you for your interest. We have decided to move forward with other candidates."
            )
        ).toBe("declined");
        expect(
            readReply(
                "Unfortunately we won't be moving forward with your application at this time."
            )
        ).toBe("declined");
    });

    it("reads a rejection that mentions the interview as a no", () => {
        expect(
            readReply(
                "Thank you for interviewing with us. After careful consideration, we regret to inform you that we will not be moving forward."
            )
        ).toBe("declined");
        expect(
            readReply("Unfortunately we are unable to offer you the position.")
        ).toBe("declined");
    });

    it("keeps a rescheduled interview an interview", () => {
        expect(
            readReply(
                "Unfortunately the slot you picked is gone; please schedule your interview at another time."
            )
        ).toBe("interview");
    });

    it("treats the automatic thank-you as no answer, and ignores other mail", () => {
        expect(
            readReply(
                "Thank you for applying to Brex! We received your application."
            )
        ).toBe("received");
        expect(readReply("Your package has shipped")).toBeNull();
        expect(readReply("Special offer: 20% off this weekend")).toBeNull();
        expect(readReply("Your security code is 482913")).toBeNull();
    });

    it("reads Spanish and French replies too", () => {
        expect(
            readReply("Queremos invitarte a una entrevista para el puesto")
        ).toBe("interview");
        expect(
            readReply("Lamentablemente no continuaremos con tu postulación")
        ).toBe("declined");
    });
});

describe("matching a reply to the application it answers", () => {
    const apps = [
        sent("a1", "Databricks", "Senior Software Engineer, Platform"),
        sent("a2", "Databricks", "Staff Data Engineer"),
        sent("b1", "Block", "Android Engineer"),
    ];

    it("finds the employer, and the role when it sent two", () => {
        const reply = mail(
            "Databricks Recruiting",
            "Next steps for the Staff Data Engineer role: let's schedule an interview"
        );
        expect(applicationFor(reply, apps)?.id).toBe("a2");
    });

    it("needs a short or common-word employer in the sender or subject", () => {
        expect(
            applicationFor(
                mail("Newsletter", "Block out time for our interview tips"),
                apps
            )
        ).toBeNull();
        expect(
            applicationFor(
                mail("Block Recruiting", "We'd like to schedule an interview"),
                apps
            )?.id
        ).toBe("b1");
    });

    it("never matches an application that wasn't sent, or a reply from before it", () => {
        const notSent: Application = {
            ...sent("c1", "Coinbase", "Engineer"),
            status: "needs-you",
        };
        expect(
            applicationFor(mail("Coinbase", "Schedule your interview"), [
                notSent,
            ])
        ).toBeNull();
        const early = mail("Coinbase", "Schedule your interview", 900 * DAY);
        expect(
            applicationFor(early, [sent("c2", "Coinbase", "Engineer")])
        ).toBeNull();
    });

    it("turns a batch of notifications into verdicts, ignoring thank-yous", () => {
        const read = readReplies(
            [
                mail("Brex", "Thank you for applying to Brex!"),
                mail(
                    "Block Recruiting",
                    "We'd like to schedule an interview for the Android Engineer role"
                ),
            ],
            [...apps, sent("x1", "Brex", "Backend Engineer")]
        );
        expect(read).toEqual([
            {
                applicationId: "b1",
                company: "Block",
                reply: {kind: "interview", at: 1_005 * DAY},
            },
        ]);
    });
});

describe("keeping the reply with the application", () => {
    it("records the newest answer and never replaces an offer", () => {
        const app = sent("a1", "Databricks", "Engineer");
        const interview = recordReply(app, {
            kind: "interview",
            at: 1_003 * DAY,
        });
        expect(interview.reply?.kind).toBe("interview");
        const offer = recordReply(interview, {kind: "offer", at: 1_010 * DAY});
        expect(offer.reply?.kind).toBe("offer");
        expect(
            recordReply(offer, {kind: "declined", at: 1_020 * DAY}).reply?.kind
        ).toBe("offer");
        expect(recordReply(offer, {kind: "interview", at: 1_001 * DAY})).toBe(
            offer
        );
    });

    it("refuses a reply on an application that was never sent", () => {
        const app: Application = {
            ...sent("a1", "Databricks", "Engineer"),
            status: "needs-you",
        };
        expect(() => recordReply(app, {kind: "interview", at: 1})).toThrow();
    });
});
