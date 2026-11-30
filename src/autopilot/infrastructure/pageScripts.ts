import type {DocumentKind, FillStep} from "../domain/formFill";

/**
 * Scripts the autopilot runs inside the employer's page. They only observe
 * and act; every decision (what to type, whether to send) is made by the
 * domain in TypeScript. Each one answers with one message:
 * {type, requestId, ...} through window.ReactNativeWebView.postMessage.
 *
 * Written with String.raw so regex backslashes reach the page unchanged.
 * Hermes compiles functions to bytecode, so Function#toString can't be used.
 */

const POST = String.raw`
var post = function (payload) {
    window.ReactNativeWebView.postMessage(JSON.stringify(payload));
};`;

const HELPERS = String.raw`
var clean = function (value) { return (value || '').replace(/\s+/g, ' ').trim(); };
var visible = function (el) {
    if (!el || !el.getBoundingClientRect) return false;
    var style = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
};
// A label's own words, without the options, results and status text that
// custom dropdowns put inside it.
var textOf = function (node) {
    if (!node) return '';
    var copy = node.cloneNode(true);
    Array.prototype.slice.call(copy.querySelectorAll('select, option, input, textarea, ul, [role="listbox"], [aria-live], [class*="dropdown" i], [class*="result" i], [class*="loading" i], [class*="error" i]')).forEach(function (child) {
        child.remove();
    });
    return copy.textContent || '';
};
var labelFor = function (el) {
    var text = '';
    if (el.id) {
        try {
            var forLabel = document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
            if (forLabel) text = textOf(forLabel);
        } catch (e) {}
    }
    if (!text && el.closest) {
        var wrap = el.closest('label');
        if (wrap) text = textOf(wrap);
    }
    if (!text && el.getAttribute('aria-labelledby')) {
        text = el.getAttribute('aria-labelledby').split(' ').map(function (id) {
            var node = document.getElementById(id);
            return node ? node.textContent : '';
        }).join(' ');
    }
    if (!text) text = el.getAttribute('aria-label') || '';
    if (!text && el.closest) {
        var box = el.closest('.application-question, .field, [class*="question" i], [class*="field" i], li, fieldset');
        if (box) {
            var heading = box.querySelector('label, legend, .application-label, [class*="label" i]');
            text = heading ? textOf(heading) : (box.innerText || '').split('\n')[0];
        }
    }
    if (!text) text = el.getAttribute('placeholder') || '';
    return clean(text).slice(0, 160);
};
// The question a group of options answers ("Have you worked here before?"),
// not the option's own label ("No").
var groupLabelFor = function (el) {
    var box = el.closest && el.closest('fieldset, [role="group"], [role="radiogroup"], .application-question, [class*="question" i]');
    if (!box) return labelFor(el);
    var heading = box.querySelector('legend, .application-label, [class*="label" i]:not(label)');
    var text = heading ? textOf(heading) : (box.innerText || '').split('\n')[0];
    return clean(text).slice(0, 160) || labelFor(el);
};
var kindOf = function (el) {
    var tag = el.tagName.toLowerCase();
    if (tag === 'textarea') return 'textarea';
    if (tag === 'select') return 'select';
    var type = (el.getAttribute('type') || 'text').toLowerCase();
    if (['text', 'email', 'tel', 'url', 'file', 'checkbox', 'radio'].indexOf(type) >= 0) return type;
    if (type === 'number' || type === 'search') return 'text';
    return 'other';
};
var wait = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
// Custom dropdowns (Greenhouse, Ashby, many React forms) are an input with
// role="combobox" whose options only exist in the page while the menu is open.
var isCombo = function (el) { return el.getAttribute && el.getAttribute('role') === 'combobox'; };
var pressKey = function (el, key, keyCode) {
    el.dispatchEvent(new KeyboardEvent('keydown', {key: key, code: key, keyCode: keyCode, which: keyCode, bubbles: true}));
};
var comboOptions = function (el) {
    var listbox = (el.getAttribute('aria-controls') && document.getElementById(el.getAttribute('aria-controls'))) ||
        (el.getAttribute('aria-owns') && document.getElementById(el.getAttribute('aria-owns'))) ||
        document.querySelector('[role="listbox"]');
    if (!listbox) return [];
    return Array.prototype.slice.call(listbox.querySelectorAll('[role="option"]'));
};
// React-select (Greenhouse and many React forms) keeps its options on the
// component, so they can be read and picked without opening the menu or
// needing keyboard focus, which a page in the background doesn't get.
var reactSelectFor = function (el) {
    var key = Object.keys(el).find(function (name) { return name.indexOf('__reactFiber') === 0; });
    var fiber = key ? el[key] : null;
    for (var depth = 0; depth < 40 && fiber; depth++, fiber = fiber.return) {
        var node = fiber.stateNode;
        if (node && typeof node.selectOption === 'function' && node.props && Array.isArray(node.props.options)) return node;
    }
    return null;
};
var reactSelectOptions = function (select) {
    var label = function (option) { return select.props.getOptionLabel ? select.props.getOptionLabel(option) : option.label; };
    return select.props.options.reduce(function (all, option) {
        return all.concat(option && option.options ? option.options : [option]);
    }, []).map(function (option) { return {option: option, label: clean(String(label(option)))}; });
};
var openCombo = async function (el) {
    el.focus();
    pressKey(el, 'ArrowDown', 40);
    await wait(180);
    return comboOptions(el);
};
var closeCombo = async function (el) {
    pressKey(el, 'Escape', 27);
    el.blur && el.blur();
    await wait(60);
};
var challengeVisible = function () {
    var frames = Array.prototype.slice.call(document.querySelectorAll('iframe'));
    return frames.some(function (frame) {
        var src = frame.getAttribute('src') || '';
        if (!visible(frame)) return false;
        var rect = frame.getBoundingClientRect();
        if (/recaptcha\/(api2|enterprise)\/anchor/.test(src)) return src.indexOf('size=invisible') < 0;
        if (/recaptcha\/(api2|enterprise)\/bframe/.test(src)) return rect.height > 100;
        if (/hcaptcha\.com/.test(src)) return rect.height > 60 && rect.width > 60;
        if (/challenges\.cloudflare\.com/.test(src)) return rect.height > 40;
        return false;
    });
};`;

