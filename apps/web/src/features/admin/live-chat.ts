import { useEffect } from 'react';

/**
 * Charla live chat for KiwiTeach operators, on the admin pages only, as the
 * old app showed it on its admin view. The script is added when an admin page
 * opens and the widget removed when the operator leaves; nobody else ever
 * loads it. The app's policy allows app.charla.com (scripts/assemble-assets.mjs).
 */
const WIDGET_ID = 'kiwiteach-charla-admin-widget';
const SCRIPT_ID = 'kiwiteach-charla-widget-script';
const PROPERTY = '1ddca12e-01fd-49f6-b751-e2881571eed2';
export const CHARLA_SCRIPT = 'https://app.charla.com/widget/widget.js';

export function useAdminLiveChat(): void {
  useEffect(() => {
    if (!document.getElementById(WIDGET_ID)) {
      const widget = document.createElement('charla-widget');
      widget.id = WIDGET_ID;
      widget.setAttribute('p', PROPERTY);
      // Its button floats, but the element itself would add a strip under the app and make it scroll.
      Object.assign(widget.style, {
        position: 'fixed',
        width: '0',
        height: '0',
        zIndex: '2147483000',
      });
      document.body.appendChild(widget);
    }
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = CHARLA_SCRIPT;
      script.async = true;
      document.body.appendChild(script);
    }
    return () => {
      for (const node of document.querySelectorAll('charla-widget')) node.remove();
    };
  }, []);
}
