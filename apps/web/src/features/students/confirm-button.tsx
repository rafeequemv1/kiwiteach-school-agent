import { type ReactNode, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';

/** A quiet button that asks in place before doing something hard to undo. */
export function ConfirmButton({
  question,
  onConfirm,
  disabled,
  danger,
  children,
}: {
  question: string;
  onConfirm: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <QuietButton
        disabled={disabled}
        className={danger ? 'text-kiwi-danger' : ''}
        onClick={() => setAsking(true)}
      >
        {children}
      </QuietButton>
    );
  }
  return (
    <span role="alert" className="flex flex-wrap items-center gap-2 text-sm">
      {question}
      <QuietButton
        className={danger ? 'text-kiwi-danger' : ''}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {children}
      </QuietButton>
      <QuietButton onClick={() => setAsking(false)}>{t('common.cancel')}</QuietButton>
    </span>
  );
}