/** Finds the application form, labels every control, and looks for blockers. */
export const buildScanScript = (requestId: number) => String.raw`
(async function () {
    ${POST}
    ${HELPERS}
    try {
        var password = Array.prototype.slice.call(document.querySelectorAll('input[type="password"]')).some(visible);
        var loginWall = password || /\/(login|signin|sign_in|sign-in)\b/i.test(location.pathname);

        var controls = Array.prototype.slice.call(document.querySelectorAll('input, textarea, select'));
        var fields = [];
        var groups = {};
        var counter = 0;
        // Checkboxes and radios that share a name are one question.
        var sharedNames = {};
        controls.forEach(function (el) {
            var type = (el.getAttribute('type') || '').toLowerCase();
            if ((type === 'checkbox' || type === 'radio') && el.name) {
                sharedNames[el.name] = (sharedNames[el.name] || 0) + 1;
            }
        });
        controls.forEach(function (el) {
            var type = (el.getAttribute('type') || '').toLowerCase();
            if (['hidden', 'submit', 'button', 'reset', 'image', 'search', 'password'].indexOf(type) >= 0) return;
            if (/recaptcha|captcha|honeypot/i.test((el.name || '') + ' ' + (el.id || '') + ' ' + (el.className || ''))) return;
            if (el.disabled) return;
            // Hidden twins of custom dropdowns, kept only for validation.
            if (el.getAttribute('aria-hidden') === 'true' && (el.getAttribute('type') || '') !== 'file') return;
            var kind = isCombo(el) ? 'select' : kindOf(el);
            // File inputs are often hidden behind a styled button; keep them.
            if (kind !== 'file' && !visible(el)) return;
            var grouped = (kind === 'radio' || kind === 'checkbox') && el.name && sharedNames[el.name] > 1;
            var label = grouped ? groupLabelFor(el) : labelFor(el);
            // Upload buttons all say "Attach"; the section heading says what for.
            if (kind === 'file') {
                var section = el.closest && el.closest('fieldset, [role="group"], [class*="upload" i], [class*="field" i], [class*="question" i], div');
                for (var up = 0; up < 4 && section && !/resume|cv|cover|letter/i.test(textOf(section).slice(0, 80)); up++) section = section.parentElement;
                var heading = section ? clean(textOf(section)).slice(0, 60) : '';
                if (/resume|cv|cover|letter/i.test(heading)) label = heading + ' ' + label;
            }
            var required = el.required || el.getAttribute('aria-required') === 'true' || /[*✱]|\(required\)/i.test(label);
            if (grouped && groups[el.name]) {
                var group = groups[el.name];
                group.required = group.required || !!required;
                group.options.push(labelFor(el));
                el.setAttribute('data-jobync-group', group.id);
                return;
            }
            var id = el.getAttribute('data-jobync-field') || ('f' + (counter++));
            el.setAttribute('data-jobync-field', id);
            var field = {
                id: id,
                kind: kind,
                label: label.replace(/[*✱]/g, '').trim(),
                name: el.name || el.id || '',
                required: !!required,
            };
            if (kind === 'select' && isCombo(el)) {
                field.custom = true;
            } else if (kind === 'select') {
                field.options = Array.prototype.slice.call(el.options || []).map(function (option) {
                    return clean(option.textContent);
                }).filter(function (text, index) {
                    // The first entry is usually a placeholder ("Select...").
                    return text && !(index === 0 && /^(select|choose|please|--|—)/i.test(text));
                });
            }
            if (grouped) {
                field.options = [labelFor(el)];
                el.setAttribute('data-jobync-group', id);
                groups[el.name] = field;
            }
            fields.push(field);
        });

        // Read each custom dropdown's options by opening and closing it.
        for (var c = 0; c < fields.length; c++) {
            if (!fields[c].custom) continue;
            var combo = document.querySelector('[data-jobync-field="' + fields[c].id + '"]');
            var select = reactSelectFor(combo);
            if (select) {
                fields[c].options = reactSelectOptions(select).map(function (item) { return item.label; }).filter(Boolean).slice(0, 300);
                delete fields[c].custom;
                continue;
            }
            try {
                var found = await openCombo(combo);
                fields[c].options = found.map(function (option) { return clean(option.textContent); }).filter(Boolean).slice(0, 80);
            } catch (e) {
                fields[c].options = [];
            }
            await closeCombo(combo);
            delete fields[c].custom;
        }

        var submit = null;
        var buttons = Array.prototype.slice.call(document.querySelectorAll('button, input[type="submit"], [role="button"]'));
        buttons.forEach(function (el) {
            if (submit || !visible(el)) return;
            var text = clean(el.textContent || el.value || el.getAttribute('aria-label'));
            var isSubmit = (el.getAttribute('type') || '').toLowerCase() === 'submit';
            if ((isSubmit && /submit|apply|send/i.test(text)) || /^(submit( your)? application|submit|send application|apply)$/i.test(text)) {
                submit = el;
            }
        });
        if (submit) submit.setAttribute('data-jobync-submit', '1');

        var hasForm = fields.some(function (field) { return field.kind === 'file' || field.kind === 'email'; });
        post({
            type: 'AP_SCAN',
            requestId: ${requestId},
            url: location.href,
            // The title and first heading: how the app tells it's on the
            // posting it means to apply to, even after a redirect.
            pageTitle: clean(document.title + ' ' + ((document.querySelector('h1') || {}).textContent || '')),
            scan: {
                hasForm: hasForm,
                fields: fields,
                challenge: challengeVisible(),
                loginWall: loginWall,
                hasSubmit: !!submit,
            },
        });
    } catch (error) {
        post({type: 'AP_ERROR', requestId: ${requestId}, message: String(error && error.message || error)});
    }
})();
true;`;

