import './blur-reveal.css';
import './paper-interactions.css';

export function RevealDetails({ children, className = '', ...props }) {
  return <details {...props} className={`paper-disclosure ${className}`.trim()}>{children}</details>;
}

export default function BlurRevealText({ text, children, as: Element = 'span', variant = 'title',
  revealKey, rootRef, active, className = '', ...props }) {
  return <Element {...props} className={`blur-reveal-text blur-reveal-${variant} ${className}`.trim()}>{text ?? children}</Element>;
}
