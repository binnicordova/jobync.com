import type {CoverLetterDraft, ResumeDraft} from "@/models/job";

const esc = (value: string) =>
    value
        .replace(/\\/g, "\\textbackslash{}")
        .replace(/&/g, "\\&")
        .replace(/%/g, "\\%")
        .replace(/\$/g, "\\$")
        .replace(/#/g, "\\#")
        .replace(/_/g, "\\_")
        .replace(/\{/g, "\\{")
        .replace(/\}/g, "\\}")
        .replace(/~/g, "\\textasciitilde{}")
        .replace(/\^/g, "\\textasciicircum{}");

const bulletsToLatex = (items: string[]) =>
    items.map((item) => `\\item ${esc(item)}`).join("\n");

export const renderResumeLatex = (draft: ResumeDraft) => {
    const experience = draft.experience
        .map(
            (item) => `
\\textbf{${esc(item.title)}}, ${esc(item.company)} \\hfill ${esc(item.period)}
\\begin{itemize}
${bulletsToLatex(item.bullets)}
\\end{itemize}
`
        )
        .join("\n");

    const projects = draft.projects
        .map(
            (item) => `
\\textbf{${esc(item.name)}}
\\begin{itemize}
${bulletsToLatex(item.bullets)}
\\end{itemize}
`
        )
        .join("\n");

    return `% --- PREAMBLE ---
\\documentclass[11pt, letterpaper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=0.8in]{geometry}
\\usepackage{enumitem}
\\setlist[itemize]{leftmargin=1.2em, itemsep=2pt, topsep=2pt}
\\pagenumbering{gobble}

% --- BODY ---
\\begin{document}
\\begin{center}
{\\LARGE \\textbf{${esc(draft.fullName)}}} \\
${esc(draft.roleTitle)} \\
${esc(draft.location)} \\
${esc(draft.email)} $\\cdot$ ${esc(draft.phone)} $\\cdot$ ${esc(draft.linkedin)}
\\end{center}

\\section*{Professional Summary}
${esc(draft.summary)}

\\section*{Skills}
${esc(draft.skills.join(" | "))}

\\section*{Experience}
${experience}

\\section*{Projects}
${projects}

\\section*{Education}
${esc(draft.education)}

\\end{document}
`;
};

export const renderCoverLetterLatex = (draft: CoverLetterDraft) => {
    const body = draft.bodyParagraphs.map((p) => esc(p)).join("\n\n");

    return `% --- PREAMBLE ---
\\documentclass[11pt, letterpaper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=1in]{geometry}
\\pagenumbering{gobble}

% --- BODY ---
\\begin{document}
${esc(draft.fullName)} \\
${esc(draft.roleTitle)} \\
\\vspace{10pt}

Dear ${esc(draft.hiringManager)},

${esc(draft.intro)}

${body}

${esc(draft.closing)}

Sincerely, \\
${esc(draft.fullName)}

\\end{document}
`;
};