/** Opens a form hidden behind an "Apply" button, when the page has one. */
export const buildRevealFormScript = (requestId: number) => String.raw`
(function () {
    ${POST}
    ${HELPERS}
    var clicked = false;
    Array.prototype.slice.call(document.querySelectorAll('a, button')).some(function (el) {
        var text = clean(el.textContent);
        if (visible(el) && /^apply( for this (job|role|position)| now)?$/i.test(text)) {
            el.click();
            clicked = true;
            return true;
        }
        return false;
    });
    post({type: 'AP_REVEAL', requestId: ${requestId}, clicked: clicked});
})();
true;`;

export type AttachedFile = {
    readonly name: string;
    readonly base64: string;
};

/**
 * Types each value the way a person would (so React forms notice), and
 * attaches files through DataTransfer. Reports which fields took the value.
 */
export const buildFillScript = (
    requestId: number,
    steps: readonly FillStep[],
    files: Partial<Record<DocumentKind, AttachedFile>>
) => String.raw`
(async function () {
    ${POST}
    ${HELPERS}
    var steps = ${JSON.stringify(steps)};
    var files = ${JSON.stringify(files)};
    var filled = [];
    var failed = [];
    var setValue = function (el, value) {
        var proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        el.focus && el.focus();
        setter.call(el, value);
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
        el.blur && el.blur();
        // Phone and date inputs reformat what's typed ("+1 650-374-4225").
        var bare = function (v) { return (v || '').replace(/[^0-9a-z]/gi, '').toLowerCase(); };
        return el.value === value || (bare(el.value) !== '' && bare(el.value) === bare(value));
    };
    var attach = function (el, file) {
        var binary = atob(file.base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        var transfer = new DataTransfer();
        transfer.items.add(new File([bytes], file.name, {type: 'application/pdf'}));
        el.files = transfer.files;
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
        return el.files && el.files.length === 1;
    };
    var same = function (a, b) {
        return (a || '').replace(/\s+/g, ' ').trim().toLowerCase() === (b || '').replace(/\s+/g, ' ').trim().toLowerCase();
    };
    var optionLabel = function (input) {
        var label = input.id ? document.querySelector('label[for="' + input.id.replace(/"/g, '\\"') + '"]') : null;
        if (!label && input.closest) label = input.closest('label');
        return label ? label.textContent : (input.value || '');
    };
    // Types the answer to filter a custom dropdown, then picks the option
    // that says it: same words, else the only one containing them.
    var chooseCombo = async function (el, choice) {
        var options = await openCombo(el);
        var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        if (options.length > 12) {
            setter.call(el, choice);
            el.dispatchEvent(new Event('input', {bubbles: true}));
            await wait(350);
            options = comboOptions(el);
        }
        var target = options.find(function (option) { return same(option.textContent, choice); });
        if (!target) {
            var containing = options.filter(function (option) {
                return (option.textContent || '').toLowerCase().indexOf(choice.toLowerCase()) >= 0;
            });
            if (containing.length === 1) target = containing[0];
        }
        if (!target) {
            await closeCombo(el);
            return false;
        }
        target.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
        target.click();
        await wait(150);
        var box = el.closest('[class*="container" i]') || el.parentElement;
        var shown = box ? (box.textContent || '') : '';
        el.blur && el.blur();
        return shown.toLowerCase().indexOf((target.textContent || '').trim().toLowerCase()) >= 0;
    };
    // A picked value often shows as a flag or a short code, so ask the
    // component what it holds instead of reading the screen.
    var reactSelectHolds = function (el, match) {
        var now = reactSelectFor(el);
        var value = now && now.props ? now.props.value : null;
        var values = Array.isArray(value) ? value : value ? [value] : [];
        if (values.some(function (item) { return item === match.option || (item && match.option && item.value === match.option.value); })) return true;
        var control = el.closest('[class*="control" i]') || el.parentElement;
        return !!control && (control.textContent || '').toLowerCase().indexOf(match.label.toLowerCase()) >= 0;
    };
    var chooseReactSelect = async function (el, select, choice) {
        var items = reactSelectOptions(select);
        // A list served page by page (Greenhouse's school and degree): ask
        // its own search for the answer, then pick the entry that says it.
        if (items.length === 0 && typeof select.props.loadOptions === 'function') {
            var label = function (option) { return clean(String(select.props.getOptionLabel ? select.props.getOptionLabel(option) : option.label)); };
            var found = [];
            var queries = [choice, choice.split(/[,(]/)[0], choice.split(' ').slice(0, 2).join(' ')];
            for (var q = 0; q < queries.length && found.length === 0; q++) {
                try {
                    var result = await select.props.loadOptions(queries[q].trim(), [], {page: 1});
                    found = (result && result.options) || [];
                } catch (e) {}
            }
            var lower = choice.toLowerCase();
            var pick = found.find(function (option) { return label(option).toLowerCase() === lower; })
                || found.find(function (option) { return label(option).toLowerCase().indexOf(lower) >= 0 || lower.indexOf(label(option).toLowerCase()) >= 0; })
                || found.find(function (option) { return /^other\b/i.test(label(option)); });
            if (!pick) {
                try {
                    var others = await select.props.loadOptions('Other', [], {page: 1});
                    pick = ((others && others.options) || []).find(function (option) { return /^other\b/i.test(label(option)); });
                } catch (e) {}
            }
            if (pick) {
                select.selectOption(pick);
                await wait(200);
                return reactSelectHolds(el, {option: pick, label: label(pick)});
            }
            return false;
        }
        // A list that loads as you type (a city search): type the first part
        // ("Toronto" of "Toronto, Canada") and wait for the results.
        if (items.length === 0 && typeof select.handleInputChange === 'function') {
            var query = choice.split(',')[0].trim();
            select.handleInputChange({currentTarget: {value: query}});
            await wait(1800);
            select = reactSelectFor(el) || select;
            items = reactSelectOptions(select);
            var parts = choice.toLowerCase().split(',').map(function (part) { return part.trim(); }).filter(Boolean);
            var scored = items.filter(function (item) {
                return item.label.toLowerCase().indexOf(query.toLowerCase()) === 0;
            }).sort(function (a, b) {
                var hits = function (item) { return parts.filter(function (part) { return item.label.toLowerCase().indexOf(part) >= 0; }).length; };
                return hits(b) - hits(a);
            });
            if (scored.length) {
                select.selectOption(scored[0].option);
                await wait(150);
                return reactSelectHolds(el, scored[0]);
            }
        }
        var match = items.find(function (item) { return same(item.label, choice); });
        if (!match) {
            var containing = items.filter(function (item) { return item.label.toLowerCase().indexOf(choice.toLowerCase()) >= 0; });
            if (containing.length === 1) match = containing[0];
        }
        if (!match) return false;
        select.selectOption(match.option);
        await wait(150);
        return reactSelectHolds(el, match);
    };
    var choose = async function (el, choice) {
        if (isCombo(el)) {
            var select = reactSelectFor(el);
            return select ? chooseReactSelect(el, select, choice) : chooseCombo(el, choice);
        }
        if (el.tagName === 'SELECT') {
            var match = Array.prototype.slice.call(el.options).find(function (option) {
                return same(option.textContent, choice);
            });
            if (!match) return false;
            var setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
            setter.call(el, match.value);
            el.dispatchEvent(new Event('input', {bubbles: true}));
            el.dispatchEvent(new Event('change', {bubbles: true}));
            return el.value === match.value;
        }
        var inputs = Array.prototype.slice.call(document.querySelectorAll('[data-jobync-group="' + el.getAttribute('data-jobync-group') + '"]'));
        var target = inputs.find(function (input) { return same(optionLabel(input), choice); });
        if (!target) return false;
        if (!target.checked) target.click();
        return target.checked;
    };
    var check = function (el) {
        if (!el.checked) el.click();
        return el.checked;
    };
    // Files first: some forms (Ashby) read the resume and refill the fields
    // from it, which would wipe anything typed before. Then wait, then type.
    steps = steps.filter(function (step) { return step.file; }).concat(steps.filter(function (step) { return !step.file; }));
    var hasFiles = steps.some(function (step) { return step.file; });
    var filesDone = false;
    for (var i = 0; i < steps.length; i++) {
        var step = steps[i];
        if (hasFiles && !filesDone && !step.file) {
            filesDone = true;
            await wait(3000);
        }
        var el = document.querySelector('[data-jobync-field="' + step.id + '"]');
        try {
            var ok = false;
            if (el && step.file && files[step.file]) ok = attach(el, files[step.file]);
            else if (el && typeof step.choose === 'string') ok = await choose(el, step.choose);
            else if (el && step.check) ok = check(el);
            else if (el && typeof step.value === 'string') ok = setValue(el, step.value);
            (ok ? filled : failed).push(step.id);
        } catch (error) {
            failed.push(step.id);
        }
    }
    post({type: 'AP_FILL', requestId: ${requestId}, outcome: {filled: filled, failed: failed}});
})();
true;`;

