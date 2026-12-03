import { Check, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { flushSearchParams } from "../../hooks/useSearchParam";
import { cn } from "../../utils/style";
import { Button } from "../ui/Button";

const ShareButton: React.FC = () => {
  const { t } = useTranslation();
  const [justCopied, setJustCopied] = useState(false);

  useEffect(() => {
    if (!justCopied) {
      return;
    }

    const timeout = setTimeout(() => {
      setJustCopied(false);
    }, 1500);

    return () => {
      clearTimeout(timeout);
    };
  }, [justCopied]);

  const onClick = () => {
    // The URL lags the settings by a moment: write them first
    flushSearchParams();

    // "Copied!" once written
    const url = window.location.href;
    // No clipboard (plain http, a refused permission): the link to copy by hand
    const showLink = () => {
      window.prompt(t("share.dialogs.copyLink", "Copy this link"), url);
    };

    if (!navigator.clipboard) {
      showLink();
      return;
    }

    navigator.clipboard
      .writeText(url)
      .then(() => setJustCopied(true))
      .catch(showLink);
  };

  return (
    <Button
      size="collapsible"
      // A description: the name stays the visible "Share" (WCAG 2.5.3)
      title={t("share.a11y.copy", "Copy the link of this page")}
      onClick={onClick}
    >
      {justCopied ? <Check /> : <Share2 />}
      {/* Both labels take their place: the button keeps its width. The hidden
          one (visibility) is out of the accessibility tree too */}
      <span className="grid @max-2xl:sr-only" aria-live="polite">
        <span
          className={cn("col-start-1 row-start-1", justCopied && "invisible")}
        >
          {t("share.actions.share", "Share")}
        </span>
        <span
          className={cn("col-start-1 row-start-1", !justCopied && "invisible")}
        >
          {t("share.status.copied", "Copied!")}
        </span>
      </span>
    </Button>
  );
};

export default ShareButton;
