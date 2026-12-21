import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="formula-ltr rounded bg-slate-100 px-1.5 py-0.5 text-[13px] font-medium text-sky-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function TeacherMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keySuffix: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keySuffix}`} className="my-2 list-disc space-y-1.5 pr-5 text-slate-800">
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-7">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(index);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(index);
      blocks.push(
        <h4 key={index} className="mt-4 mb-1.5 font-display text-sm font-bold text-sky-800">
          {renderInline(line.slice(4))}
        </h4>
      );
      return;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushList(index);
      const text = line.replace(/^#+\s+/, '');
      blocks.push(
        <h3 key={index} className="mt-4 mb-2 font-display text-base font-extrabold text-slate-900">
          {renderInline(text)}
        </h3>
      );
      return;
    }

    if (/^([-*•]|\d+[.)])\s+/.test(line)) {
      listItems.push(line.replace(/^([-*•]|\d+[.)])\s+/, ''));
      return;
    }

    if (line === '---' || line === '***') {
      flushList(index);
      blocks.push(<hr key={index} className="my-3 border-slate-200" />);
      return;
    }

    flushList(index);
    blocks.push(
      <p key={index} className="my-1.5 leading-7 text-slate-800">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="text-[15px]">{blocks}</div>;
}