export const buildSubmitScript = (requestId: number) => String.raw`
(function () {
    ${POST}
    var button = document.querySelector('[data-jobync-submit="1"]');
    if (button) button.click();
    post({type: 'AP_SUBMIT', requestId: ${requestId}, clicked: !!button});
})();
true;`;

/**
 * A security-code step (Greenhouse emails one after Submit): one code field,
 * or a row of single-character boxes. Marks them for buildEnterCodeScript.
 */
const CODE_FIELDS = String.raw`
var markCodeFields = function () {
    var words = /security code|verification code|confirmation code|one[- ]time|enter (the )?code|c[oó]digo|passcode/i;
    var inputs = Array.prototype.slice.call(document.querySelectorAll('input')).filter(function (el) {
        var type = (el.getAttribute('type') || 'text').toLowerCase();
        return visible(el) && ['text', 'tel', 'number', 'password'].indexOf(type) >= 0;
    });
    var boxes = inputs.filter(function (el) { return el.maxLength === 1; });
    if (boxes.length >= 4) {
        boxes.forEach(function (el, index) { el.setAttribute('data-jobync-code', String(index)); });
        return boxes.length;
    }
    var single = inputs.filter(function (el) {
        return words.test(labelFor(el) + ' ' + (el.name || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('autocomplete') || ''))
            || el.getAttribute('autocomplete') === 'one-time-code';
    });
    single.slice(0, 1).forEach(function (el) { el.setAttribute('data-jobync-code', 'all'); });
    if (single.length) return 1;
    // The page says it sent a code, with an empty field near that message.
    var said = /(security|verification|confirmation) code|enter (the|your) code|(we('ve| have)|has been|was) (sent|emailed) (you )?(a|an|the)? ?(code|email)|check your (email|inbox)/i;
    if (!said.test(document.body ? document.body.innerText.slice(0, 6000) : '')) return 0;
    var near = inputs.filter(function (el) {
        if (el.value) return false;
        var box = el.parentElement;
        for (var up = 0; up < 4 && box; up++, box = box.parentElement) {
            if (said.test((box.textContent || '').slice(0, 400)) || /code/i.test(box.textContent || '')) return true;
        }
        return el.getAttribute('inputmode') === 'numeric' || (el.maxLength >= 4 && el.maxLength <= 10);
    });
    near.slice(0, 1).forEach(function (el) { el.setAttribute('data-jobync-code', 'all'); });
    return near.length ? 1 : 0;
};`;

