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
            (item, index) => `
${index === 0 ? "" : "\\vspace{2pt}"}
\\textbf{${esc(item.title)}}, ${esc(item.company)} \\hfill ${esc(item.period)}
\\begin{itemize}
${bulletsToLatex(item.bullets)}
\\end{itemize}
`
        )
        .join("\n");

    return `% --- PREAMBLE ---
\\documentclass[10pt, letterpaper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[margin=0.85in]{geometry}
\\usepackage{times}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\setlist[itemize]{leftmargin=1.2em, itemsep=1pt, topsep=2pt, parsep=0pt, partopsep=0pt}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{4pt}
\\titleformat{\\section}{\\large\\bfseries\\uppercase}{ }{0pt}{}
\\titlespacing*{\\section}{0pt}{10pt}{4pt}
\\pagenumbering{gobble}

% --- BODY ---
\\begin{document}
\\begin{center}
{\\Large \\textbf{${esc(draft.fullName).toUpperCase()}}} \\
${esc(draft.location)} \\
${esc(draft.email)} $\\cdot$ ${esc(draft.phone)} $\\cdot$ ${esc(draft.linkedin)}
\\end{center}
\\vspace{-6pt}
\\hrule
\\vspace{4pt}

\\section*{Professional Summary}
${esc(draft.summary)}

\\section*{Key Skills}
${esc(draft.skills.join(" | "))}

\\section*{Professional Experience}
${experience}

\\section*{Education}
${esc(draft.education)}

\\end{document}
`;
};

export const renderCoverLetterLatex = (draft: CoverLetterDraft) => {
    const body = draft.bodyParagraphs.map((p) => esc(p)).join("\n\n");

    return `% --- PREAMBLE ---
\\documentclass[10.5pt, letterpaper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[margin=0.95in]{geometry}
\\usepackage{times}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{6pt}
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
