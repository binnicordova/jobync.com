// Injected into job pages. This is a TS template string, so escapes inside
// the script need doubling ('\\n', not '\n'): a single backslash puts a real
// line break inside a JS string literal and the whole script fails to parse.
// It leads with the page title and first <h1>, because job boards often put
// the role title in <header>, which the cleanup removes.
export const buildExtractionScript = (requestId: number) => `
(() => {
    try {
        const removeUnwantedNodes = (root) => {
            const selectors = [
                'script',
                'style',
                'noscript',
                'svg',
                'img',
                'video',
                'audio',
                'header',
                'footer',
                'nav',
                'aside',
                '[aria-hidden="true"]',
            ];
            selectors.forEach((selector) => {
                root.querySelectorAll(selector).forEach((node) => node.remove());
            });
        };

        const collectFromContainer = (container) => {
            if (!container) return '';
            const clone = container.cloneNode(true);
            removeUnwantedNodes(clone);
            const text = Array.from(
                clone.querySelectorAll('h1, h2, h3, p, li, span')
            )
                .map((el) => (el.textContent || '').trim())
                .filter(Boolean)
                .join('\\n');
            return text;
        };

        const candidates = [
            document.querySelector('article'),
            document.querySelector('main'),
            document.querySelector('[role="main"]'),
            document.querySelector('[class*="job" i]'),
            document.querySelector('[id*="job" i]'),
            document.body,
        ].filter(Boolean);

        let best = '';
        candidates.forEach((candidate) => {
            const text = collectFromContainer(candidate);
            if (text.length > best.length) best = text;
        });

        const firstHeading = (document.querySelector('h1')?.textContent || '').trim();
        const lead = [
            document.title ? 'Page title: ' + document.title.trim() : '',
            firstHeading ? 'Role heading: ' + firstHeading : '',
        ].filter(Boolean).join('\\n');

        const normalized = (lead + '\\n' + best)
            .replace(/\\s+/g, ' ')
            .trim()
            .slice(0, 45000);

        window.ReactNativeWebView.postMessage(
            JSON.stringify({
                type: 'JOB_CONTENT',
                requestId: ${requestId},
                url: window.location.href,
                content: normalized,
                extractedAt: new Date().toISOString(),
            })
        );
    } catch (error) {
        window.ReactNativeWebView.postMessage(
            JSON.stringify({
                type: 'JOB_CONTENT_ERROR',
                requestId: ${requestId},
                url: window.location.href,
                message: error instanceof Error ? error.message : 'Extraction failed',
            })
        );
    }
})();
true;
`;
