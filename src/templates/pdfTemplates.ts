import type {CoverLetterDraft, ResumeDraft} from "@/models/job";

const escapeHtml = (value: string) =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

/**
 * Canadian Standard Typography and Layout Configuration
 * Centralized settings for consistency across all pages.
 */
const LAYOUT = {
    margin: "0.85in",
    fontFamily: "'Times New Roman', Times, serif",
    colors: {
        text: "#111111",
        muted: "#1f2937",
        gray: "#4b5563",
        border: "#111111",
    },
    fontSizes: {
        name: "18pt",
        section: "11pt",
        title: "11pt",
        body: "10.5pt",
        footer: "9.5pt",
    },
    lineHeight: "1.35",
};

const wrapPage = (title: string, body: string) => `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    /* Use @page for consistent margins and Letter size on all pages */
    @page {
      size: 8.5in 11in;
      margin: ${LAYOUT.margin};
    }
    
    * { box-sizing: border-box; }
    
    body {
      font-family: ${LAYOUT.fontFamily};
      color: ${LAYOUT.colors.text};
      line-height: ${LAYOUT.lineHeight};
      font-size: ${LAYOUT.fontSizes.body};
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
    }

    /* Typography */
    h1 { 
      font-size: ${LAYOUT.fontSizes.name}; 
      font-weight: bold; 
      margin: 0 0 4pt 0; 
      text-align: center; 
      text-transform: uppercase;
      letter-spacing: 1pt;
    }
    
    h2 { 
      font-size: ${LAYOUT.fontSizes.section}; 
      font-weight: bold; 
      margin: 16pt 0 8pt 0; 
      border-bottom: 0.5pt solid ${LAYOUT.colors.border}; 
      padding-bottom: 2pt;
      text-transform: uppercase;
      letter-spacing: 0.6pt;
      /* Prevent section heading from being orphaned */
      break-after: avoid-page;
      page-break-after: avoid;
    }

    p { margin: 0 0 8pt 0; }

    .header-info {
      text-align: center;
      margin-bottom: 14pt;
      padding-bottom: 8pt;
      border-bottom: 0.5pt solid ${LAYOUT.colors.border};
      font-size: ${LAYOUT.fontSizes.body};
    }

    .muted { color: ${LAYOUT.colors.muted}; }

    /* Layout Components */
    .section-item { 
      margin-bottom: 12pt; 
      /* Keep job titles/companies with their first bullets */
      break-inside: avoid-page;
      page-break-inside: avoid;
    }

    /* Allow first experience to start under the heading even with limited remaining space */
    .section-item.section-item-first {
      break-inside: auto;
      page-break-inside: auto;
    }

    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 3pt;
    }

    .job-title {
      font-size: ${LAYOUT.fontSizes.title};
      font-weight: bold;
    }

    .company-name {
      font-size: ${LAYOUT.fontSizes.body};
      font-style: italic;
    }

    .period {
      font-size: ${LAYOUT.fontSizes.body};
      color: ${LAYOUT.colors.text};
      font-weight: normal;
    }

    /* Lists */
    ul {
      margin: 5pt 0 8pt 0;
      padding-left: 20pt;
    }
    
    li {
      margin-bottom: 4pt;
      text-align: left;
    }
    
    /* ATS Compatibility: Simple, flat structure */
  </style>
</head>
<body>
  ${body}
</body>
</html>
`;

export const renderResumeHtml = (draft: ResumeDraft) => {
    const experience = draft.experience
        .map(
            (item, index) => `
<div class="section-item${index === 0 ? " section-item-first" : ""}">
  <div class="row">
    <span class="job-title">${escapeHtml(item.title)}</span>
    <span class="period">${escapeHtml(item.period)}</span>
  </div>
  <div class="row">
    <span class="company-name">${escapeHtml(item.company)}</span>
  </div>
  <ul>${item.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
</div>
`
        )
        .join("");

    return wrapPage(
        `${draft.fullName} Resume`,
        `
<div class="header">
  <h1>${escapeHtml(draft.fullName)}</h1>
  <div class="header-info">
    ${escapeHtml(draft.location)} | ${escapeHtml(draft.email)} | ${escapeHtml(draft.phone)} | ${escapeHtml(draft.linkedin)}
  </div>
</div>

<h2>Professional Summary</h2>
<p>${escapeHtml(draft.summary)}</p>

<h2>Key Skills</h2>
<p>${escapeHtml(draft.skills.join(" • "))}</p>

<h2>Professional Experience</h2>
${experience}

<h2>Education</h2>
<div class="section-item">
  <p>${escapeHtml(draft.education)}</p>
</div>
`
    );
};

export const renderCoverLetterHtml = (draft: CoverLetterDraft) =>
    wrapPage(
        `${draft.fullName} Cover Letter`,
        `
<div class="header" style="text-align: left;">
  <h1>${escapeHtml(draft.fullName)}</h1>
  <div class="muted">${escapeHtml(draft.roleTitle)}</div>
</div>

<br/>
<div class="letter-body">
  <p>Dear ${escapeHtml(draft.hiringManager)},</p>
  <p>${escapeHtml(draft.intro)}</p>
  ${draft.bodyParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
  <p>${escapeHtml(draft.closing)}</p>
  <br/>
  <p>Sincerely,</p>
  <p><strong>${escapeHtml(draft.fullName)}</strong></p>
</div>
`
    );
