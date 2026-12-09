import React from 'react';

export function SectionHead({ number, title, children }: { number: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="lp-section-head">
      <span className="lp-section-num">{number}</span>
      <h2 className="lp-section-title">{title}</h2>
      {children && <div className="lp-section-sub">{children}</div>}
    </header>
  );
}