/** Types the code into the marked field(s) and presses the form's button. */
export const buildEnterCodeScript = (
    requestId: number,
    code: string
) => String.raw`
(async function () {
    ${POST}
    ${HELPERS}
    ${CODE_FIELDS}
    var code = ${JSON.stringify(code)};
    var setValue = function (el, value) {
        var setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        el.focus && el.focus();
        setter.call(el, value);
        el.dispatchEvent(new Event('input', {bubbles: true}));
        el.dispatchEvent(new Event('change', {bubbles: true}));
    };
    markCodeFields();
    var whole = document.querySelector('[data-jobync-code="all"]');
    var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-jobync-code]')).filter(function (el) {
        return el.getAttribute('data-jobync-code') !== 'all';
    });
    var entered = false;
    if (whole) { setValue(whole, code); entered = whole.value === code; }
    else if (boxes.length) {
        boxes.forEach(function (el, index) { setValue(el, code.charAt(index) || ''); });
        entered = true;
    }
    await wait(300);
    var button = document.querySelector('[data-jobync-submit="1"]');
    if (!button || !visible(button)) {
        button = Array.prototype.slice.call(document.querySelectorAll('button, input[type="submit"]')).find(function (el) {
            return visible(el) && /submit|verify|confirm|continue|send|enviar|verificar/i.test(clean(el.textContent || el.value));
        });
    }
    if (entered && button) button.click();
    post({type: 'AP_CODE', requestId: ${requestId}, entered: entered, clicked: !!(entered && button)});
})();
true;`;

