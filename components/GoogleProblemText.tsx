import React from 'react';
import type { GoogleProblem } from '../src/lib/googleErrors';
import { useI18n } from '../src/lib/i18n';

export const GoogleProblemText: React.FC<{ problem: GoogleProblem }> = ({ problem }) => {
  const { tx } = useI18n();
  return (
    <>
      {problem.message}
      {problem.link && (
        <>
          {' '}
          <a href={problem.link} target="_blank" rel="noreferrer" className="font-bold underline">
            {tx('Åpne innstillingen hos Google', 'Open the setting at Google')}
          </a>
        </>
      )}
    </>
  );
};
