import './paper-interactions.css';

export default function PaperTabs({ value, children, className = '', ...props }) {
  return <div {...props} role="group" className={`paper-tabs ${className}`.trim()}>{children}</div>;
}