/** What the page looks like now: used to confirm a sent application. */
export const buildStateScript = (requestId: number) => String.raw`
(function () {
    ${POST}
    ${HELPERS}
    ${CODE_FIELDS}
    post({
        type: 'AP_STATE',
        requestId: ${requestId},
        url: location.href,
        text: clean(document.body ? document.body.innerText : '').slice(0, 4000),
        challenge: challengeVisible(),
        codeRequested: markCodeFields() > 0,
        // What the page says went wrong, in its own words.
        alerts: Array.prototype.slice.call(document.querySelectorAll('[role="alert"], [aria-live="assertive"], [class*="error" i]')).filter(function (el) {
            return visible(el) && clean(el.textContent).length > 3 && clean(el.textContent).length < 200;
        }).map(function (el) { return clean(el.textContent); }).filter(function (text, index, all) { return all.indexOf(text) === index; }).slice(0, 3),
        // Fields the employer's form refused after the click.
        formErrors: Array.prototype.slice.call(document.querySelectorAll('[aria-invalid="true"], .error, [role="alert"], [class*="error-message" i], [class*="field-error" i], [class*="_error" i]')).filter(function (el) {
            return visible(el) && (el.getAttribute('aria-invalid') === 'true' || clean(el.textContent).length > 0);
        }).length,
    });
})();
true;`;

