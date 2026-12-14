/**
 * MathRenderer — Intelligently renders text that may contain:
 *  - LaTeX inline math: $...$  or \(...\)
 *  - LaTeX display math: $$...$$ or \[...\]
 *  - Plain text (rendered as-is)
 *
 * Usage:
 *   <MathRenderer text="What is $x^2 + y^2$?" />
 *   <MathRenderer text="Solve: $$\frac{d}{dx}(x^2) = 2x$$" />
 */

import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

// ─── Tokenize: split text into plain/math segments ───────────────────────────
function tokenize(text) {
    if (!text) return [];
    const tokens = [];
    // Matches: $$...$$ | \[...\] | $...$ | \(...\)
    const regex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$]+?\$|\\\([^)]+?\\\))/g;

    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
        // Text before this math block
        if (match.index > lastIndex) {
            tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
        }

        const raw = match[0];
        let display = false;
        let latex = raw;

        if (raw.startsWith('$$') && raw.endsWith('$$')) {
            latex = raw.slice(2, -2);
            display = true;
        } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
            latex = raw.slice(2, -2);
            display = true;
        } else if (raw.startsWith('$') && raw.endsWith('$')) {
            latex = raw.slice(1, -1);
        } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
            latex = raw.slice(2, -2);
        }

        tokens.push({ type: 'math', value: latex.trim(), display });
        lastIndex = match.index + raw.length;
    }

    // Remaining text after last match
    if (lastIndex < text.length) {
        tokens.push({ type: 'text', value: text.slice(lastIndex) });
    }

    return tokens;
}

// ─── KaTeX renderer for a single math token ───────────────────────────────────
function KatexSpan({ latex, display }) {
    let html = '';
    let error = false;

    try {
        html = katex.renderToString(latex, {
            displayMode: display,
            throwOnError: false,
            trust: false,
            strict: false,
        });
    } catch (e) {
        error = true;
    }

    if (error) {
        return (
            <span className="text-red-500 font-mono text-sm bg-red-50 px-1 rounded">
                {display ? `$$${latex}$$` : `$${latex}$`}
            </span>
        );
    }

    return (
        <span
            className={display ? 'block my-3 text-center overflow-x-auto' : 'inline'}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}

// ─── Main component ────────────────────────────────────────────────────────────
const MathRenderer = ({ text, className = '' }) => {
    const tokens = tokenize(text);

    if (tokens.length === 0) return null;

    // If there is no math, just render plain text (avoid dangerouslySetInnerHTML)
    const hasMath = tokens.some(t => t.type === 'math');
    if (!hasMath) {
        return <span className={className}>{text}</span>;
    }

    return (
        <span className={className}>
            {tokens.map((token, i) => {
                if (token.type === 'math') {
                    return <KatexSpan key={i} latex={token.value} display={token.display} />;
                }
                return <span key={i}>{token.value}</span>;
            })}
        </span>
    );
};

export default MathRenderer;
