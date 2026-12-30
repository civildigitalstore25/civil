/** Typography for post HTML, shared by the public page (.blog-copy) and the admin editor. */
const scope = ':is(.blog-copy, .blog-copy-editor .ProseMirror)';

const styles = `
${scope} { color: #334155; font-size: 1rem; line-height: 1.75; overflow-wrap: anywhere; }
.blog-copy-editor .ProseMirror { font-size: 0.9375rem; min-height: 290px; outline: none; }
${scope} > :first-child { margin-top: 0; }
${scope} :is(h1, h2, h3, h4) { color: #0f172a; font-weight: 800; line-height: 1.3; margin: 2rem 0 0.75rem; }
${scope} h1 { font-size: 1.625rem; }
${scope} h2 { font-size: 1.375rem; }
${scope} h3 { font-size: 1.125rem; }
${scope} h4 { font-size: 1rem; }
${scope} p { margin: 0 0 1rem; }
${scope} strong { color: #0f172a; font-weight: 700; }
${scope} a { color: #b45309; font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
${scope} ul { list-style: disc; }
${scope} ol { list-style: decimal; }
${scope} :is(ul, ol) { margin: 0 0 1rem; padding-left: 1.5rem; }
${scope} li { margin-bottom: 0.4rem; }
${scope} li > p { margin: 0; }
${scope} img { max-width: 100%; height: auto; border-radius: 0.75rem; }
${scope} blockquote { border-left: 3px solid #cbd5e1; margin: 0 0 1rem; padding-left: 1rem; }
`;

export const BlogContentStyles = () => <style>{styles}</style>;

export default BlogContentStyles;