/**
 * Marks the posting's own sentences on the live page: the evidence behind a
 * verdict, shown where the employer wrote it.
 */
export const buildHighlightScript = (
    requestId: number,
    quotes: readonly string[]
) => String.raw`
(function () {
    ${POST}
    var quotes = ${JSON.stringify(quotes)};
    var canonical = function (value) { return (value || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
    var marked = 0;
    var first = null;
    quotes.forEach(function (quote) {
        var target = canonical(quote).slice(0, 80);
        if (target.length < 12) return;
        var best = null;
        Array.prototype.slice.call(document.querySelectorAll('p, li, span, div, td, h2, h3')).forEach(function (el) {
            if (canonical(el.textContent).indexOf(target) < 0) return;
            if (!best || el.textContent.length < best.textContent.length) best = el;
        });
        if (!best) return;
        best.style.background = 'rgba(255, 196, 0, 0.35)';
        best.style.boxShadow = '0 0 0 3px rgba(255, 196, 0, 0.35)';
        best.style.borderRadius = '4px';
        marked += 1;
        if (!first) first = best;
    });
    if (first && first.scrollIntoView) first.scrollIntoView({behavior: 'smooth', block: 'center'});
    post({type: 'AP_HIGHLIGHT', requestId: ${requestId}, marked: marked});
})();
true;`;
